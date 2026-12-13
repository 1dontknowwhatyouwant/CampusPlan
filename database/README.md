# CampusPlan Database

CampusPlan의 MySQL 데이터베이스 설계와 SQL 스크립트를 관리하는 디렉터리입니다. 학점 집계, 봉사활동 승인 및 누적 시간 반영, 졸업요건 진단의 기준과 처리는 데이터베이스 구조 및 객체와 일관되게 관리합니다.

> 현재 `schema/`, `routines/`, `seeds/` 폴더에 SQL 초안(v2)이 있습니다. MySQL 8.0(Docker)에서 아래 초기 구축 순서대로 01~07을 오류 없이 실행하고, 테스트 데이터 기준으로 학점 집계·이수 여부 트리거·봉사 일괄 승인·졸업 진단 뷰·시간표 충돌 방지 동작을 확인했습니다. 성적 척도, 졸업 기준 등은 공식 자료 확인 전의 임시 가정이므로 확정본은 아닙니다.

## 1. 기술 환경 및 권장 도구

- **DBMS**: MySQL
- **문자셋 권장값**: `utf8mb4`
- **관리 도구**: MySQL Workbench

MySQL Server는 데이터베이스를 실행하고 데이터를 저장하는 서버 프로그램이며, MySQL Workbench는 서버에 접속해 SQL을 실행하고 데이터를 확인하는 관리 도구입니다. 로컬 MySQL을 사용할 때는 Server를 실행한 뒤 Workbench로 접속합니다.

## 2. 디렉터리 구조

```text
database/
├── README.md
├── schema/
│   ├── README.md
│   └── 01_schema.sql                 # 데이터베이스·테이블·제약 조건
├── routines/
│   ├── README.md
│   ├── 02_triggers.sql               # 이수 여부·학점 집계 트리거
│   ├── 03_procedures.sql             # 봉사활동 승인·일괄 승인·승인 취소·반려 프로시저
│   └── 04_views.sql                  # 졸업요건 진단 뷰
└── seeds/
    ├── README.md
    ├── 05_seed_master.sql            # 확인된 기준 데이터
    ├── 06_seed_test.sql              # 개발·시연용 테스트 데이터
    └── 07_seed_required_courses.sql  # 교양필수 과목 졸업 규칙 (공식 자료, 반복 실행 가능)
```

### 폴더별 관리 대상

- `schema/`: 테이블, 기본 키·외래 키, 제약 조건, 인덱스 등 데이터 구조
- `routines/`: Trigger, Stored Procedure, View
- `seeds/`: 과목·졸업요건 등 기준 데이터와 테스트 데이터

팀에서 공유하는 기준은 Workbench 화면의 설정이 아니라 이 저장소의 `.sql` 파일입니다. Workbench에서 SQL을 작성하거나 수정한 뒤 변경 내용을 해당 파일에 저장하고 GitHub에 공유합니다.

## 3. 주요 데이터베이스 객체

- **Trigger**: 성적 입력·변경에 따른 이수 여부(`Enrollment.completed`) 판별, 같은 학기 시간표 충돌 방지.
- **Function**: `fn_is_completed_grade` — 성적의 이수 여부 판정 기준을 한 곳에서 관리.
- **Stored Procedure**: `ApproveVolunteer`(1건 승인), `ApproveAllPendingVolunteer`(학생의 대기 봉사 일괄 승인 후 승인 건수·누적 시간 반환), `CancelVolunteerApproval`(승인된 1건을 대기로 되돌림, 승인 시각 삭제), `RejectVolunteer`(대기 1건을 반려).
- **View**: `CreditSummary`(재수강은 과목당 1회만 인정해 학점 집계), `VolunteerSummary`(승인 봉사시간), `GraduationCheck`(학생별 졸업 규칙 충족 여부, `is_verified`로 공식 확인 여부 구분).

