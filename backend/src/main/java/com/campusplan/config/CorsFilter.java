package com.campusplan.config;

import com.campusplan.dto.ErrorResponse;
import com.campusplan.util.JsonUtil;
import jakarta.servlet.Filter;
import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.ServletRequest;
import jakarta.servlet.ServletResponse;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import java.io.IOException;
import java.util.LinkedHashSet;
import java.util.Locale;
import java.util.Set;

/**
 * 허용한 프론트엔드 출처의 요청만 쿠키 포함으로 허용합니다. (등록과 실행 순서는 web.xml)
 * 허용 출처는 환경 변수 CORS_ALLOWED_ORIGINS 에 쉼표로 구분해 지정하며, 없으면 개발용 http://localhost:3000 입니다.
 * (배포에서는 프론트엔드 주소를 지정합니다. 예: https://campusplan.vercel.app)
 *
 * CSRF 방어: 상태를 바꾸는 요청(POST/PUT/PATCH/DELETE)에 Origin 헤더가 있고 허용 출처가 아니면 403 으로 거부합니다.
 * SameSite=Lax 쿠키는 다른 사이트의 요청만 막고, 같은 사이트로 취급되는 localhost 의 다른 포트 등에서는 쿠키가 전송되기 때문입니다.
 * Origin 헤더가 없는 요청(curl 등 브라우저가 아닌 클라이언트)은 통과시킵니다.
 */
public class CorsFilter implements Filter {

    private static final String DEFAULT_ORIGIN = "http://localhost:3000";
    private static final Set<String> UNSAFE_METHODS = Set.of("POST", "PUT", "PATCH", "DELETE");

    private final Set<String> allowedOrigins = parseOrigins(System.getenv("CORS_ALLOWED_ORIGINS"));

    /** 쉼표로 구분한 출처 목록을 읽습니다. 비어 있으면 개발용 기본값을 씁니다. 끝의 / 는 제거합니다. */
    static Set<String> parseOrigins(String raw) {
        Set<String> origins = new LinkedHashSet<>();
        if (raw != null) {
            for (String item : raw.split(",")) {
                String origin = item.trim();
                while (origin.endsWith("/")) {
                    origin = origin.substring(0, origin.length() - 1);
                }
                if (!origin.isEmpty()) {
                    origins.add(origin);
                }
            }
        }
        if (origins.isEmpty()) {
            origins.add(DEFAULT_ORIGIN);
        }
        return origins;
    }

    @Override
    public void doFilter(ServletRequest req, ServletResponse res, FilterChain chain)
            throws IOException, ServletException {
        HttpServletRequest request = (HttpServletRequest) req;
        HttpServletResponse response = (HttpServletResponse) res;

        String origin = request.getHeader("Origin");
        boolean allowed = origin != null && allowedOrigins.contains(origin);
        if (origin != null && !allowed
                && UNSAFE_METHODS.contains(request.getMethod().toUpperCase(Locale.ROOT))) {
            JsonUtil.write(response, 403, new ErrorResponse("FORBIDDEN", "허용되지 않은 출처의 요청입니다."));
            return;
        }

        if (allowed) {
            response.setHeader("Access-Control-Allow-Origin", origin);
            response.setHeader("Access-Control-Allow-Credentials", "true");
            response.setHeader("Vary", "Origin");
            response.setHeader("Access-Control-Allow-Methods", "GET, POST, PATCH, DELETE, OPTIONS");
            response.setHeader("Access-Control-Allow-Headers", "Content-Type");
        }
        if ("OPTIONS".equalsIgnoreCase(request.getMethod())) {
            response.setStatus(HttpServletResponse.SC_NO_CONTENT);
            return;
        }
        chain.doFilter(req, res);
    }
}
