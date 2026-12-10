-- 교양필수 과목 졸업 규칙 (REQUIRED_COURSE). 공식 자료 기준.
--
-- 출처: data_sources/official/학번별_교양필수_대체과목.csv (학번별 교양필수 및 졸업이수학점표 PDF에서 추출)
-- 적용: 2023~2026학번. 2022학번 이전은 폐지·대체 과목의 해석이 자료만으로 확실하지 않아 넣지 않습니다.
--
-- 과목 테이블(Course, 2026학년도 2학기 강의시간표)에 있는 과목만 규칙으로 만듭니다.
-- 시간표에 없는 교양필수는 진단하지 않습니다:
--   융합적사고와글쓰기(2023학번은 사고와글쓰기의 대체과목, 2024~2026학번 필수), 대학생활세미나(2025~2026학번)
-- 지역사회와봉사는 과목 이수만 봅니다. 자료의 "사회봉사 인증"은 진단하지 않습니다.
-- 2023학번의 사고와말하기는 자료의 대체과목인 융합적사고와말하기로 봅니다.
-- 2026학번 충남 RISE융합학부 중 첨단항공학과·항공서비스경영학과·모빌리티융합디자인학과는
-- 원본 표에서 교양필수가 '-'(해당 없음)이라 제외하고, 디지털융합학과는 포함합니다.
--
-- 다시 실행해도 같은 규칙을 중복해서 넣지 않습니다(이미 만든 DB에 적용할 때 mysql CLI로 실행).
-- 05_seed_master.sql(Department, Course) 다음에 실행합니다.

USE campusplan;

DROP TEMPORARY TABLE IF EXISTS tmp_required_course;
CREATE TEMPORARY TABLE tmp_required_course (
    seq        INT          NOT NULL,  -- 화면에 나오는 순서(rule_id 순)
    rule_name  VARCHAR(100) NOT NULL,
    code       VARCHAR(30)  NOT NULL,
    year_from  INT          NOT NULL,
    year_to    INT          NOT NULL,
    note       VARCHAR(200)
);

INSERT INTO tmp_required_course (seq, rule_name, code, year_from, year_to, note) VALUES
(1, '교양필수 English Listening and Speaking I',  '0011942', 2023, 2026, NULL),
(2, '교양필수 English Listening and Speaking II', '0012112', 2023, 2026, NULL),
(3, '교양필수 진로탐색과사회진출전략',            '0012114', 2023, 2026, NULL),
(4, '교양필수 융합적사고와말하기',                '0012377', 2023, 2023, '2023학번: 사고와말하기의 대체과목'),
(4, '교양필수 융합적사고와말하기',                '0012377', 2024, 2026, NULL),
(5, '교양필수 자기이해와진로설계',                '0013408', 2026, 2026, NULL),
(6, '교양필수 지역사회와봉사',                    '0012123', 2023, 2026, '과목 이수만 진단, 사회봉사 인증은 진단하지 않음');

-- 적용 범위: 2025학번까지는 모든 학부, 2026학번은 위 RISE 3개 학과를 뺀 학부·학과
DROP TEMPORARY TABLE IF EXISTS tmp_required_scope;
CREATE TEMPORARY TABLE tmp_required_scope (
    year_from       INT NOT NULL,
    year_to         INT NOT NULL,
    college         VARCHAR(100),
    department_name VARCHAR(100)
);
INSERT INTO tmp_required_scope VALUES (2023, 2025, NULL, NULL);
INSERT INTO tmp_required_scope
SELECT DISTINCT 2026, 2026, college, NULL FROM Department
WHERE admission_year = 2026 AND college <> '충남 RISE융합학부';
INSERT INTO tmp_required_scope VALUES (2026, 2026, '충남 RISE융합학부', '디지털융합학과');

INSERT INTO GraduationRule
    (name, rule_type, required_value, required_course_id, college,
     department_name, admission_year_from, admission_year_to, is_verified, source)
SELECT t.rule_name, 'REQUIRED_COURSE', NULL, c.course_id, s.college, s.department_name,
       GREATEST(t.year_from, s.year_from), LEAST(t.year_to, s.year_to), TRUE,
       CONCAT('official/학번별_교양필수_대체과목.csv', IF(t.note IS NULL, '', CONCAT(' (', t.note, ')')))
FROM tmp_required_course t
JOIN Course c ON c.code = t.code
JOIN tmp_required_scope s
  ON GREATEST(t.year_from, s.year_from) <= LEAST(t.year_to, s.year_to)
WHERE NOT EXISTS (
    SELECT 1 FROM GraduationRule g
    WHERE g.rule_type = 'REQUIRED_COURSE'
      AND g.required_course_id = c.course_id
      AND g.college <=> s.college
      AND g.department_name <=> s.department_name
      AND g.admission_year_from = GREATEST(t.year_from, s.year_from)
      AND g.admission_year_to <=> LEAST(t.year_to, s.year_to)
)
ORDER BY s.year_from, s.college, s.department_name, t.seq, t.year_from;

DROP TEMPORARY TABLE tmp_required_course;
DROP TEMPORARY TABLE tmp_required_scope;
