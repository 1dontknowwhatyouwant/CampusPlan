"use client";

import Link from "next/link";
import { TimetableGrid } from "@/components/TimetableGrid";
import {
  Badge,
  Empty,
  ErrorNotice,
  Loading,
  PageHeader,
  Panel,
  Stat,
  formatNumber,
  semesterLabel,
} from "@/components/ui";
import { api } from "@/lib/api";
import { useApi } from "@/lib/useApi";
import type { GraduationCheck } from "@/lib/types";

function graduationSummary(check: GraduationCheck) {
  if (check.allMet === null) return { tone: "neutral" as const, label: "판정할 규칙 없음" };
  if (check.allMet) return { tone: "ok" as const, label: "모든 기준 충족" };
  return { tone: "warn" as const, label: "미충족 기준 있음" };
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

  return (
    <>
      <PageHeader
        title={`${student.name}님의 현황`}
        description={`${student.college} · ${student.departmentName} · ${student.admissionYear}년 입학`}
      />

      <div className="grid gap-4 lg:grid-cols-3">
        <Panel
          title="이수 학점"
          className="lg:col-span-2"
          actions={
            <Link href="/grades" className="text-link text-sm">
              학점/성적 보기
            </Link>
          }
        >
          <dl className="grid grid-cols-3 gap-4">
            <Stat label="총 학점" value={formatNumber(credits.totalCredits)} unit="학점" />
            <Stat label="전공" value={formatNumber(credits.majorCredits)} unit="학점" />
            <Stat label="교양" value={formatNumber(credits.generalCredits)} unit="학점" />
          </dl>
        </Panel>

        <Link
          href="/graduation"
          className="card-link block rounded-lg border border-line bg-panel p-5"
        >
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-base font-semibold">졸업요건 진단</h2>
            <Badge tone={summary.tone}>{summary.label}</Badge>
          </div>
          {graduationCheck.rules.length > 0 ? (
            <p className="mt-4 flex items-baseline gap-1">
              <span className="num text-2xl font-medium">{metCount}</span>
              <span className="text-sm text-muted">
                / {graduationCheck.rules.length}개 기준 충족
              </span>
            </p>
          ) : (
            <p className="mt-4 text-sm text-muted">적용되는 졸업 규칙이 없습니다.</p>
          )}
          {hasTentative && (
            <p className="mt-2 text-xs text-warn">임시 기준이 포함되어 있습니다.</p>
          )}
          <span className="text-link mt-3 inline-block text-sm">자세히 보기</span>
        </Link>
      </div>

      <Panel
        className="mt-4"
        title={timetable ? `이번 학기 시간표 · ${semesterLabel(timetable.semester)}` : "이번 학기 시간표"}
        actions={
          <Link href="/timetable" className="text-link text-sm">
            시간표 관리
          </Link>
        }
      >
        {timetable === null ? (
          <Empty>
            재학 중인 학기가 없습니다.{" "}
            <Link href="/timetable" className="text-link">
              시간표 화면에서 학기를 추가하세요
            </Link>
          </Empty>
        ) : timetable.entries.length === 0 ? (
          <Empty>
            이 학기에 수강 등록한 과목이 없습니다.{" "}
            <Link href="/timetable" className="text-link">
              과목 추가하기
            </Link>
          </Empty>
        ) : (
          <>
            <TimetableGrid entries={timetable.entries} compact />
            {timetable.entries.some((e) => e.slots.length === 0) && (
              <p className="mt-3 text-xs text-muted">
                시간 미등록 과목:{" "}
                {timetable.entries
                  .filter((e) => e.slots.length === 0)
                  .map((e) => e.courseName)
                  .join(", ")}
              </p>
            )}
          </>
        )}
      </Panel>
    </>
  );
}