### 공식 확인 전 임시 가정
- 성적 척도(A+~F, P/NP), 이수 기준, 과목 구분(`전공/교양필수/교양선택/일반선택`), 학기 상태값은 임시 가정입니다.
- `05_seed_master.sql`의 졸업 규칙(총 이수학점·전공학점·교양학점, 학부×입학년도 구간)은 공식 졸업학점표(`data_sources/official/학번별_졸업이수학점.csv`)에서 만든 값이며 `is_verified = TRUE`입니다. `data_sources/convert_csv.py`가 CSV에서 생성합니다. 교양필수·교양선택 세부 최소학점, 봉사 시간, 필수 과목은 아직 규칙으로 넣지 않았습니다.
- `05_seed_master.sql`의 과목(`Course`)은 2026학년도 2학기 강의시간표(`data_sources/official/`의 교양·전공 CSV)에서 만든 813건(교양필수 11, 교양선택 107, 전공 695)입니다. 교양은 필수/선택으로 구분하고, 전공은 구분 없이 `category = '전공'`으로 입력했고, 교양선택의 핵심역량 영역 정보는 담지 않았습니다. 한 학기 개설분이라 폐지된 과목이나 다른 학기 과목은 없습니다.
- `06_seed_test.sql`의 테스트 과목은 코드 `TEST-*`, 이름 `[테스트] ...`로 구분하며 `course_id`는 자동 증가를 사용합니다.
- 졸업학점표의 `첨단항공공학과`는 모집자료(`Department`)에서 `첨단항공학과`이므로 `Department` 이름으로 입력했습니다. 같은 학부를 다르게 부르는 이름(예: 스포츠학부/해양·스포츠학부, 융합교양학부/융합학부)은 `convert_csv.py`의 `COLLEGE_ALIASES`로 맞춥니다.
- `06_seed_test.sql`의 규칙은 시연용 임시값(`is_verified = FALSE`)이며, 같은 학생에게 공식 규칙과 함께 표시됩니다.
- `07_seed_required_courses.sql`의 교양필수 과목 규칙(`REQUIRED_COURSE`, `is_verified = TRUE`)은 `data_sources/official/학번별_교양필수_대체과목.csv` 기준이며 2023~2026학번만 넣었습니다. 과목 테이블에 있는 과목만 규칙으로 만들어, 시간표에 없는 `융합적사고와글쓰기`(2024학번~, 2023학번은 대체과목)와 `대학생활세미나`(2025학번~)는 진단하지 않습니다. `지역사회와봉사`는 과목 이수만 보고 사회봉사 인증은 보지 않습니다. 2026학번 충남 RISE융합학부의 첨단항공학과·항공서비스경영학과·모빌리티융합디자인학과는 원본 표에서 교양필수가 '-'라 제외했습니다.
- `Account`는 로그인 계정(`STUDENT`는 학생 1명에 연결, `ADMIN`은 연결 없음)이며, 비밀번호는 `pbkdf2_sha256$반복횟수$salt$hash` 형식 해시로 저장합니다. `06_seed_test.sql`의 테스트 계정(`student1`, `student2`, `admin`)은 개발·시연용입니다. 테스트 비밀번호는 `06_seed_test.sql` 주석에 있습니다.
- `05_seed_master.sql`의 입학년도 2026 학과 데이터가 출처 URL `admission2028.pdf`를 가리키므로, 연도·출처가 맞는지 확인이 필요합니다.

각 객체의 상세 계산 기준은 확정된 스키마와 요구사항에 맞춰 SQL 파일에 기록합니다. 계획서의 SQL 예시는 설계 초안이므로 실제 적용 전에 테이블 구조와 MySQL 동작을 확인합니다.

## 4. 초기 구축 순서

### 로컬 개발용 MySQL (Docker)

DB 시간대는 **한국 시간(`+09:00`)** 으로 맞춥니다. `NOW()`(예: 봉사 승인 시각 `approved_at`)와 테스트 데이터의 시각이 같은 기준이 되도록 하기 위해서입니다. MySQL 공식 이미지의 기본 시간대는 UTC이므로 `--default-time-zone`을 반드시 지정합니다.

```bash
docker run -d --name campusplan-mysql -p 127.0.0.1:3306:3306 \
  -e MYSQL_ROOT_PASSWORD="$MYSQL_ROOT_PASSWORD" \
  -v campusplan-mysql-data:/var/lib/mysql \
  mysql:8.0 --character-set-server=utf8mb4 --collation-server=utf8mb4_0900_ai_ci --default-time-zone=+09:00
```

