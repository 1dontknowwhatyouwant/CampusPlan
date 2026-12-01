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

개발 서버는 기본적으로 `http://localhost:3000`에서 실행됩니다. 로그인과 데이터 조회는 백엔드가 떠 있어야 동작합니다(`backend/scripts/dev.sh run`, 기본 `http://localhost:8080`).

| 명령 | 설명 |
| --- | --- |
| `npm run dev` | 개발 서버 |
| `npm run build` | 프로덕션 빌드 |
| `npm run lint` | ESLint |

## 백엔드 연결

브라우저는 백엔드 주소를 직접 부르지 않고 같은 출처의 `/api/*`만 호출합니다. `next.config.ts`의 `rewrites`가 이 요청을 백엔드로 전달합니다.

- 이유: 로그인 쿠키(`JSESSIONID`)가 `SameSite=Lax`라서, 다른 출처의 백엔드를 브라우저가 직접 부르면 쿠키가 붙지 않습니다.
- 백엔드 주소는 환경 변수 `API_ORIGIN`으로 정합니다. 없으면 `http://localhost:8080`입니다.

| 환경 | `API_ORIGIN` |
| --- | --- |
| 로컬 | 설정하지 않음 (`http://localhost:8080`) |
| Vercel | 배포한 백엔드 주소를 Vercel 프로젝트 환경 변수에 등록 (배포 방법은 [deploy/README.md](../deploy/README.md)) |

주의할 점:

- 백엔드는 상태를 바꾸는 요청(POST·PUT·PATCH·DELETE)의 `Origin`을 검사하며, 허용 목록에 없으면 403입니다. 프론트를 배포한 주소를 백엔드 서버의 `CORS_ALLOWED_ORIGINS`에 넣어야 합니다. 로컬 `http://localhost:3000`은 기본으로 허용됩니다.
- Vercel의 `rewrites`가 `Origin` 헤더를 그대로 전달하는지는 아직 확인하지 않았습니다. 배포 후 로그인 외의 저장 요청이 모두 403이면 이 부분을 먼저 확인합니다.
- 비밀 값(비밀번호, 토큰)은 코드와 저장소에 넣지 않습니다. `API_ORIGIN`은 주소일 뿐 비밀 값이 아닙니다.

## 구현 원칙

- 학점, 이수 여부, 봉사 누적 시간, 졸업 충족 여부는 서버가 준 값을 그대로 표시하고 화면에서 다시 계산하지 않습니다. 계산 기준은 DB에 있습니다.
- 서버 응답은 래퍼 없이 데이터 그대로이고, 오류는 `{ "error": { "code", "message" } }`입니다. 화면은 `error.message`를 보여주고 동작은 `error.code`와 HTTP 상태로 나눕니다.
- 401(`UNAUTHENTICATED`)이면 로그인 화면으로 보냅니다. 역할에 따른 화면 이동은 편의 기능이며, 권한 검사는 서버가 합니다.
- 필드명, 자료형, 상태값(성적, 학기 상태, 봉사 상태 등)은 `docs/API.md`와 같게 씁니다. 성적 척도 등 임시 가정인 값은 화면에서 확정된 사실처럼 쓰지 않습니다.
- 졸업 규칙 중 `isVerified: false`인 것은 "임시 기준"으로 구분해 표시합니다. 규칙이 없을 때(`allMet: null`)는 "졸업 불가"가 아니라 "판정할 규칙 없음"으로 표시합니다.
- 테스트 계정과 합성 데이터로 시연하는 화면은 실제 학생 데이터처럼 보이지 않게 합니다.

## 폴더 구조

```text
src/
  app/          라우트 (login, 학생 화면, admin)
  components/   공통 화면 요소 (레이아웃, 표, 시간표 격자 등)
  lib/          API 호출 모듈, 응답 타입, 로그인 상태
```

화면 경로는 `/login`, `/dashboard`, `/timetable`, `/grades`, `/volunteers`, `/graduation`, `/admin/volunteers`입니다(자세한 내용은 [화면 설계](../docs/screens.md)). 구현 진행에 따라 폴더 구조는 바뀔 수 있습니다.

## 디자인

시각 디자인(색, 글꼴, 간격, 메뉴 형태, 모바일 지원 범위)은 아직 정하지 않았습니다. 정해지면 이 절에 기준을 적고, 값은 Tailwind 설정이나 CSS 변수로 한곳에서 관리합니다.

- 용도는 표, 폼, 카드, 진행 막대가 중심인 업무용 화면입니다. 소개 사이트용 연출은 쓰지 않습니다.
- 디자인을 바꿔도 화면 구성과 사용하는 API는 `docs/screens.md`를 따릅니다.
- 실제 데이터가 없는 곳에 임의의 숫자나 문구를 채우지 않습니다.

## 배포

Vercel에 올립니다. 배포 전에 확인할 것:

1. Vercel 환경 변수 `API_ORIGIN`에 백엔드 주소 등록
2. 배포된 프론트 주소를 백엔드 서버 `deploy/.env`의 `CORS_ALLOWED_ORIGINS`에 추가하고 `docker compose up -d`로 반영 (미리보기 주소를 쓰면 쉼표로 함께 추가)
3. 로그인, 학점 수정 같은 저장 요청이 403 없이 동작하는지 확인
