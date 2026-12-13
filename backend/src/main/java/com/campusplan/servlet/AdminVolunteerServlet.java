package com.campusplan.servlet;

import com.campusplan.dao.VolunteerDao;
import com.campusplan.dto.ApproveResult;
import com.campusplan.util.ApiException;
import com.campusplan.util.JsonUtil;
import com.campusplan.util.Validator;
import jakarta.servlet.ServletException;
import jakarta.servlet.annotation.WebServlet;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import java.io.IOException;
import java.util.List;

/**
 * 관리자 봉사 API (역할 검사는 AuthFilter 가 /api/admin/** 에 적용한다)
 *  GET  /api/admin/volunteers?status=         모든 학생의 봉사 내역
 *  POST /api/admin/volunteers/{recordId}/approve         봉사 내역 1건 승인
 *  POST /api/admin/volunteers/{recordId}/cancel-approval 승인 취소 (승인 -> 대기)
 *  POST /api/admin/volunteers/{recordId}/reject          봉사 내역 1건 반려 (대기 -> 반려)
 */
@WebServlet("/api/admin/volunteers/*")
public class AdminVolunteerServlet extends ApiServlet {

    private static final List<String> STATUSES = List.of("대기", "승인", "반려");
    private static final String APPROVE = "approve";
    private static final String CANCEL_APPROVAL = "cancel-approval";
    private static final String REJECT = "reject";
    private static final List<String> ACTIONS = List.of(APPROVE, CANCEL_APPROVAL, REJECT);

    private final VolunteerDao volunteerDao = new VolunteerDao();

    @Override
    protected void doGet(HttpServletRequest request, HttpServletResponse response)
            throws ServletException, IOException {
        if (isListPath(request)) {
            String raw = request.getParameter("status");
            String status = (raw == null || raw.isEmpty()) ? null : Validator.requireOneOf(raw, STATUSES, "status");
            JsonUtil.write(response, 200, volunteerDao.findAll(status));
        } else if (actionPathParts(request) != null) {
            super.doGet(request, response); // POST 전용 경로 -> 405 (기본 구현이 응답한다)
        } else {
            throw ApiException.notFound("존재하지 않는 경로입니다.");
        }
    }

    @Override
    protected void doPost(HttpServletRequest request, HttpServletResponse response)
            throws ServletException, IOException {
        String[] parts = actionPathParts(request);
        if (parts != null) {
            int recordId = Validator.parseId(parts[0], "recordId");
            if (APPROVE.equals(parts[1])) {
                volunteerDao.approve(recordId);
                JsonUtil.write(response, 200, new ApproveResult(recordId, "승인"));
            } else if (REJECT.equals(parts[1])) {
                volunteerDao.reject(recordId);
                JsonUtil.write(response, 200, new ApproveResult(recordId, "반려"));
            } else {
                volunteerDao.cancelApproval(recordId);
                JsonUtil.write(response, 200, new ApproveResult(recordId, "대기"));
            }
        } else if (isListPath(request)) {
            super.doPost(request, response); // GET 전용 경로 -> 405
        } else {
            throw ApiException.notFound("존재하지 않는 경로입니다.");
        }
    }

    /** /api/admin/volunteers (목록) */
    private static boolean isListPath(HttpServletRequest request) {
        String path = request.getPathInfo();
        return path == null || "/".equals(path);
    }

    /** /api/admin/volunteers/{recordId}/{approve|cancel-approval|reject} 이면 [recordId, 동작], 아니면 null */
    private static String[] actionPathParts(HttpServletRequest request) {
        String path = request.getPathInfo();
        if (path == null) {
            return null;
        }
        String[] parts = path.substring(1).split("/");
        return parts.length == 2 && !parts[0].isEmpty()
                && ACTIONS.contains(parts[1]) ? parts : null;
    }
}
