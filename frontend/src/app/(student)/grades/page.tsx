"use client";

import Link from "next/link";
import { useState } from "react";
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
import { api, errorMessage } from "@/lib/api";
import { useApi } from "@/lib/useApi";
import { GRADES, type Enrollment, type Grade } from "@/lib/types";

function GradeSelect({
  enrollment,
  onSaved,
}: {
  enrollment: Enrollment;
  onSaved: (updated: Enrollment) => void;
}) {
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function onChange(value: string) {
    const grade = (value === "" ? null : value) as Grade | null;
    setSaving(true);
    setError(null);
    try {
      onSaved(await api.updateGrade(enrollment.enrollmentId, grade));
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setSaving(false);
    }
  }

  return (
    <div>
      <select
        aria-label={`${enrollment.courseName} 성적`}
        className="field min-h-9 w-24 px-2 text-sm"
        value={enrollment.grade ?? ""}
        disabled={saving}
        onChange={(e) => onChange(e.target.value)}
      >
        <option value="">없음</option>
        {GRADES.map((g) => (
          <option key={g} value={g}>
            {g}
          </option>
        ))}
      </select>
      {error && (
        <p role="alert" className="mt-1 text-xs text-danger">
          {error}
        </p>
      )}
    </div>
  );
}

export default function GradesPage() {
  const credits = useApi(api.credits, "credits");
  const semesters = useApi(api.semesters, "semesters");
  const [semesterId, setSemesterId] = useState<number | "">("");
  const enrollments = useApi(
    () => api.enrollments(semesterId === "" ? undefined : semesterId),
    `enr-${semesterId}`,
  );
  // 성적을 바꾼 행은 서버 응답으로 바로 바꿔 보여 줍니다(이수 여부는 DB 트리거가 정한 값).
  const [overrides, setOverrides] = useState<Record<number, Enrollment>>({});

  function onSaved(updated: Enrollment) {
    setOverrides((prev) => ({ ...prev, [updated.enrollmentId]: updated }));
    void credits.reload();
  }

  const rows = (enrollments.data ?? []).map(
    (e) => overrides[e.enrollmentId] ?? e,
  );
  const groups: { key: number; label: string; items: Enrollment[] }[] = [];
  for (const row of rows) {
    const last = groups[groups.length - 1];
    if (last && last.key === row.semesterId) last.items.push(row);
    else
      groups.push({
        key: row.semesterId,
        label: semesterLabel(row),
        items: [row],
      });
  }

  return (
    <>
      <PageHeader title="학점/성적" />

      <Panel title="이수 학점">
        {credits.error && !credits.data ? (
          <ErrorNotice error={credits.error} onRetry={credits.reload} />
        ) : (
          <dl className="grid grid-cols-3 gap-4">
            <Stat
              label="총 학점"
              value={
                credits.data ? formatNumber(credits.data.totalCredits) : "–"
              }
              unit="학점"
            />
            <Stat
              label="전공"
              value={
                credits.data ? formatNumber(credits.data.majorCredits) : "–"
              }
              unit="학점"
            />
            <Stat
              label="교양"
              value={
                credits.data ? formatNumber(credits.data.generalCredits) : "–"
              }
              unit="학점"
            />
          </dl>
        )}
      </Panel>

      <Panel
        className="mt-4"
        title="수강 이력"
        actions={
          <div className="flex items-center gap-2">
            <label htmlFor="sem-filter" className="text-sm text-muted">
              학기
            </label>
            <select
              id="sem-filter"
              className="field min-h-9 w-40 text-sm"
              value={semesterId}
              onChange={(e) => {
                setOverrides({});
                setSemesterId(
                  e.target.value === "" ? "" : Number(e.target.value),
                );
              }}
            >
              <option value="">전체 학기</option>
              {semesters.data?.map((s) => (
                <option key={s.semesterId} value={s.semesterId}>
                  {semesterLabel(s)} ({s.status})
                </option>
              ))}
            </select>
          </div>
        }
      >
        {enrollments.loading && !enrollments.data ? (
          <Loading />
        ) : enrollments.error ? (
          <ErrorNotice error={enrollments.error} onRetry={enrollments.reload} />
        ) : rows.length === 0 ? (
          <Empty>
            수강 이력이 없습니다.{" "}
            <Link href="/timetable" className="text-link">
              시간표 화면에서 과목을 등록하세요
            </Link>
          </Empty>
        ) : (
          <div className="space-y-6">
            {groups.map((group) => (
              <div key={group.key}>
                <h3 className="mb-2 text-sm font-semibold">{group.label}</h3>
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[40rem] table-fixed text-sm">
                    <colgroup>
                      <col className="w-32" />
                      <col />
                      <col className="w-16" />
                      <col className="w-24" />
                      <col className="w-32" />
                      <col className="w-20" />
                    </colgroup>
                    <thead>
                      <tr className="border-b border-line text-left text-xs text-muted">
                        <th className="py-2 pr-3 font-medium">과목코드</th>
                        <th className="py-2 pr-3 font-medium">과목명</th>
                        <th className="py-2 pr-3 text-right font-medium">
                          학점
                        </th>
                        <th className="py-2 pr-3 font-medium">구분</th>
                        <th className="py-2 pr-3 font-medium">성적</th>
                        <th className="py-2 font-medium">이수</th>
                      </tr>
                    </thead>
                    <tbody>
                      {group.items.map((e) => (
                        <tr
                          key={e.enrollmentId}
                          className="border-b border-line align-top last:border-0"
                        >
                          <td className="num py-2.5 pr-3 text-muted">
                            {e.courseCode}
                          </td>
                          <td className="truncate py-2.5 pr-3">
                            {e.courseName}
                          </td>
                          <td className="num py-2.5 pr-3 text-right">
                            {formatNumber(e.credits)}
                          </td>
                          <td className="py-2.5 pr-3 text-muted">
                            {e.category}
                          </td>
                          <td className="py-1.5 pr-3">
                            <GradeSelect enrollment={e} onSaved={onSaved} />
                          </td>
                          <td className="py-2.5">
                            {e.completed ? (
                              <Badge tone="ok">이수</Badge>
                            ) : (
                              <Badge>미이수</Badge>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            ))}
          </div>
        )}
        <p className="mt-4 text-xs text-muted">
          수강 등록과 취소는 시간표 화면에서 합니다.
        </p>
      </Panel>
    </>
  );
}
