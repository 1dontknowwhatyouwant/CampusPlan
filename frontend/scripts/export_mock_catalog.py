#!/usr/bin/env python3
"""목업 API 가 쓰는 기준 데이터(src/lib/mock/catalog.json)를 DB 시드에서 만듭니다.

학과·과목·공식 졸업 규칙(05, 07 시드)만 내보냅니다. 학생·성적 같은 합성 데이터는 들어가지 않으며
src/lib/mock/sample.ts 에 따로 있습니다. 개발용 MySQL 컨테이너에 임시 DB 를 만들어 조회한 뒤 지우므로
기존 campusplan DB 는 읽거나 바꾸지 않습니다. 정렬 순서도 API 와 같게 MySQL 이 정한 순서를 그대로 씁니다.

사용법 (저장소 루트에서, database/seeds 를 바꿨을 때):
    python3 frontend/scripts/export_mock_catalog.py

환경 변수 (선택): MYSQL_CONTAINER 기본 campusplan-mysql
"""
import json
import os
import re
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
OUT = ROOT / "frontend/src/lib/mock/catalog.json"
CONTAINER = os.environ.get("MYSQL_CONTAINER", "campusplan-mysql")
TEMP_DB = "campusplan_mock_export"
SOURCES = [
    "schema/01_schema.sql",
    "routines/02_triggers.sql",
    "routines/03_procedures.sql",
    "routines/04_views.sql",
    "seeds/05_seed_master.sql",
    "seeds/07_seed_required_courses.sql",
]


def mysql(sql, db=""):
    # 비밀번호는 컨테이너 안의 환경 변수를 쓰고 여기로 꺼내지 않는다.
    command = f'MYSQL_PWD="$MYSQL_ROOT_PASSWORD" exec mysql -uroot -N -B --raw --default-character-set=utf8mb4 {db}'
    result = subprocess.run(["docker", "exec", "-i", CONTAINER, "sh", "-c", command],
                            input=sql, capture_output=True, text=True, encoding="utf-8")
    if result.returncode != 0:
        sys.exit(f"MySQL 오류: {result.stderr.strip()}")
    return result.stdout


def rows(json_array, tail):
    """JSON_ARRAY(...) 로 조회해 숫자·NULL·문자열 구분을 그대로 받는다."""
    return [json.loads(line) for line in mysql(f"SELECT JSON_ARRAY({json_array}) {tail}", TEMP_DB).splitlines()]


def section(name, items):
    body = ",\n".join("    " + json.dumps(item, ensure_ascii=False, separators=(",", ":")) for item in items)
    return f'  "{name}": [\n{body}\n  ]'


def main():
    if mysql(f"SHOW DATABASES LIKE '{TEMP_DB}'").strip():
        sys.exit(f"임시 DB {TEMP_DB} 가 이미 있습니다. 내용을 확인하고 지운 뒤 다시 실행하세요.")
    try:
        for source in SOURCES:
            sql = (ROOT / "database" / source).read_text(encoding="utf-8")
            mysql(re.sub(r"\bcampusplan\b", TEMP_DB, sql))
        departments = rows("department_id, admission_year, college, department_name",
                           "FROM Department ORDER BY admission_year DESC, college, department_name")
        courses = rows("course_id, code, name, credits, category", "FROM Course ORDER BY name, code")
        rules = rows("rule_id, name, rule_type, required_value, required_course_id, college, department_name, "
                     "admission_year_from, admission_year_to, IF(is_verified, 1, 0)",
                     "FROM GraduationRule ORDER BY rule_id")
    finally:
        mysql(f"DROP DATABASE IF EXISTS {TEMP_DB}")

    OUT.write_text("{\n" + ",\n".join([
        section("departments", departments),
        section("courses", courses),
        section("rules", rules),
    ]) + "\n}\n", encoding="utf-8")
    print(f"{OUT.relative_to(ROOT)}: 학과 {len(departments)}, 과목 {len(courses)}, 졸업 규칙 {len(rules)}")


if __name__ == "__main__":
    main()
