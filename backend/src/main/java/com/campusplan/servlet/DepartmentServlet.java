package com.campusplan.servlet;

import com.campusplan.dao.DepartmentDao;
import com.campusplan.util.JsonUtil;
import jakarta.servlet.annotation.WebServlet;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import java.io.IOException;

/** GET /api/departments : 학과 목록 (로그인 불필요, 회원가입 화면에서 씀) */
@WebServlet("/api/departments")
public class DepartmentServlet extends ApiServlet {

    private final DepartmentDao departmentDao = new DepartmentDao();

    @Override
    protected void doGet(HttpServletRequest request, HttpServletResponse response) throws IOException {
        JsonUtil.write(response, 200, departmentDao.findAll());
    }
}
