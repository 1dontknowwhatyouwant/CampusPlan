"use client";

// 로그인 후 화면의 틀. 넓은 화면은 왼쪽 메뉴, 좁은 화면은 위쪽 가로 메뉴(docs/DESIGN.md).
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { useAuth, useRequireRole } from "@/lib/auth";
import type { Role } from "@/lib/types";
import { ErrorNotice, Loading } from "./ui";

const MENUS: Record<Role, { href: string; label: string }[]> = {
  STUDENT: [
    { href: "/dashboard", label: "대시보드" },
    { href: "/timetable", label: "시간표" },
    { href: "/grades", label: "학점/성적" },
    { href: "/volunteers", label: "봉사시간" },
    { href: "/graduation", label: "졸업요건 진단" },
  ],
  ADMIN: [{ href: "/admin/volunteers", label: "봉사 승인" }],
};

function Mark() {
  return (
    <Link href="/" className="flex items-center gap-2 font-semibold tracking-tight">
      <span
        aria-hidden
        className="grid size-7 place-items-center rounded-md bg-accent text-sm text-accent-ink"
      >
        C
      </span>
      CampusPlan
    </Link>
  );
}

export function AppShell({ role, children }: { role: Role; children: React.ReactNode }) {
  const { state, logout, retry } = useAuth();
  const account = useRequireRole(role);
  const pathname = usePathname();
  const [loggingOut, setLoggingOut] = useState(false);

  if (state.status === "error") {
    return (
      <div className="mx-auto max-w-md p-6">
        <ErrorNotice message={state.message} onRetry={retry} />
      </div>
    );
  }
  if (!account) return <Loading label="로그인 상태 확인 중" />;

  const menu = MENUS[role];
  const who = account.name ?? (role === "ADMIN" ? "관리자" : account.loginId);

  async function onLogout() {
    setLoggingOut(true);
    await logout();
  }

  const nav = (
    <ul className="flex gap-1 lg:flex-col">
      {menu.map((item) => {
        const active = pathname === item.href || pathname.startsWith(item.href + "/");
        return (
          <li key={item.href}>
            <Link
              href={item.href}
              aria-current={active ? "page" : undefined}
              className={`flex min-h-10 items-center rounded-md px-3 text-[0.9375rem] whitespace-nowrap transition-colors ${
                active
                  ? "bg-accent-soft font-medium text-accent"
                  : "text-muted hover:bg-surface hover:text-ink"
              }`}
            >
              {item.label}
            </Link>
          </li>
        );
      })}
    </ul>
  );

  return (
    <div className="min-h-screen lg:grid lg:grid-cols-[15rem_1fr]">
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:rounded-md focus:bg-panel focus:px-3 focus:py-2"
      >
        본문으로 건너뛰기
      </a>

      {/* 넓은 화면: 왼쪽 메뉴 */}
      <aside className="hidden border-r border-line bg-panel lg:flex lg:h-screen lg:sticky lg:top-0 lg:flex-col lg:p-4">
        <div className="px-2 py-2">
          <Mark />
        </div>
        <nav aria-label="주 메뉴" className="mt-6 flex-1">
          {nav}
        </nav>
        <div className="border-t border-line px-2 pt-4">
          <p className="truncate text-sm font-medium">{who}</p>
          <p className="truncate text-xs text-muted">{role === "ADMIN" ? "관리자" : account.loginId}</p>
          <button
            type="button"
            onClick={onLogout}
            disabled={loggingOut}
            className="btn btn-secondary btn-sm mt-3 w-full"
          >
            로그아웃
          </button>
        </div>
      </aside>

      {/* 좁은 화면: 위쪽 막대 + 가로 메뉴 */}
      <header className="sticky top-0 z-10 border-b border-line bg-panel lg:hidden">
        <div className="flex items-center justify-between px-4 py-2">
          <Mark />
          <button
            type="button"
            onClick={onLogout}
            disabled={loggingOut}
            className="btn btn-secondary btn-sm min-h-10"
          >
            로그아웃
          </button>
        </div>
        <nav aria-label="주 메뉴" className="overflow-x-auto px-3 pb-2">
          {nav}
        </nav>
      </header>

      <main id="main" className="min-w-0 px-4 py-6 sm:px-6 lg:px-10 lg:py-10">
        <div className="mx-auto max-w-6xl">{children}</div>
      </main>
    </div>
  );
}
