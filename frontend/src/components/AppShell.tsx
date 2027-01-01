"use client";

// 로그인 후 화면의 틀. 넓은 화면은 왼쪽 메뉴, 좁은 화면은 위쪽 막대 + 아래쪽 탭(docs/DESIGN.md).
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { IS_MOCK } from "@/lib/api";
import { useAuth, useRequireRole } from "@/lib/auth";
import type { Role } from "@/lib/types";
import { ErrorNotice, Loading } from "./ui";

type IconName = "home" | "calendar" | "chart" | "heart" | "flag" | "check";

interface MenuItem {
  href: string;
  label: string;
  /** 아래쪽 탭에 쓰는 짧은 이름 */
  short: string;
  icon: IconName;
}

const MENUS: Record<Role, MenuItem[]> = {
  STUDENT: [
    { href: "/dashboard", label: "대시보드", short: "홈", icon: "home" },
    { href: "/timetable", label: "시간표", short: "시간표", icon: "calendar" },
    { href: "/grades", label: "학점/성적", short: "성적", icon: "chart" },
    { href: "/volunteers", label: "봉사시간", short: "봉사", icon: "heart" },
    { href: "/graduation", label: "졸업요건 진단", short: "졸업", icon: "flag" },
  ],
  ADMIN: [{ href: "/admin/volunteers", label: "봉사 승인", short: "봉사 승인", icon: "check" }],
};

const ICON_PATHS: Record<IconName, string> = {
  home: "M4 10.5 12 4l8 6.5V19a1 1 0 0 1-1 1h-4.5v-5.5h-5V20H5a1 1 0 0 1-1-1z",
  calendar: "M5 6h14a1 1 0 0 1 1 1v12a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1zM4 10.5h16M8.5 4v4M15.5 4v4",
  chart: "M5 20V11M12 20V5M19 20v-6",
  heart: "M12 19.5s-7.5-4.6-7.5-10A4.2 4.2 0 0 1 12 7a4.2 4.2 0 0 1 7.5 2.5c0 5.4-7.5 10-7.5 10z",
  flag: "M6 21V4M6 5h11l-2.2 4L17 13H6",
  check: "M5 12.5 9.5 17 19 7.5",
};

function Icon({ name, className = "" }: { name: IconName; className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      aria-hidden
      className={`size-6 ${className}`}
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d={ICON_PATHS[name]} />
    </svg>
  );
}

function Mark() {
  return (
    <Link href="/" className="flex items-center gap-2 text-[1.0625rem] font-bold tracking-[-0.02em]">
      <span
        aria-hidden
        className="grid size-8 place-items-center rounded-[10px] bg-accent text-[0.9375rem] font-bold text-accent-ink"
      >
        C
      </span>
      CampusPlan
    </Link>
  );
}

function isActive(pathname: string, href: string) {
  return pathname === href || pathname.startsWith(href + "/");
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
  // 메뉴가 하나뿐이면(관리자) 아래쪽 탭을 두지 않습니다.
  const showTabs = menu.length > 1;

  async function onLogout() {
    setLoggingOut(true);
    await logout();
    // 화면을 옮겨도 이 컴포넌트의 상태가 보존되므로, 다시 로그인했을 때 버튼이 잠겨 있지 않게 되돌린다.
    setLoggingOut(false);
  }

  return (
    <div className="min-h-screen lg:grid lg:grid-cols-[16rem_1fr]">
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:rounded-md focus:bg-panel focus:px-3 focus:py-2"
      >
        본문으로 건너뛰기
      </a>

      {/* 넓은 화면: 왼쪽 메뉴 */}
      <aside className="hidden lg:sticky lg:top-0 lg:flex lg:h-screen lg:flex-col lg:px-4 lg:py-6">
        <div className="px-3">
          <Mark />
        </div>
        <nav aria-label="주 메뉴" className="mt-8 flex-1">
          <ul className="flex flex-col gap-1">
            {menu.map((item) => {
              const active = isActive(pathname, item.href);
              return (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    aria-current={active ? "page" : undefined}
                    className={`flex min-h-11 items-center gap-3 rounded-md px-3 text-[0.9375rem] transition-colors ${
                      active
                        ? "bg-panel font-bold text-ink"
                        : "font-medium text-muted hover:bg-surface-strong/60 hover:text-ink"
                    }`}
                  >
                    <Icon name={item.icon} className={`size-5 ${active ? "text-accent" : "text-faint"}`} />
                    {item.label}
                  </Link>
                </li>
              );
            })}
          </ul>
        </nav>
        <div className="rounded-lg bg-panel p-4">
          <p className="truncate text-[0.9375rem] font-bold">{who}</p>
          <p className="truncate text-sm text-muted">{role === "ADMIN" ? "관리자" : account.loginId}</p>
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

      {/* 좁은 화면: 위쪽 막대 */}
      <header className="sticky top-0 z-20 flex items-center justify-between bg-bg/90 px-4 py-2.5 backdrop-blur lg:hidden">
        <Mark />
        <button
          type="button"
          onClick={onLogout}
          disabled={loggingOut}
          className="btn btn-secondary btn-sm bg-panel"
        >
          로그아웃
        </button>
      </header>

      <main
        id="main"
        className={`min-w-0 px-4 pt-3 sm:px-6 lg:px-10 lg:py-10 ${showTabs ? "pb-28 lg:pb-10" : "pb-10"}`}
      >
        <div className="mx-auto max-w-5xl">
          {IS_MOCK && (
            <p className="mb-4 px-1 text-sm text-muted">
              시연용 샘플 데이터입니다. 실제 학생 기록이 아니며, 바꾼 내용은 이 브라우저에만 저장됩니다.
            </p>
          )}
          {children}
        </div>
      </main>

      {/* 좁은 화면: 아래쪽 탭 */}
      {showTabs && (
        <nav
          aria-label="주 메뉴"
          className="fixed inset-x-0 bottom-0 z-20 border-t border-line bg-panel/95 pb-[env(safe-area-inset-bottom)] backdrop-blur lg:hidden"
        >
          <ul className="mx-auto grid max-w-lg grid-cols-5">
            {menu.map((item) => {
              const active = isActive(pathname, item.href);
              return (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    aria-current={active ? "page" : undefined}
                    className={`flex min-h-16 flex-col items-center justify-center gap-1 text-[0.6875rem] font-semibold transition-colors ${
                      active ? "text-ink" : "text-faint"
                    }`}
                  >
                    <Icon name={item.icon} className={active ? "text-accent" : ""} />
                    {item.short}
                  </Link>
                </li>
              );
            })}
          </ul>
        </nav>
      )}
    </div>
  );
}
