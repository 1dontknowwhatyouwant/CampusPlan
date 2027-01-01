# CampusPlan Frontend

계획서에 정의된 Next.js, React, Tailwind CSS 기반 사용자 화면입니다. 화면 구성과 화면별 사용 API는 [화면 설계](../docs/screens.md), API 형식은 [API 명세](../docs/API.md)가 기준입니다.

## 기술 버전

- Node.js 24.x (로컬 확인 버전: 24.14.0)
- Next.js 16.4.6
- React / React DOM 19.3.0
- Tailwind CSS 4.3.3
- TypeScript 5.x

정확한 의존성 버전은 `package-lock.json`으로 고정합니다. 이 Next.js 버전은 기존 버전과 규칙이 다른 부분이 있으므로, 코드를 쓰기 전에 `node_modules/next/dist/docs/`의 해당 문서를 확인합니다.

## 설치 및 실행

```bash
npm ci
npm run dev
```

개발 서버는 기본적으로 `http://localhost:3000`에서 실행됩니다. 기본은 목업으로 동작하므로 백엔드와 DB가 필요 없습니다.

| 명령 | 설명 |
| --- | --- |
| `npm run dev` | 개발 서버 |
| `npm run build` | 프로덕션 빌드 |
| `npm run lint` | ESLint |

## 목업 (기본)

백엔드 서버를 운영하지 않으므로 API를 브라우저 안의 목업으로 대신합니다. 화면은 `lib/api.ts`의 `api`만 부르고, 목업은 백엔드와 같은 응답 형식·오류 코드·정렬을 돌려줍니다.

| 파일 | 내용 |
| --- | --- |
| `src/lib/mock/mockApi.ts` | 로그인, 조회, 쓰기, 학점 집계, 졸업 진단 등 API 동작 |
| `src/lib/mock/store.ts` | 기준 데이터 불러오기, 브라우저 저장소 읽기·쓰기 |
| `src/lib/mock/sample.ts` | **합성 샘플 데이터**: 학생, 수강 이력, 시간표, 봉사 내역, 임시 봉사 기준 |
| `src/lib/mock/catalog.json` | 학과·과목·공식 졸업 규칙. `database/seeds`의 05·07에서 생성하며 손으로 고치지 않음 |

- 데이터는 방문자 브라우저의 `localStorage`에만 저장됩니다. 다른 사람이나 다른 기기와 공유되지 않고, 브라우저 데이터를 지우면 사라집니다. 로그인 화면의 "샘플 데이터 초기화"로 처음 상태로 되돌립니다.
- 로그인 상태는 탭마다 따로입니다(`sessionStorage`). 한 탭은 학생, 다른 탭은 관리자로 열어 봉사 등록과 승인을 함께 시연할 수 있습니다(바뀐 내용은 화면을 다시 불러오면 보임).
- 샘플 계정(김학생, 이학생, 관리자)은 로그인 화면의 버튼으로 들어가며 비밀번호가 없습니다. 회원가입한 계정은 아이디와 비밀번호로 로그인합니다.
- 로그인과 권한 검사는 브라우저 안의 흉내이며 **보안 기능이 아닙니다**. 실제 개인정보나 다른 곳에서 쓰는 비밀번호를 넣지 않습니다.
- 학점·이수·졸업 판정의 원래 기준은 DB(`database/routines`)입니다. 목업은 그 규칙을 옮긴 것이라 DB 규칙을 바꾸면 `mockApi.ts`도 함께 고쳐야 합니다.
- 서버 전체 가입 횟수 제한(429 `TOO_MANY_SIGNUPS`)은 브라우저 한 대에서는 의미가 없어 넣지 않았습니다.
- 시드(05·07)를 바꾸면 MySQL 컨테이너를 띄우고 저장소 루트에서 `python3 frontend/scripts/export_mock_catalog.py`를 실행합니다(임시 DB를 만들었다 지우며 `campusplan` DB는 건드리지 않음). `catalog.json`이나 `sample.ts`를 바꾼 뒤에는 `sample.ts`의 `SAMPLE_VERSION`을 올려야 이미 방문한 브라우저에도 반영됩니다.

## 백엔드 연결 (선택)

기본값이 아니며, 환경 변수 `NEXT_PUBLIC_API_MODE=server`로 켰을 때만 씁니다. 로컬은 `frontend/.env.local`에 넣고 개발 서버를 다시 시작한 뒤 `backend/scripts/dev.sh run`으로 백엔드를 띄웁니다.

브라우저는 백엔드 주소를 직접 부르지 않고 같은 출처의 `/api/*`만 호출합니다. `next.config.ts`의 `rewrites`가 이 요청을 백엔드로 전달합니다.

- 이유: 로그인 쿠키(`JSESSIONID`)가 `SameSite=Lax`라서, 다른 출처의 백엔드를 브라우저가 직접 부르면 쿠키가 붙지 않습니다.
- 백엔드 주소는 환경 변수 `API_ORIGIN`으로 정합니다. 없으면 `http://localhost:8080`입니다. 로컬에서 다른 주소를 쓰려면 `frontend/.env.local`에 넣습니다(`.env.example` 참고, Git에 올리지 않음).

| 환경 | `API_ORIGIN` |
| --- | --- |
| 로컬 (`NEXT_PUBLIC_API_MODE=server`) | 설정하지 않음 (`http://localhost:8080`) |
| Vercel (`NEXT_PUBLIC_API_MODE=server`) | 배포한 백엔드 주소를 Vercel 프로젝트 환경 변수에 등록 (배포 방법은 [deploy/README.md](../deploy/README.md)) |

주의할 점:

