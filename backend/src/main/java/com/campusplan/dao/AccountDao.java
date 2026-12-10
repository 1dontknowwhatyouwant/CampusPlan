package com.campusplan.dao;

import com.campusplan.config.DBConnectionManager;
import com.campusplan.dto.AuthUser;
import com.campusplan.util.ApiException;
import com.campusplan.util.SqlErrorMapper;
import java.sql.Connection;
import java.sql.PreparedStatement;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.sql.Statement;
import java.util.Optional;

public class AccountDao {

    /** 로그인 검증에 쓰는 조회 결과. 비밀번호 해시는 이 안에서만 다룹니다. */
    public record Credentials(AuthUser user, String passwordHash) {
    }

    private static final String FIND_BY_LOGIN_ID =
            "SELECT a.account_id, a.login_id, a.password_hash, a.role, a.student_id, s.name "
          + "FROM Account a LEFT JOIN Student s ON s.student_id = a.student_id "
          + "WHERE a.login_id = ?";

    public Optional<Credentials> findByLoginId(String loginId) {
        try (Connection connection = DBConnectionManager.getConnection();
             PreparedStatement statement = connection.prepareStatement(FIND_BY_LOGIN_ID)) {
            statement.setString(1, loginId);
            try (ResultSet rs = statement.executeQuery()) {
                if (!rs.next()) {
                    return Optional.empty();
                }
                int studentId = rs.getInt("student_id");
                Integer studentIdOrNull = rs.wasNull() ? null : studentId;
                AuthUser user = new AuthUser(rs.getInt("account_id"), rs.getString("login_id"),
                        rs.getString("role"), studentIdOrNull, rs.getString("name"));
                return Optional.of(new Credentials(user, rs.getString("password_hash")));
            }
        } catch (SQLException e) {
            throw SqlErrorMapper.toApiException(e);
        }
    }

    private static final int DUPLICATE_ENTRY = 1062;

    /**
     * 회원가입: 학생(Student)과 그 학생의 STUDENT 계정(Account)을 한 트랜잭션으로 만듭니다.
     * 입학년도는 학과(Department)의 입학년도를 씁니다.
     * 학과가 없으면 400 INVALID_REQUEST, 같은 아이디가 있으면 409 DUPLICATE 입니다(대소문자만 다른 아이디도 같은 아이디로 봄).
     */
    public AuthUser createStudentAccount(String loginId, String passwordHash, String name, int departmentId) {
        try (Connection connection = DBConnectionManager.getConnection()) {
            connection.setAutoCommit(false);
            try {
                int admissionYear;
                try (PreparedStatement statement = connection.prepareStatement(
                        "SELECT admission_year FROM Department WHERE department_id = ?")) {
                    statement.setInt(1, departmentId);
                    try (ResultSet rs = statement.executeQuery()) {
                        if (!rs.next()) {
                            throw ApiException.badRequest("departmentId 에 해당하는 학과가 없습니다.");
                        }
                        admissionYear = rs.getInt(1);
                    }
                }

                int studentId;
                try (PreparedStatement statement = connection.prepareStatement(
                        "INSERT INTO Student (name, department_id, admission_year) VALUES (?, ?, ?)",
                        Statement.RETURN_GENERATED_KEYS)) {
                    statement.setString(1, name);
                    statement.setInt(2, departmentId);
                    statement.setInt(3, admissionYear);
                    statement.executeUpdate();
                    try (ResultSet keys = statement.getGeneratedKeys()) {
                        keys.next();
                        studentId = keys.getInt(1);
                    }
                }

                int accountId;
                try (PreparedStatement statement = connection.prepareStatement(
                        "INSERT INTO Account (login_id, password_hash, role, student_id) VALUES (?, ?, ?, ?)",
                        Statement.RETURN_GENERATED_KEYS)) {
                    statement.setString(1, loginId);
                    statement.setString(2, passwordHash);
                    statement.setString(3, AuthUser.STUDENT);
                    statement.setInt(4, studentId);
                    statement.executeUpdate();
                    try (ResultSet keys = statement.getGeneratedKeys()) {
                        keys.next();
                        accountId = keys.getInt(1);
                    }
                }
                connection.commit();
                return new AuthUser(accountId, loginId, AuthUser.STUDENT, studentId, name);
            } catch (SQLException | RuntimeException e) {
                connection.rollback();
                throw e;
            }
        } catch (SQLException e) {
            if (e.getErrorCode() == DUPLICATE_ENTRY) {
                throw new ApiException(409, "DUPLICATE", "이미 사용 중인 아이디입니다.", e);
            }
            throw SqlErrorMapper.toApiException(e);
        }
    }
}
