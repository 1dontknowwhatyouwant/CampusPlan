"use client";

import Link from "next/link";
import { TimetableGrid } from "@/components/TimetableGrid";
import {
  Badge,
  Empty,
  ErrorNotice,
  Loading,
  Panel,
  Progress,
  Stat,
  TentativeBadge,
  formatNumber,
  semesterLabel,
} from "@/components/ui";
import { api } from "@/lib/api";
import { useApi } from "@/lib/useApi";
import type { GraduationCheck, GraduationRule } from "@/lib/types";

function graduationSummary(check: GraduationCheck) {
  if (check.allMet === null) return { tone: "neutral" as const, label: "판정할 규칙 없음" };
  if (check.allMet) return { tone: "ok" as const, label: "모든 기준 충족" };
  return { tone: "warn" as const, label: "미충족 기준 있음" };
}

/** 대시보드 맨 위에 보여 줄 총 이수학점 규칙. 공식 기준을 먼저 고릅니다. 판정은 서버 값(isMet)을 그대로 씁니다. */
function totalCreditRule(check: GraduationCheck): GraduationRule | null {
  const rules = check.rules.filter((r) => r.ruleType === "TOTAL_CREDITS");
  return rules.find((r) => r.isVerified) ?? rules[0] ?? null;
}

export default function DashboardPage() {
  const { data, error, loading, reload } = useApi(api.dashboard, "dashboard");

  if (loading && !data) return <Loading />;
  if (error && !data) return <ErrorNotice error={error} onRetry={reload} />;
  if (!data) return null;

  const { student, credits, graduationCheck, timetable } = data;
  const metCount = graduationCheck.rules.filter((r) => r.isMet).length;
  const summary = graduationSummary(graduationCheck);
  const hasTentative = graduationCheck.rules.some((r) => !r.isVerified);
  const total = totalCreditRule(graduationCheck);
  const remaining = total ? Math.max(0, total.requiredValue - total.currentValue) : 0;
  const unscheduled = timetable?.entries.filter((e) => e.slots.length === 0) ?? [];

  return (
    <>
      {/* 맨 위: 졸업까지 남은 학점 */}
      <section aria-labelledby="hero-title" className="rounded-lg bg-panel p-6 sm:p-8">
        <p className="text-[0.9375rem] text-muted">
          {student.college} {student.departmentName}, {student.admissionYear}년 입학
        </p>
        <h1 id="hero-title" className="mt-1 text-lg font-bold">
          {student.name}님
          {total ? (total.isMet ? ", 졸업 학점을 모두 채웠어요" : ", 졸업까지") : "의 이수 학점"}
        </h1>

        {total && !total.isMet ? (
          <p className="mt-2 flex items-baseline gap-1">
            <span className="num text-[3.25rem] leading-none font-bold tracking-[-0.03em] text-accent sm:text-[4rem]">
              {formatNumber(remaining)}
            </span>
            <span className="text-2xl font-bold">학점 남았어요</span>
          </p>
        ) : (
          <p className="mt-2 flex items-baseline gap-1">
            <span className="num text-[3.25rem] leading-none font-bold tracking-[-0.03em] text-accent sm:text-[4rem]">
              {formatNumber(credits.totalCredits)}
            </span>
            <span className="text-2xl font-bold">학점</span>
          </p>
        )}

        {total && (
          <div className="mt-6">
            <Progress value={total.currentValue} max={total.requiredValue} met={total.isMet} />
            <p className="mt-2 flex flex-wrap items-center gap-2 text-sm text-muted">
              <span>
                <span className="num font-semibold text-ink-soft">{formatNumber(total.currentValue)}</span> /{" "}
                <span className="num">{formatNumber(total.requiredValue)}</span>학점 이수
              </span>
              {!total.isVerified && <TentativeBadge />}
            </p>
          </div>
        )}

        <dl className="mt-7 grid grid-cols-3 gap-3 border-t border-line pt-6">
          <Stat label="총 학점" value={formatNumber(credits.totalCredits)} unit="학점" />
          <Stat label="전공" value={formatNumber(credits.majorCredits)} unit="학점" />
          <Stat label="교양" value={formatNumber(credits.generalCredits)} unit="학점" />
        </dl>
      </section>

      <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:mt-4 lg:gap-4">
        <Link href="/graduation" className="card-link flex flex-col rounded-lg bg-panel p-6">
          <span className="flex items-center justify-between gap-2">
            <span className="text-[0.9375rem] font-semibold text-muted">졸업요건 진단</span>
            <Badge tone={summary.tone}>{summary.label}</Badge>
          </span>
          {graduationCheck.rules.length > 0 ? (
            <span className="mt-3 flex items-baseline gap-1">
              <span className="num text-[2rem] leading-none font-bold tracking-[-0.02em]">{metCount}</span>
              <span className="text-[0.9375rem] font-semibold text-ink-soft">
                / {graduationCheck.rules.length}개 기준 충족
              </span>
            </span>
          ) : (
            <span className="mt-3 text-[0.9375rem] text-muted">적용되는 졸업 규칙이 없습니다.</span>
          )}
          {hasTentative && <span className="mt-2 text-sm text-warn">임시 기준이 포함되어 있어요</span>}
          <Chevron />
        </Link>

        <Link href="/grades" className="card-link flex flex-col rounded-lg bg-panel p-6">
          <span className="text-[0.9375rem] font-semibold text-muted">학점/성적</span>
          <span className="mt-3 text-lg leading-snug font-bold">
            과목별 성적과
            <br />
            이수 여부 보기
          </span>
          <Chevron />
        </Link>
      </div>

      <Panel
        className="mt-3 lg:mt-4"
        title="이번 학기 시간표"
        actions={
          <span className="flex items-center gap-3">
            {timetable && (
              <span className="text-sm font-medium text-muted">{semesterLabel(timetable.semester)}</span>
            )}
            <Link href="/timetable" className="text-link text-sm">
              시간표 관리
            </Link>
          </span>
        }
      >
        {timetable === null ? (
          <Empty>
            재학 중인 학기가 없습니다.
            <br />
            <Link href="/timetable" className="text-link">
              시간표 화면에서 학기를 추가하세요
            </Link>
          </Empty>
        ) : timetable.entries.length === 0 ? (
          <Empty>
            이 학기에 수강 등록한 과목이 없습니다.
            <br />
            <Link href="/timetable" className="text-link">
              과목 추가하기
            </Link>
          </Empty>
        ) : (
          <>
            <TimetableGrid entries={timetable.entries} compact />
            {unscheduled.length > 0 && (
              <p className="mt-4 text-sm text-muted">
                시간 미등록 과목: {unscheduled.map((e) => e.courseName).join(", ")}
              </p>
            )}
          </>
        )}
      </Panel>
    </>
  );
}

function Chevron() {
  return (
    <svg
      viewBox="0 0 24 24"
      aria-hidden
      className="mt-auto ml-auto size-5 pt-0 text-faint"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="m9 6 6 6-6 6" />
    </svg>
  );
}
