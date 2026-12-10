package com.campusplan.dto;

/** GET /api/departments 응답 항목 */
public class DepartmentItem {

    private final int departmentId;
    private final int admissionYear;
    private final String college;
    private final String departmentName;

    public DepartmentItem(int departmentId, int admissionYear, String college, String departmentName) {
        this.departmentId = departmentId;
        this.admissionYear = admissionYear;
        this.college = college;
        this.departmentName = departmentName;
    }
}