- 백엔드는 상태를 바꾸는 요청(POST·PUT·PATCH·DELETE)의 `Origin`을 검사하며, 허용 목록에 없으면 403입니다. 프론트를 배포한 주소를 백엔드 서버의 `CORS_ALLOWED_ORIGINS`에 넣어야 합니다. 로컬 `http://localhost:3000`은 기본으로 허용됩니다. 반대로 배포된 백엔드는 `localhost:3000`을 허용하지 않으므로, 로컬 프론트는 로컬 백엔드에 연결합니다.
- Vercel의 `rewrites`는 `Origin` 헤더를 백엔드까지 그대로 전달합니다(2026-12-10 확인). 배포 후 저장 요청이 403이면 `CORS_ALLOWED_ORIGINS`의 주소를 확인합니다.
- 비밀 값(비밀번호, 토큰)은 코드와 저장소에 넣지 않습니다. `API_ORIGIN`은 주소일 뿐 비밀 값이 아닙니다.

## 구현 원칙

- 학점, 이수 여부, 봉사 누적 시간, 졸업 충족 여부는 API(`lib/api.ts`)가 준 값을 그대로 표시하고 화면에서 다시 계산하지 않습니다. 계산 기준은 DB에 있습니다.
- 서버 응답은 래퍼 없이 데이터 그대로이고, 오류는 `{ "error": { "code", "message" } }`입니다. 화면은 `error.message`를 보여주고 동작은 `error.code`와 HTTP 상태로 나눕니다.
- 401(`UNAUTHENTICATED`)이면 로그인 화면으로 보냅니다. 역할에 따른 화면 이동은 편의 기능이며, 권한 검사는 서버가 합니다.
- 필드명, 자료형, 상태값(성적, 학기 상태, 봉사 상태 등)은 `docs/API.md`와 같게 씁니다. 성적 척도 등 임시 가정인 값은 화면에서 확정된 사실처럼 쓰지 않습니다.
- 졸업 규칙 중 `isVerified: false`인 것은 "임시 기준"으로 구분해 표시합니다. 규칙이 없을 때(`allMet: null`)는 "졸업 불가"가 아니라 "판정할 규칙 없음"으로 표시합니다.
- 테스트 계정과 합성 데이터로 시연하는 화면은 실제 학생 데이터처럼 보이지 않게 합니다.

## 폴더 구조

```text
src/
  app/
    login/              로그인
    signup/             회원가입
    (student)/          dashboard, timetable, grades, volunteers, graduation (학생 화면, 공통 메뉴)
    admin/volunteers/   봉사 승인 (관리자)
  components/
    AuthLayout.tsx      로그인·회원가입 화면 공통 틀
    DemoAccounts.tsx    샘플 계정 선택과 초기화 (목업일 때만)
    AppShell.tsx        메뉴와 역할 확인 (넓은 화면 왼쪽 메뉴, 좁은 화면 위쪽 메뉴)
    TimetableGrid.tsx   월~토 × 교시 격자
    ui.tsx              카드, 배지, 진행 막대, 오류·빈 상태 등 공통 부품
  lib/
    api.ts              API 호출 모듈. 목업과 백엔드 중 하나를 고름 (401 → 로그인 화면)
    apiError.ts         API 오류 형식
    mock/               브라우저에서 동작하는 목업 API와 데이터
    auth.tsx            로그인 상태 확인(GET /api/auth/me)과 역할별 이동
    useApi.ts           조회 상태(로딩·오류·다시 조회) 훅
    types.ts            docs/API.md 응답 형식
```

화면 경로는 `/login`, `/signup`, `/dashboard`, `/timetable`, `/grades`, `/volunteers`, `/graduation`, `/admin/volunteers`입니다(자세한 내용은 [화면 설계](../docs/screens.md)). 구현 진행에 따라 폴더 구조는 바뀔 수 있습니다.

## 디자인

색, 글꼴, 메뉴 형태, 모바일 지원 범위는 [디자인 기준](../docs/DESIGN.md)에 제안안으로 정리했습니다(팀 확정 전). 값은 `src/app/globals.css`의 `@theme` 토큰과 공통 클래스(`.btn`, `.field` 등)로 한곳에서 관리합니다.

- 용도는 표, 폼, 카드, 진행 막대가 중심인 업무용 화면입니다. 소개 사이트용 연출은 쓰지 않습니다.
- 디자인을 바꿔도 화면 구성과 사용하는 API는 `docs/screens.md`를 따릅니다.
- 실제 데이터가 없는 곳에 임의의 숫자나 문구를 채우지 않습니다.

## 배포

Vercel에 프론트엔드만 올립니다. Root Directory를 `frontend`로 지정하면 되고 환경 변수는 필요 없습니다. 예전에 등록한 `API_ORIGIN`이 남아 있어도 쓰지 않으므로 동작에 영향이 없습니다.

백엔드를 다시 배포해 연결할 때만 확인할 것:

1. Vercel 환경 변수에 `NEXT_PUBLIC_API_MODE=server`와 `API_ORIGIN`(백엔드 주소)을 등록하고 Redeploy합니다. 값은 빌드할 때 정해집니다. `API_ORIGIN`이 빠지면 `/api/*`가 404 `DNS_HOSTNAME_RESOLVED_PRIVATE`가 됩니다
2. 배포된 프론트 주소를 백엔드 서버 `deploy/.env`의 `CORS_ALLOWED_ORIGINS`에 추가하고 `docker compose up -d`로 반영 (미리보기 주소를 쓰면 쉼표로 함께 추가)
3. 로그인, 학점 수정 같은 저장 요청이 403 없이 동작하는지 확인