- `MYSQL_ROOT_PASSWORD`는 저장소 루트 `.env`에 둡니다(`.env.example` 참고, Git에 올리지 않음).
- 확인: `SELECT @@global.time_zone, NOW();`가 `+09:00`과 현재 한국 시각을 돌려줘야 합니다.
- 이미 UTC로 만든 컨테이너는 컨테이너만 지우고 같은 볼륨으로 위 명령을 다시 실행하면 데이터는 유지됩니다.
- 배포 환경의 DB도 같은 시간대 기준을 사용합니다.

### SQL 실행 순서

새 로컬 데이터베이스를 구성할 때는 아래 순서를 따릅니다.

1. `schema/01_schema.sql` 실행: 데이터베이스와 테이블 생성
2. `routines/02_triggers.sql` 실행: 트리거 생성
3. `routines/03_procedures.sql` 실행: 프로시저 생성
4. `routines/04_views.sql` 실행: 뷰 생성
5. `seeds/05_seed_master.sql` 실행: 출처를 확인한 기준 데이터 입력
6. `seeds/06_seed_test.sql` 실행: 개발·시연용 테스트 데이터 입력
7. `seeds/07_seed_required_courses.sql` 실행: 교양필수 과목 졸업 규칙 입력
8. 주요 조회와 데이터베이스 객체 동작 확인

- 스키마가 v2로 바뀌어(예: `Student.department_id`, `GraduationRule` 구조) 이전 버전 테이블이 있는 로컬 DB에서는 `01_schema.sql`이 구조를 바꾸지 못합니다. 개발용 로컬 DB라면 `DROP DATABASE campusplan;` 후 처음부터 다시 실행합니다.
- `02_triggers.sql`, `03_procedures.sql`은 `DELIMITER`를 사용하므로 MySQL Workbench 또는 `mysql` CLI에서 실행합니다(JDBC로 실행 불가).
- `06_seed_test.sql`은 초기화 전용이며 같은 DB에 두 번 실행하면 키 중복 오류가 납니다.
- `07_seed_required_courses.sql`은 다시 실행해도 같은 규칙을 중복해서 넣지 않습니다. 이미 만든 DB에는 이 파일만 `mysql` CLI로 실행하면 됩니다(`--default-character-set=utf8mb4`).

실행 순서가 변경되면 관련 의존성을 확인하고 이 문서도 함께 갱신합니다. 초기화 스크립트를 운영 중인 데이터베이스에 재실행하면 데이터가 중복되거나 변경될 수 있으므로, 각 스크립트가 초기화용인지 반복 적용 가능한지 명시합니다.

## 5. 데이터 관리 원칙

졸업 기준 조사 내용은 [`data_sources/graduation_requirements.md`](../data_sources/graduation_requirements.md)에서 관리합니다. 사용자 제공 규정은 공식 원문과 최신 개정 여부, 적용 학번 및 예외가 확인될 때까지 조사 자료로만 취급하고, `05_seed_master.sql`의 확정 기준 데이터로 입력하지 않습니다.

### 기준 데이터와 테스트 데이터 분리

- 공식 자료의 출처와 확인 상태를 기록합니다.
- 공식 자료에서 확인되지 않은 과목이나 졸업 기준은 확정된 기준 데이터로 등록하지 않습니다.
- 임시값과 합성 데이터는 테스트 데이터로 구분하고, SQL 주석에도 테스트용임을 표시합니다.
- 실제 학사 자료와 테스트 데이터는 서로 다른 파일에서 관리합니다.

### 개인정보 및 비밀 정보 보호

- 실제 학생의 학번, 이름, 성적, 계정 정보 등 개인정보를 테스트 데이터나 커밋에 포함하지 않습니다.
- 비밀번호, 토큰, 데이터베이스 접속 정보는 SQL 파일에 넣지 않습니다.

### 스키마와 문서 동기화

- 스키마를 변경하면 ERD, API 명세 및 관련 문서의 테이블명·컬럼명·자료형·상태값도 함께 확인하고 갱신합니다.
- 데이터베이스 변경 사항은 팀원에게 공유하고, 각자 로컬 환경에 반영할 방법을 기록합니다.
