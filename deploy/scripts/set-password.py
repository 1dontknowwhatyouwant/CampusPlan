#!/usr/bin/env python3
"""배포 DB 의 로그인 계정 비밀번호를 바꿉니다. (표준 라이브러리만 사용)

사용법(저장소 루트에서): python3 deploy/scripts/set-password.py <login_id>
비밀번호는 화면에 표시되지 않는 입력창에서 받고, 명령 줄이나 기록에는 남기지 않습니다.
해시 형식은 백엔드 PasswordHasher 와 같습니다: pbkdf2_sha256$반복횟수$salt(hex)$hash(hex)
"""
import getpass
import hashlib
import os
import re
import secrets
import subprocess
import sys

ITERATIONS = 600_000
MIN_LENGTH = 12


def make_hash(password: str) -> str:
    salt = secrets.token_bytes(16)
    derived = hashlib.pbkdf2_hmac("sha256", password.encode("utf-8"), salt, ITERATIONS, dklen=32)
    return f"pbkdf2_sha256${ITERATIONS}${salt.hex()}${derived.hex()}"


def main() -> int:
    if len(sys.argv) != 2 or not re.fullmatch(r"[A-Za-z0-9_.-]{1,50}", sys.argv[1]):
        print("사용법: python3 deploy/scripts/set-password.py <login_id>", file=sys.stderr)
        return 2
    login_id = sys.argv[1]
    password = getpass.getpass(f"{login_id} 의 새 비밀번호({MIN_LENGTH}자 이상): ")
    if len(password) < MIN_LENGTH:
        print(f"비밀번호는 {MIN_LENGTH}자 이상이어야 합니다.", file=sys.stderr)
        return 1
    if password != getpass.getpass("한 번 더 입력: "):
        print("두 입력이 다릅니다.", file=sys.stderr)
        return 1

    # login_id 는 위에서 영문·숫자·_.- 만 허용했고, 해시는 16진수와 $ 로만 이루어져 SQL 에 안전하다.
    sql = (f"UPDATE campusplan.Account SET password_hash = '{make_hash(password)}' "
           f"WHERE login_id = '{login_id}'; SELECT ROW_COUNT();")
    compose = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "docker-compose.yml")
    result = subprocess.run(
        ["docker", "compose", "-f", compose, "exec", "-T", "mysql",
         "sh", "-c", 'mysql -N -uroot -p"$MYSQL_ROOT_PASSWORD"'],
        input=sql, text=True, capture_output=True)
    if result.returncode != 0:
        print(result.stderr.strip(), file=sys.stderr)
        return 1
    if result.stdout.strip().splitlines()[-1:] != ["1"]:
        print(f"계정 '{login_id}' 을(를) 찾지 못했습니다.", file=sys.stderr)
        return 1
    print(f"'{login_id}' 의 비밀번호를 바꿨습니다.")
    return 0


if __name__ == "__main__":
    sys.exit(main())
