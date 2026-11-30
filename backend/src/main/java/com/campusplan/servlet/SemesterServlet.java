package com.campusplan.servlet;

import com.campusplan.config.AuthFilter;
import com.campusplan.dao.SemesterDao;
import com.campusplan.dto.SemesterCreateRequest;
import com.campusplan.util.ApiException;
import com.campusplan.util.JsonUtil;
import com.campusplan.util.Validator;
import jakarta.servlet.annotation.WebServlet;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import java.io.IOException;

/**
 * GET  /api/me/semesters : 로그인한 학생의 학기 목록 (최신순)
 * POST /api/me/semesters : 학기 생성
 */
@WebServlet("/api/me/semesters")
public class SemesterServlet extends ApiServlet {

    // 연도 범위는 학교 규정이 아니라 터무니없는 값을 거르기 위한 임시값이다.
    private static final int MIN_YEAR = 2000;
    private static final int MAX_YEAR = 2100;

    private final SemesterDao semesterDao = new SemesterDao();

    @Override
    protected void doGet(HttpServletRequest request, HttpServletResponse response) throws IOException {
        int studentId = AuthFilter.currentUser(request).studentId();
        JsonUtil.write(response, 200, semesterDao.findByStudent(studentId));
    }

    @Override
    protected void doPost(HttpServletRequest request, HttpServletResponse response) throws IOException {
        int studentId = AuthFilter.currentUser(request).studentId();
        SemesterCreateRequest body = JsonUtil.read(request, SemesterCreateRequest.class);
        if (body.year == null || body.year < MIN_YEAR || body.year > MAX_YEAR) {
            throw ApiException.badRequest("year 는 " + MIN_YEAR + " 이상 " + MAX_YEAR + " 이하의 정수여야 합니다.");
        }
        if (body.term == null || (body.term != 1 && body.term != 2)) {
            throw ApiException.badRequest("term 은 1 또는 2 여야 합니다.");
        }
        String status = Validator.requireOneOf(body.status, Validator.SEMESTER_STATUSES, "status");
        JsonUtil.write(response, 201, semesterDao.insert(studentId, body.year, body.term, status));
    }
}
