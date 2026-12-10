package com.campusplan.dao;

import com.campusplan.config.DBConnectionManager;
import com.campusplan.dto.DepartmentItem;
import com.campusplan.util.SqlErrorMapper;
import java.sql.Connection;
import java.sql.PreparedStatement;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.util.ArrayList;
import java.util.List;

public class DepartmentDao {

    /** 전체 학과 목록 (입학년도 최신순, 단과대학·학과 이름순) */
    public List<DepartmentItem> findAll() {
        String sql = "SELECT department_id, admission_year, college, department_name FROM Department "
                   + "ORDER BY admission_year DESC, college, department_name";
        try (Connection connection = DBConnectionManager.getConnection();
             PreparedStatement statement = connection.prepareStatement(sql);
             ResultSet rs = statement.executeQuery()) {
            List<DepartmentItem> items = new ArrayList<>();
            while (rs.next()) {
                items.add(new DepartmentItem(rs.getInt("department_id"), rs.getInt("admission_year"),
                        rs.getString("college"), rs.getString("department_name")));
            }
            return items;
        } catch (SQLException e) {
            throw SqlErrorMapper.toApiException(e);
        }
    }
}
