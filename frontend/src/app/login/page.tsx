"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { ApiError, errorMessage } from "@/lib/api";
import { homeFor, useAuth } from "@/lib/auth";

function loginErrorMessage(error: unknown) {
  if (error instanceof ApiError) {
    if (error.code === "INVALID_CREDENTIALS")
      return "아이디 또는 비밀번호가 올바르지 않습니다";
    if (error.code === "TOO_MANY_ATTEMPTS") return error.message; // 남은 잠금 시간 포함
    if (error.code === "FORBIDDEN")
      return "허용되지 않은 주소에서 보낸 요청입니다. 서버의 허용 출처(CORS_ALLOWED_ORIGINS)를 확인해 주세요";
  }
  return errorMessage(error);
}

export default function LoginPage() {
  const { state, login } = useAuth();
  const router = useRouter();
  const [loginId, setLoginId] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [locked, setLocked] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (state.status === "signed-in")
      router.replace(homeFor(state.account.role));
  }, [state, router]);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLocked(false);
    setSubmitting(true);
    try {
      await login(loginId.trim(), password);
      // 이동은 위 effect 가 역할에 맞게 처리합니다.
    } catch (err) {
      setError(loginErrorMessage(err));
      setLocked(err instanceof ApiError && err.code === "TOO_MANY_ATTEMPTS");
      setPassword("");
      setSubmitting(false);
    }
  }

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

      <section className="flex items-center justify-center px-6 py-12 sm:px-10">
        <form onSubmit={onSubmit} className="w-full max-w-sm" noValidate>
          <h1 className="text-2xl font-semibold tracking-tight">로그인</h1>
          <p className="mt-1 text-sm text-muted">
            아이디와 비밀번호를 입력하세요.
          </p>

          <div className="mt-8 space-y-4">
            <div>
              <label
                htmlFor="loginId"
                className="mb-1.5 block text-sm font-medium"
              >
                아이디
              </label>
              <input
                id="loginId"
                name="loginId"
                className="field"
                autoComplete="username"
                autoCapitalize="none"
                spellCheck={false}
                required
                value={loginId}
                onChange={(e) => setLoginId(e.target.value)}
              />
            </div>
            <div>
              <label
                htmlFor="password"
                className="mb-1.5 block text-sm font-medium"
              >
                비밀번호
              </label>
              <input
                id="password"
                name="password"
                type="password"
                className="field"
                autoComplete="current-password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
            </div>
          </div>

          {error && (
            <p
              role="alert"
              className={`mt-4 rounded-md px-3 py-2 text-sm ${
                locked ? "bg-warn-soft text-warn" : "bg-danger-soft text-danger"
              }`}
            >
              {error}
            </p>
          )}

          <button
            type="submit"
            className="btn btn-primary mt-6 w-full"
            disabled={
              submitting ||
              !loginId.trim() ||
              !password ||
              state.status === "loading"
            }
          >
            {submitting ? "로그인 중…" : "로그인"}
          </button>

          <p className="mt-6 text-xs text-muted">
            회원가입과 비밀번호 찾기는 제공하지 않습니다. 계정이 필요하면
            관리자에게 문의하세요.
          </p>
        </form>
      </section>
    </div>
  );
}
