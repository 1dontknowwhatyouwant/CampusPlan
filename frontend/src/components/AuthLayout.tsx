// 로그인·회원가입 화면의 공통 틀. 왼쪽(모바일은 위쪽)에 서비스 소개, 오른쪽에 입력 폼을 둡니다.
export function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="grid min-h-screen bg-panel lg:grid-cols-[1fr_1.1fr]">
      <section className="flex flex-col justify-between bg-accent px-6 py-8 text-accent-ink sm:px-10 lg:px-14 lg:py-12">
        <div className="flex items-center gap-2 text-[1.0625rem] font-bold tracking-[-0.02em]">
          <span
            aria-hidden
            className="grid size-8 place-items-center rounded-[10px] bg-accent-ink text-[0.9375rem] font-bold text-accent"
          >
            C
          </span>
          CampusPlan
        </div>
        <div className="mt-10 lg:mt-0">
          <p className="text-[1.875rem] leading-[1.3] font-bold tracking-[-0.03em] sm:text-[2.5rem]">
            수강한 과목과 학점,
            <br />
            봉사시간과 졸업요건을
            <br />한 곳에서 확인합니다.
          </p>
          <ul className="mt-8 hidden gap-2 text-sm font-semibold sm:flex sm:flex-wrap">
            <li className="rounded-full bg-accent-ink/15 px-3 py-1.5">주간 시간표</li>
            <li className="rounded-full bg-accent-ink/15 px-3 py-1.5">학점 집계</li>
            <li className="rounded-full bg-accent-ink/15 px-3 py-1.5">봉사시간 승인</li>
            <li className="rounded-full bg-accent-ink/15 px-3 py-1.5">졸업요건 진단</li>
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
