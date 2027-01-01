# 배포 가이드 (백엔드 + DB)

백엔드 API와 MySQL을 서버 한 대에 Docker Compose로 올리는 방법입니다. 프론트엔드는 별도 호스팅(예: Vercel)에 두고, 이 서버의 API 주소로 연결합니다.

> 이 구성은 로컬 Docker에서 기동·로그인·HTTPS 쿠키(`Secure`) 동작까지 확인했고, GCP 서버에 올려 Vercel 프론트와 연결하는 것까지 확인했습니다(2026-12-10: Vercel 경유 `/api/health` 200, 허용 출처 요청 통과, 다른 출처 403).
>
> **현재 배포된 서버는 없습니다.** 비용 문제로 2027-01-01에 GCP VM·디스크·고정 IP·스냅샷을 모두 삭제했습니다. 다시 배포하려면 아래 절차를 처음부터 진행하고, 서버 주소가 바뀌므로 `SITE_ADDRESS`와 Vercel의 `API_ORIGIN`을 새 주소로 설정합니다(5절). 지금은 프론트엔드만 목업으로 배포하므로 이 절차는 백엔드를 다시 쓸 때만 필요합니다.

## 1. 구성

```text
브라우저 ── 프론트엔드(Vercel) ── /api/* 를 넘김(rewrites) ──▶ Caddy(80·443, HTTPS) ──▶ Tomcat(API) ──▶ MySQL
```

| 서비스 | 이미지 | 바깥 노출 |
|---|---|---|
| `caddy` | `caddy:2` | 80, 443 (HTTPS 인증서 자동 발급, `/api/*`만 전달) |
| `api` | `backend/Dockerfile`로 빌드(Tomcat 10.1 + JDK 17) | 없음 (컨테이너 네트워크 안에서만) |
| `mysql` | `mysql:8.0` | 없음. `database/`의 SQL 01~07을 처음 한 번 자동 실행 |

- 메모리가 작은 서버용으로 MySQL(`mysql/low-memory.cnf`)과 JVM(`-Xmx192m`) 설정을 줄였습니다. 로컬에서 세 컨테이너가 합쳐 약 410MB를 썼습니다.
- API는 앱 전용 DB 계정(`campusplan`, `campusplan` DB에만 권한)으로 접속합니다. root 비밀번호는 API에 전달하지 않습니다.

## 2. 서버 준비 (GCP Always Free e2-micro 기준)

아래 무료 조건은 작성 시점에 알고 있던 내용이며 정책이 바뀔 수 있으니 가입 전에 GCP 공식 Free Tier 안내로 확인합니다.

- e2-micro 1대는 미국 리전(us-west1, us-central1, us-east1)에서만 무료입니다. 서울 리전은 무료 대상이 아닙니다. 메모리는 1GB입니다.
- 카드 등록이 필요하므로 **예산 알림**을 꼭 설정합니다.
- 방화벽에서 80, 443 포트(TCP)를 허용합니다. 22(SSH) 외에는 열지 않습니다.
- 외부 IP는 고정으로 예약하는 편이 좋습니다. (고정 IP의 과금 조건도 공식 안내로 확인)
- 메모리가 모자라므로 **스왑 2GB**를 만듭니다. 이미지 빌드(Maven)에도 필요합니다.

```bash
sudo fallocate -l 2G /swapfile && sudo chmod 600 /swapfile
sudo mkswap /swapfile && sudo swapon /swapfile
echo '/swapfile none swap sw 0 0' | sudo tee -a /etc/fstab
```

Docker(Compose 플러그인 포함)와 git, python3을 설치합니다.

## 3. 백엔드 주소(도메인)

HTTPS 인증서를 받으려면 서버 IP를 가리키는 도메인이 필요합니다.

- 도메인이 있으면 A 레코드를 서버 외부 IP로 지정하고 그 이름을 씁니다.
- 없으면 `sslip.io`처럼 IP를 이름에 넣는 무료 주소를 쓸 수 있습니다. 서버 외부 IP의 점(`.`)을 하이픈(`-`)으로 바꿔 `.sslip.io`를 붙이면 됩니다(예: IP가 `203.0.113.10`이면 `203-0-113-10.sslip.io`). 여러 사람이 같이 쓰는 도메인이라 인증서 발급 횟수 제한에 걸릴 수 있으니, 실패하면 본인 소유 도메인이나 다른 무료 DDNS를 씁니다.

## 4. 배포 절차

```bash
git clone <저장소 주소> && cd CampusPlan/deploy
cp .env.example .env
nano .env        # 비밀번호 두 개(길고 서로 다르게), SITE_ADDRESS, CORS_ALLOWED_ORIGINS 입력
```

**먼저 DB만 올리고 테스트 계정 비밀번호를 바꾼 뒤** 나머지를 올립니다. `06_seed_test.sql`의 테스트 계정(`student1`, `student2`, `admin`)은 비밀번호가 저장소에 공개되어 있어서, 바꾸기 전에 API를 열면 누구나 로그인할 수 있습니다.

