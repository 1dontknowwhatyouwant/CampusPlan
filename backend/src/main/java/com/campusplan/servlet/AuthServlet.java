package com.campusplan.servlet;

import com.campusplan.dao.AccountDao;
import com.campusplan.dto.AuthResponse;
import com.campusplan.dto.AuthUser;
import com.campusplan.dto.LoginRequest;
import com.campusplan.config.AuthFilter;
import com.campusplan.util.ApiException;
import com.campusplan.util.JsonUtil;
import com.campusplan.util.LoginAttemptLimiter;
import com.campusplan.util.PasswordHasher;
import com.campusplan.util.Validator;
import jakarta.servlet.annotation.WebServlet;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import jakarta.servlet.http.HttpSession;
import java.io.IOException;

/** /api/auth/login, /api/auth/logout, /api/auth/me */
@WebServlet("/api/auth/*")
public class AuthServlet extends ApiServlet {

    private static final int MAX_LOGIN_ID = 50;
    private static final int MAX_PASSWORD = 200;

    // 한 계정에서 로그인 시도가 5번(성공 전까지의 실패)에 이르면 15분 동안 그 계정의 로그인을 막는다. (잠금 시간은 임시값)
    private static final int MAX_ATTEMPTS = 5;
    private static final long LOCK_MILLIS = 15 * 60 * 1000L;
    private static final LoginAttemptLimiter LIMITER =
            new LoginAttemptLimiter(MAX_ATTEMPTS, LOCK_MILLIS, System::currentTimeMillis);

    private final AccountDao accountDao = new AccountDao();

    @Override
    protected void doPost(HttpServletRequest request, HttpServletResponse response) throws IOException {
        String path = request.getPathInfo();
        if ("/login".equals(path)) {
            login(request, response);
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
