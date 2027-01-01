"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { ApiError, IS_MOCK, errorMessage } from "@/lib/api";
import { AuthLayout } from "@/components/AuthLayout";
import { DemoAccounts } from "@/components/DemoAccounts";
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
    } finally {
      // 로그아웃하고 돌아와도 이 화면의 상태가 보존되므로 성공해도 비운다.
      setPassword("");
      setSubmitting(false);
    }
  }

  return (
    <AuthLayout>
      <div className="w-full max-w-sm">
        <form onSubmit={onSubmit} noValidate>
          <h1 className="text-[1.625rem] font-bold tracking-[-0.02em]">로그인</h1>
          <p className="mt-1 text-sm text-muted">
            아이디와 비밀번호를 입력하세요.
          </p>

          <div className="mt-8 space-y-4">
            <div>
              <label
                htmlFor="loginId"
                className="mb-2 block text-sm font-semibold text-ink-soft"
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
                className="mb-2 block text-sm font-semibold text-ink-soft"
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
            className="btn btn-primary mt-7 min-h-[3.25rem] w-full text-base"
            disabled={
              submitting ||
              !loginId.trim() ||
              !password ||
              state.status === "loading"
            }
          >
            {submitting ? "로그인 중…" : "로그인"}
          </button>

          <p className="mt-6 text-sm text-muted">
            계정이 없으면{" "}
            <Link href="/signup" className="text-link">
              회원가입
            </Link>
            을 하세요. 비밀번호 찾기는 제공하지 않습니다.
          </p>
        </form>
        {IS_MOCK && <DemoAccounts />}
      </div>
    </AuthLayout>
  );
}