```bash
docker compose up -d mysql
docker compose ps                     # mysql 이 healthy 가 될 때까지 기다림
python3 scripts/set-password.py admin     # 12자 이상, 화면에 표시되지 않는 입력창
python3 scripts/set-password.py student1
python3 scripts/set-password.py student2
docker compose up -d --build          # API 빌드와 Caddy 기동 (처음에는 수 분)
```

확인:

```bash
curl https://<SITE_ADDRESS>/api/health     # {"status":"ok","database":"up"}
```

- 로그인 계정을 쓰지 않을 계정은 DB에서 삭제하거나 비밀번호를 바꿉니다.
- `06_seed_test.sql`은 합성 테스트 데이터입니다. 실제 학생 정보가 아닙니다.
- DB 초기화 SQL은 데이터 볼륨이 비어 있을 때 한 번만 실행됩니다. 스키마가 바뀌면 DB 볼륨을 지우고 처음부터 다시 구축합니다(**데이터 삭제**, 아래 명령). `docker compose down -v`는 Caddy의 인증서 볼륨까지 지워 인증서를 다시 받아야 하므로 DB 볼륨만 지웁니다.
- 초기화 SQL은 `mysql/charset.cnf`(클라이언트 문자셋 utf8mb4)가 있어야 한글이 깨지지 않습니다. 이 설정이 생기기 전에 만든 DB는 학과·과목 이름 같은 한글이 깨져 있으므로(예: `/api/departments`의 학과 이름이 `í•™ê³¼`처럼 나옴) 아래처럼 다시 구축합니다.

```bash
docker compose down
docker volume ls | grep mysql-data        # 볼륨 이름 확인 (보통 deploy_mysql-data)
docker volume rm deploy_mysql-data        # DB 데이터 삭제
docker compose up -d mysql                 # 이후는 위 순서대로 비밀번호 설정 → 전체 기동
```

## 5. 프론트엔드(Vercel)와 연결

로그인 쿠키가 `SameSite=Lax`라서, 프론트엔드와 API 주소가 다르면 브라우저가 쿠키를 보내지 않습니다. 그래서 프론트에서 `/api/*`를 같은 주소로 호출하고, Next.js가 서버 쪽에서 백엔드로 넘기게 합니다.

이 설정은 `frontend/next.config.ts`의 `rewrites`에 있습니다. 프론트는 기본이 목업이라, Vercel 환경 변수에 `NEXT_PUBLIC_API_MODE=server`를 넣어야 이 설정이 켜집니다. `API_ORIGIN`이 없으면 `http://localhost:8080`으로 넘깁니다.

- Vercel 환경 변수 `API_ORIGIN`에 `https://<SITE_ADDRESS>`를 넣습니다(끝에 `/` 없이, Production 환경에 체크). rewrites 주소는 빌드할 때 정해지므로, 값을 넣거나 바꾼 뒤에는 Deployments에서 Redeploy해야 반영됩니다.
- Vercel 프로젝트의 Root Directory는 `frontend`입니다.
- 프론트 코드는 `fetch("/api/...")`처럼 상대 경로로 호출합니다.
- 서버 `.env`의 `CORS_ALLOWED_ORIGINS`에 프론트 주소(예: `https://campusplan.vercel.app`)를 넣습니다. 상태를 바꾸는 요청은 이 주소의 `Origin`만 통과합니다.
- 프론트가 쿠키를 받는 주소가 프론트 도메인이 되므로, Vercel의 미리보기 주소(배포마다 바뀜)는 허용 목록에 없으면 403이 납니다. 필요하면 쉼표로 추가합니다.
- Vercel의 rewrites는 브라우저의 `Origin` 헤더를 백엔드까지 그대로 전달합니다(2026-12-10 확인). 저장 요청이 403 `FORBIDDEN`이면 `CORS_ALLOWED_ORIGINS`의 주소를 확인합니다.
- Vercel 주소의 `/api/*`가 404 `DNS_HOSTNAME_RESOLVED_PRIVATE`이면 `API_ORIGIN`이 빌드에 들어가지 않아 `localhost`로 넘기는 상태입니다. 환경 변수를 확인하고 Redeploy합니다.

## 6. 운영

```bash
docker compose logs -f api          # 로그
docker compose pull && docker compose up -d --build   # 코드 갱신 후 재배포
docker compose stop                 # 중지(데이터 유지)
docker compose exec mysql sh -c 'mysqldump -uroot -p"$MYSQL_ROOT_PASSWORD" campusplan' > backup.sql   # 백업
```

## 7. 알려진 한계

- 로그인 시도는 계정당 5회로 제한하고 15분 동안 잠급니다. 이 제한은 서버 메모리에만 있어 컨테이너를 다시 시작하면 풀립니다. 세션 만료 시간은 Tomcat 기본값(30분)입니다.
- 서버가 미국에 있으면 한국에서 응답이 느릴 수 있습니다.
- 메모리 1GB는 시연 규모 기준입니다. 느려지거나 컨테이너가 종료되면 `docker compose logs`와 `free -m`을 확인합니다.
- `.env`에는 비밀번호가 들어가므로 Git에 올리지 않습니다. (`.gitignore`가 제외함)
