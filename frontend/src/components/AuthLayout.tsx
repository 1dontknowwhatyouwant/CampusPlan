// 로그인·회원가입 화면의 공통 틀. 왼쪽(모바일은 위쪽)에 서비스 소개, 오른쪽에 입력 폼을 둡니다.
export function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="grid min-h-screen lg:grid-cols-[1fr_1.1fr]">
      <section className="flex flex-col justify-between bg-accent px-6 py-8 text-accent-ink sm:px-10 lg:px-14 lg:py-12">
        <div className="flex items-center gap-2 font-semibold tracking-tight">
          <span
            aria-hidden
            className="grid size-7 place-items-center rounded-md bg-accent-ink text-sm text-accent"
          >
            C
          </span>
          CampusPlan
        </div>
        <div className="mt-10 lg:mt-0">
          <p className="text-3xl leading-snug font-medium tracking-tight sm:text-4xl">
            수강한 과목과 학점,
            <br />
            봉사시간과 졸업요건을
            <br />한 곳에서 확인합니다.
          </p>
          <ul className="mt-8 hidden gap-x-6 gap-y-2 text-sm text-accent-ink/80 sm:flex sm:flex-wrap">
            <li>주간 시간표</li>
            <li>학점 집계</li>
            <li>봉사시간 승인</li>
            <li>졸업요건 진단</li>
          </ul>
        </div>
        <p className="mt-10 hidden text-xs text-accent-ink/70 lg:block">
          한서대학교 데이터베이스 캡스톤디자인 프로젝트
        </p>
      </section>

      <section className="flex items-center justify-center px-6 py-12 sm:px-10">{children}</section>
    </div>
  );
}
