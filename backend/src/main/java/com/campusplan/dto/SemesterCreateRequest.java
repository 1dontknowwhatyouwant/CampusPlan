package com.campusplan.dto;

/** POST /api/me/semesters 요청 본문 */
public class SemesterCreateRequest {

    public Integer year;
    public Integer term;
    public String status;
}
