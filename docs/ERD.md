# ERD

CampusPlan 데이터베이스(MySQL 8.0)의 테이블 9개와 관계를 정리한 문서입니다. 기준은 [`database/schema/01_schema.sql`](../database/schema/01_schema.sql)이며, 스키마를 바꾸면 이 문서도 함께 갱신합니다.

성적 척도, 과목 구분(`category`), 학기 상태값은 공식 확인 전의 임시 가정입니다(`CLAUDE.md`의 "확정되지 않은 사항" 참고).

## 다이어그램

```mermaid
erDiagram
    Department ||--o{ Student : "소속"
    Student ||--o{ Semester : "등록"
    Student ||--o{ VolunteerRecord : "봉사 내역"
    Student |o--o| Account : "로그인 계정"
    Semester ||--o{ Enrollment : "수강"
    Course ||--o{ Enrollment : "개설 과목"
    Enrollment ||--o{ Schedule : "시간표 칸"
    Course |o--o{ GraduationRule : "필수 과목 규칙"
    Department }o..o{ GraduationRule : "학부·학과명, 입학년도로 매칭 (FK 없음)"

    Department {
        int department_id PK
        int admission_year "UK(admission_year, college, department_name)"
        varchar college "UK"
        varchar department_name "UK"
        varchar source_url
    }

    Student {
        int student_id PK
        varchar name
        int department_id FK
        int admission_year
    }

    Account {
        int account_id PK
        varchar login_id UK
        varchar password_hash "PBKDF2 해시"
        varchar role "STUDENT / ADMIN"
        int student_id FK "UK, ADMIN은 NULL"
    }

    Semester {
        int semester_id PK
        int student_id FK "UK(student_id, year, term)"
        int year
        int term "1 / 2"
        varchar status "예정 / 재학 / 이수"
    }

    Course {
        int course_id PK
        varchar code UK
        varchar name
        int credits
        varchar category "전공 / 교양필수 / 교양선택 / 일반선택"
    }

    Enrollment {
        int enrollment_id PK
        int student_id FK "복합 FK(semester_id, student_id)"
        int semester_id FK "UK(semester_id, course_id)"
        int course_id FK
        varchar grade "A+~F, P, NP, NULL"
        boolean completed "트리거가 grade로 계산"
    }

    Schedule {
        int schedule_id PK
        int enrollment_id FK "UK(enrollment_id, day, period)"
        varchar day "월~토"
        int period
        varchar room
    }

    GraduationRule {
        int rule_id PK
        varchar name
        varchar rule_type "5가지 유형"
        decimal required_value "학점 또는 봉사시간"
        int required_course_id FK "REQUIRED_COURSE일 때만"
        varchar college "NULL이면 전체"
        varchar department_name "NULL이면 전체"
        int admission_year_from
        int admission_year_to "NULL이면 상한 없음"
        boolean is_verified "공식 확인 여부"
        varchar source
    }

    VolunteerRecord {
        int record_id PK
        int student_id FK
        varchar activity_name
        date activity_date
        decimal hours
        varchar status "대기 / 승인 / 반려"
        datetime approved_at
    }
```

## 관계 요약

| 부모 | 자식 | 카디널리티 | 키 | 비고 |
|---|---|---|---|---|
| Department | Student | 1 : N | `Student.department_id` | 학과 행이 입학년도별이라 `Student.admission_year`와 같은 해의 행을 가리킴 |
| Student | Account | 1 : 0..1 | `Account.student_id` (UNIQUE) | `STUDENT` 계정만 연결, `ADMIN`은 NULL |
| Student | Semester | 1 : N | `Semester.student_id` | `(student_id, year, term)` 유일 |
| Student | VolunteerRecord | 1 : N | `VolunteerRecord.student_id` | 승인된 시간만 집계 |
| Semester | Enrollment | 1 : N | `(semester_id, student_id)` 복합 FK | 학기와 수강 이력이 서로 다른 학생을 가리키지 못하게 막음 |
| Course | Enrollment | 1 : N | `Enrollment.course_id` | 같은 학기에 같은 과목 중복 불가 |
| Enrollment | Schedule | 1 : N | `Schedule.enrollment_id` | 한 수강 과목이 여러 요일·교시를 가질 수 있음 |
| Course | GraduationRule | 1 : 0..N | `GraduationRule.required_course_id` | `REQUIRED_COURSE` 규칙에서만 사용 |
| Department ··· GraduationRule | N : M(논리) | 없음 | 학부(`college`)·학과명(`department_name`)과 입학년도 범위로 매칭 | 학과 행이 입학년도별이라 FK 대신 값으로 매칭 |

## 설계 메모

- **Student와 Enrollment의 관계**: `Enrollment`는 `student_id`를 직접 갖지만 FK는 `Semester(semester_id, student_id)` 복합 키로 걸려 있습니다. 그래서 다이어그램에서 학생과 수강 이력의 관계는 `Semester`를 거쳐 표현했습니다.
- **GraduationRule에는 Department FK가 없습니다**: `Department`가 입학년도별 행이라 한 학과가 여러 행으로 존재합니다. 규칙은 `college`·`department_name`(NULL이면 전체 적용)과 `admission_year_from~to`로 대상 학생을 고릅니다.
- **`rule_type`별 사용 컬럼**:

  | rule_type | `required_value` | `required_course_id` |
  |---|---|---|
  | `TOTAL_CREDITS`, `MAJOR_CREDITS`, `GENERAL_CREDITS` | 필요 학점 | NULL |
  | `VOLUNTEER_HOURS` | 필요 봉사시간 | NULL |
  | `REQUIRED_COURSE` | NULL | 필수 과목 |

- **Account의 역할 제약**: `role = 'STUDENT'`이면 `student_id`가 필수이고, `ADMIN`이면 반드시 NULL입니다(CHECK).
- **자동 계산 컬럼**: `Enrollment.completed`는 `grade`로부터 트리거(`trg_enrollment_insert`, `trg_enrollment_update`)가 채웁니다. 시간표 충돌은 `trg_schedule_conflict`가 검사합니다.
- **집계는 DB 객체에 있습니다**: 학점, 봉사시간, 졸업 진단은 View·Procedure(`CreditSummary`, `VolunteerSummary`, `GraduationCheck`, `ApproveVolunteer` 등)가 계산하며 테이블에 집계 컬럼을 두지 않습니다. 정의는 [`database/routines/`](../database/routines/)를 참고합니다.
