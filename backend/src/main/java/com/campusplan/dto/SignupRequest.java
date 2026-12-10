package com.campusplan.dto;

/** POST /api/auth/signup 요청 본문. 입학년도는 학과(departmentId)에서 정해집니다. */
public class SignupRequest {

    public String loginId;
    public String password;
    public String name;
    public Integer departmentId;
}
