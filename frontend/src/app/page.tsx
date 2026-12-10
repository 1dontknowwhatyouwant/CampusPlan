"use client";

// / 는 로그인 여부와 역할에 따라 첫 화면으로 보냅니다.
import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { ErrorNotice, Loading } from "@/components/ui";
import { homeFor, useAuth } from "@/lib/auth";

export default function Home() {
  const { state, retry } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (state.status === "anonymous") router.replace("/login");
    else if (state.status === "signed-in") router.replace(homeFor(state.account.role));
  }, [state, router]);

  if (state.status === "error") {
    return (
      <div className="mx-auto max-w-md p-6">
        <ErrorNotice message={state.message} onRetry={retry} />
      </div>
    );
  }
  return <Loading label="이동 중" />;
}
