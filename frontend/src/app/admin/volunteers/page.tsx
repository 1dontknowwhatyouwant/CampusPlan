"use client";

import { useState } from "react";
import {
  Badge,
  Empty,
  ErrorNotice,
  Loading,
  PageHeader,
  Panel,
  formatNumber,
  statusTone,
} from "@/components/ui";
import { ApiError, api, errorMessage } from "@/lib/api";
import { useApi } from "@/lib/useApi";
import type { AdminVolunteerRecord, VolunteerStatus } from "@/lib/types";

const FILTERS: { value: VolunteerStatus | ""; label: string }[] = [
  { value: "대기", label: "대기" },
  { value: "승인", label: "승인" },
  { value: "반려", label: "반려" },
  { value: "", label: "전체" },
];

interface Group {
  studentId: number;
  studentName: string;
  records: AdminVolunteerRecord[];
}

function groupByStudent(records: AdminVolunteerRecord[]): Group[] {
  const map = new Map<number, Group>();
  for (const r of records) {
    const g = map.get(r.studentId) ?? { studentId: r.studentId, studentName: r.studentName, records: [] };
    g.records.push(r);
    map.set(r.studentId, g);
  }
  return [...map.values()];
}

export default function AdminVolunteersPage() {
  const [status, setStatus] = useState<VolunteerStatus | "">("대기");
  const { data, error, loading, reload } = useApi(() => api.adminVolunteers(status), `admin-${status}`);
  const [busy, setBusy] = useState<string | null>(null);
  const [message, setMessage] = useState<{ tone: "ok" | "danger"; text: string } | null>(null);

  async function approveOne(record: AdminVolunteerRecord) {
    setBusy(`r-${record.recordId}`);
    setMessage(null);
    try {
      await api.approveVolunteer(record.recordId);
      setMessage({ tone: "ok", text: `${record.studentName} · "${record.activityName}"을(를) 승인했습니다.` });
    } catch (err) {
      const text =
        err instanceof ApiError && err.code === "INVALID_STATE"
          ? "이미 처리된 내역입니다. 목록을 다시 불러왔습니다."
          : errorMessage(err);
      setMessage({ tone: "danger", text });
    } finally {
      setBusy(null);
      void reload();
    }
  }

  async function cancelApproval(record: AdminVolunteerRecord) {
    if (
      !window.confirm(
        `${record.studentName} · "${record.activityName}"의 승인을 취소할까요? 대기 상태로 돌아가고 승인 봉사시간에서 빠집니다.`,
      )
    )
      return;
    setBusy(`c-${record.recordId}`);
    setMessage(null);
    try {
      await api.cancelApproval(record.recordId);
      setMessage({ tone: "ok", text: `${record.studentName} · "${record.activityName}"의 승인을 취소했습니다.` });
    } catch (err) {
      const text =
        err instanceof ApiError && err.code === "INVALID_STATE"
          ? "승인 상태가 아닌 내역입니다. 목록을 다시 불러왔습니다."
          : errorMessage(err);
      setMessage({ tone: "danger", text });
    } finally {
      setBusy(null);
      void reload();
    }
  }

  async function reject(record: AdminVolunteerRecord) {
    if (
      !window.confirm(
        `${record.studentName} · "${record.activityName}"을(를) 반려할까요? 반려한 내역은 되돌릴 수 없고 승인 봉사시간에 들어가지 않습니다.`,
      )
    )
      return;
    setBusy(`j-${record.recordId}`);
    setMessage(null);
    try {
      await api.rejectVolunteer(record.recordId);
      setMessage({ tone: "ok", text: `${record.studentName} · "${record.activityName}"을(를) 반려했습니다.` });
    } catch (err) {
      const text =
        err instanceof ApiError && err.code === "INVALID_STATE"
          ? "이미 처리된 내역입니다. 목록을 다시 불러왔습니다."
          : errorMessage(err);
      setMessage({ tone: "danger", text });
    } finally {
      setBusy(null);
      void reload();
    }
  }

  async function approveAll(group: Group) {
    const pending = group.records.filter((r) => r.status === "대기");
    if (
      !window.confirm(
        `${group.studentName} 학생의 대기 중인 봉사 내역 ${pending.length}건을 모두 승인할까요? 승인한 내역은 건별로 승인 취소할 수 있습니다.`,
      )
    )
      return;
    setBusy(`s-${group.studentId}`);
    setMessage(null);
    try {
      const result = await api.approveAll(group.studentId);
      setMessage({
        tone: "ok",
        text: `${group.studentName}: ${result.approvedCount}건을 승인했습니다. 누적 승인 시간은 ${formatNumber(result.totalApprovedHours)}시간입니다.`,
      });
    } catch (err) {
      setMessage({ tone: "danger", text: errorMessage(err) });
    } finally {
      setBusy(null);
      void reload();
    }
  }

  const groups = data ? groupByStudent(data) : [];

  return (
    <>
      <PageHeader
        title="봉사 승인"
        description="학생이 등록한 봉사 내역을 승인·반려하거나 승인을 취소합니다. 반려는 되돌릴 수 없고, 승인자와 반려 사유는 기록하지 않습니다."
        actions={
          <div role="group" aria-label="상태 필터" className="segmented">
            {FILTERS.map((f) => (
              <button
                key={f.label}
                type="button"
                aria-pressed={status === f.value}
                onClick={() => {
                  setMessage(null);
                  setStatus(f.value);
                }}
              >
                {f.label}
              </button>
            ))}
          </div>
        }
      />

      {message && (
        <p
          role="status"
          className={`mb-4 rounded-md px-4 py-3 text-sm ${
            message.tone === "ok" ? "bg-ok-soft text-ok" : "bg-danger-soft text-danger"
          }`}
        >
          {message.text}
        </p>
      )}

      {loading && !data ? (
        <Loading />
      ) : error ? (
        <ErrorNotice error={error} onRetry={reload} />
      ) : groups.length === 0 ? (
        <Panel>
          <Empty>{status ? `${status} 상태의 내역이 없습니다.` : "봉사 내역이 없습니다."}</Empty>
        </Panel>
      ) : (
        <div className="space-y-4">
          {groups.map((group) => {
            const pendingCount = group.records.filter((r) => r.status === "대기").length;
            return (
              <Panel
                key={group.studentId}
                title={
                  <>
                    {group.studentName}{" "}
                    <span className="text-sm font-normal text-muted">· {group.records.length}건</span>
                  </>
                }
                actions={
                  pendingCount > 0 && (
                    <button
                      type="button"
                      className="btn btn-secondary btn-sm"
                      disabled={busy !== null}
                      onClick={() => approveAll(group)}
                    >
                      대기 {pendingCount}건 모두 승인
                    </button>
                  )
                }
              >
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[34rem] text-sm">
                    <thead>
                      <tr className="border-b border-line text-left text-xs text-muted">
                        <th className="py-2 pr-3 font-medium">활동명</th>
                        <th className="py-2 pr-3 font-medium">활동일</th>
                        <th className="py-2 pr-3 text-right font-medium">시간</th>
                        <th className="py-2 pr-3 font-medium">상태</th>
                        <th className="py-2 text-right font-medium">
                          <span className="sr-only">처리</span>
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      {group.records.map((r) => (
                        <tr key={r.recordId} className="border-b border-line last:border-0">
                          <td className="py-2.5 pr-3">{r.activityName}</td>
                          <td className="num py-2.5 pr-3">{r.activityDate}</td>
                          <td className="num py-2.5 pr-3 text-right">{formatNumber(r.hours)}</td>
                          <td className="py-2.5 pr-3">
                            <Badge tone={statusTone(r.status)}>{r.status}</Badge>
                          </td>
                          <td className="py-1.5 text-right">
                            {r.status === "대기" ? (
                              <span className="inline-flex items-center gap-2">
                                <button
                                  type="button"
                                  className="btn btn-secondary btn-sm"
                                  disabled={busy !== null}
                                  onClick={() => reject(r)}
                                >
                                  반려
                                </button>
                                <button
                                  type="button"
                                  className="btn btn-primary btn-sm"
                                  disabled={busy !== null}
                                  onClick={() => approveOne(r)}
                                >
                                  승인
                                </button>
                              </span>
                            ) : r.status === "승인" ? (
                              <span className="inline-flex items-center gap-2">
                                <span className="num text-xs text-muted">
                                  {r.approvedAt ? r.approvedAt.slice(0, 10) : ""}
                                </span>
                                <button
                                  type="button"
                                  className="btn btn-danger btn-sm"
                                  disabled={busy !== null}
                                  onClick={() => cancelApproval(r)}
                                >
                                  승인 취소
                                </button>
                              </span>
                            ) : null}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </Panel>
            );
          })}
        </div>
      )}
    </>
  );
}
