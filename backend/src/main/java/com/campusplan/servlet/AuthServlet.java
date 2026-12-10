package com.campusplan.servlet;

import com.campusplan.dao.AccountDao;
import com.campusplan.dto.AuthResponse;
import com.campusplan.dto.AuthUser;
import com.campusplan.dto.LoginRequest;
import com.campusplan.dto.SignupRequest;
import com.campusplan.config.AuthFilter;
import com.campusplan.util.ApiException;
import com.campusplan.util.JsonUtil;
import com.campusplan.util.LoginAttemptLimiter;
import com.campusplan.util.PasswordHasher;
import com.campusplan.util.RateLimiter;
import com.campusplan.util.Validator;
import jakarta.servlet.annotation.WebServlet;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import jakarta.servlet.http.HttpSession;
import java.io.IOException;
import java.util.regex.Pattern;

/** /api/auth/login, /api/auth/signup, /api/auth/logout, /api/auth/me */
@WebServlet("/api/auth/*")
public class AuthServlet extends ApiServlet {

    private static final int MAX_LOGIN_ID = 50;
    private static final int MAX_PASSWORD = 200;

    // 한 계정에서 로그인 시도가 5번(성공 전까지의 실패)에 이르면 15분 동안 그 계정의 로그인을 막는다. (잠금 시간은 임시값)
    private static final int MAX_ATTEMPTS = 5;
    private static final long LOCK_MILLIS = 15 * 60 * 1000L;
    private static final LoginAttemptLimiter LIMITER =
            new LoginAttemptLimiter(MAX_ATTEMPTS, LOCK_MILLIS, System::currentTimeMillis);

    // 회원가입 규칙. 아이디는 영문·숫자·밑줄 4~30자, 비밀번호는 8자 이상, 이름은 Student.name(50자)에 맞춘다.
    private static final Pattern LOGIN_ID_PATTERN = Pattern.compile("[A-Za-z0-9_]{4,30}");
    private static final int MIN_PASSWORD = 8;
    private static final int MAX_NAME = 50;

    // 회원가입은 서버 전체에서 10분에 30번까지만 받는다. (공개 서버에서 계정을 대량으로 만드는 것을 막기 위한 임시값)
    private static final RateLimiter SIGNUP_LIMITER =
            new RateLimiter(30, 10 * 60 * 1000L, System::currentTimeMillis);

    private final AccountDao accountDao = new AccountDao();

    @Override
    protected void doPost(HttpServletRequest request, HttpServletResponse response) throws IOException {
        String path = request.getPathInfo();
        if ("/login".equals(path)) {
            login(request, response);
        } else if ("/signup".equals(path)) {
            signup(request, response);
        } else if ("/logout".equals(path)) {
            logout(request, response);
        } else {
            throw ApiException.notFound("존재하지 않는 경로입니다.");
        }
    }

    @Override
    protected void doGet(HttpServletRequest request, HttpServletResponse response) throws IOException {
        if (!"/me".equals(request.getPathInfo())) {
            throw ApiException.notFound("존재하지 않는 경로입니다.");
        }
        AuthUser user = AuthFilter.currentUser(request);
        JsonUtil.write(response, 200, new AuthResponse(user));
    }

    private void login(HttpServletRequest request, HttpServletResponse response) throws IOException {
        LoginRequest body = JsonUtil.read(request, LoginRequest.class);
        String loginId = Validator.requireText(body.loginId, "loginId", MAX_LOGIN_ID);
        Validator.requireText(body.password, "password", MAX_PASSWORD);

        var credentials = accountDao.findByLoginId(loginId);
        // 입력값이 아니라 DB 에 저장된 login_id 로 시도를 센다. 없는 아이디는 세지 않는다.
        String limitKey = credentials.map(c -> c.user().loginId()).orElse(null);
        if (limitKey != null) {
            long remaining = LIMITER.tryAcquire(limitKey);
            if (remaining > 0) {
                throw tooManyAttempts(remaining);
            }
        }

        boolean ok = credentials.isPresent()
                ? PasswordHasher.verify(credentials.get().passwordHash(), body.password)
                : PasswordHasher.verifyDummy(body.password);
        if (!ok) {
            // 이 실패로 횟수가 한도에 이르면 바로 잠금 응답을 준다.
            if (limitKey != null) {
                long remaining = LIMITER.remainingLockMillis(limitKey);
                if (remaining > 0) {
                    throw tooManyAttempts(remaining);
                }
            }
            // 아이디가 없는 경우와 비밀번호가 틀린 경우를 구분하지 않는다.
            throw new ApiException(401, "INVALID_CREDENTIALS", "아이디 또는 비밀번호가 올바르지 않습니다.");
        }
        LIMITER.reset(limitKey);

        // 세션 고정 공격을 막기 위해 기존 세션을 버리고 새 세션을 만든다.
        HttpSession old = request.getSession(false);
        if (old != null) {
            old.invalidate();
        }
        AuthUser user = credentials.get().user();
        request.getSession(true).setAttribute(AuthFilter.SESSION_USER, user);
        JsonUtil.write(response, 200, new AuthResponse(user));
    }

    private void signup(HttpServletRequest request, HttpServletResponse response) throws IOException {
        SignupRequest body = JsonUtil.read(request, SignupRequest.class);
        String loginId = Validator.requireText(body.loginId, "loginId", MAX_LOGIN_ID);
        if (!LOGIN_ID_PATTERN.matcher(loginId).matches()) {
            throw ApiException.badRequest("loginId 는 영문·숫자·밑줄(_) 4~30자여야 합니다.");
        }
        // 비밀번호는 앞뒤 공백도 그대로 쓴다(로그인과 같게). 공백만 있는 값은 requireText 가 거른다.
        Validator.requireText(body.password, "password", MAX_PASSWORD);
        if (body.password.length() < MIN_PASSWORD) {
            throw ApiException.badRequest("password 는 " + MIN_PASSWORD + "자 이상이어야 합니다.");
        }
        String name = Validator.requireText(body.name, "name", MAX_NAME);
        int departmentId = Validator.requirePositive(body.departmentId, "departmentId");

        long wait = SIGNUP_LIMITER.tryAcquire();
        if (wait > 0) {
            long minutes = (wait + 59_999) / 60_000; // 올림
            throw new ApiException(429, "TOO_MANY_SIGNUPS",
                    "회원가입 요청이 많습니다. " + minutes + "분 뒤에 다시 시도하세요.");
        }

        AuthUser user = accountDao.createStudentAccount(loginId, PasswordHasher.hash(body.password), name, departmentId);

        // 가입하면 바로 로그인한다. 로그인과 같이 기존 세션을 버리고 새 세션을 만든다.
        HttpSession old = request.getSession(false);
        if (old != null) {
            old.invalidate();
        }
        request.getSession(true).setAttribute(AuthFilter.SESSION_USER, user);
        JsonUtil.write(response, 201, new AuthResponse(user));
    }

    private static ApiException tooManyAttempts(long remainingMillis) {
        long minutes = (remainingMillis + 59_999) / 60_000; // 올림
        return new ApiException(429, "TOO_MANY_ATTEMPTS",
                "로그인 시도가 " + MAX_ATTEMPTS + "회에 이르러 잠겼습니다. " + minutes + "분 뒤에 다시 시도하세요.");
    }

    private void logout(HttpServletRequest request, HttpServletResponse response) throws IOException {
        HttpSession session = request.getSession(false);
        if (session != null) {
            session.invalidate();
        }
        JsonUtil.write(response, 204, null);
    }
}
