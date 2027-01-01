"use client";

// 목업으로 동작할 때만 로그인 화면에 보여 주는 샘플 계정 선택과 초기화.
import { useState } from "react";
import { errorMessage } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { resetMockData } from "@/lib/mock/mockApi";
import { DEMO_ACCOUNTS } from "@/lib/mock/sample";
import { InlineError } from "./ui";

export function DemoAccounts() {
  const { state, loginDemo } = useAuth();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [resetDone, setResetDone] = useState(false);

  async function onPick(loginId: string) {
    setBusy(true);
    setError(null);
    setResetDone(false);
    try {
      await loginDemo(loginId);
      // 이동은 로그인 화면의 effect 가 처리합니다.
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  function onReset() {
    if (!window.confirm("이 브라우저에서 바꾼 내용과 가입한 계정을 모두 지우고 처음 샘플 데이터로 되돌릴까요?"))
      return;
    resetMockData();
    setResetDone(true);
  }

  return (
    <section aria-labelledby="demo-title" className="mt-8 border-t border-line pt-6">
      <h2 id="demo-title" className="text-[0.9375rem] font-bold">
        샘플 계정으로 둘러보기
      </h2>
      <p className="mt-1 text-sm text-muted">
        지어낸 데이터로 만든 계정이며 비밀번호가 없습니다. 바꾼 내용은 이 브라우저에만 저장됩니다.
      </p>
      <ul className="mt-4 space-y-2">
        {DEMO_ACCOUNTS.map(({ loginId, label, description }) => (
          <li key={loginId}>
            <button
              type="button"
              onClick={() => void onPick(loginId)}
              disabled={busy || state.status === "loading"}
              className="btn btn-secondary min-h-12 w-full justify-between gap-3 px-4"
            >
              <span>{label}</span>
              <span className="text-sm font-normal text-muted">{description}</span>
            </button>
          </li>
        ))}
      </ul>
      <InlineError message={error} />
      <p className="mt-4 text-sm text-muted">
        <button type="button" className="text-link" onClick={onReset} disabled={busy}>
          샘플 데이터 초기화
        </button>
        {resetDone && (
          <span role="status" className="ml-2">
            처음 상태로 되돌렸습니다.
          </span>
        )}
      </p>
    </section>
  );
}
