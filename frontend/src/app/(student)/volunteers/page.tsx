"use client";

import { useState } from "react";
import {
  Badge,
  Empty,
  ErrorNotice,
  InlineError,
  Loading,
  PageHeader,
  Panel,
  Stat,
  formatNumber,
  statusTone,
} from "@/components/ui";
import { api, errorMessage } from "@/lib/api";
import { useApi } from "@/lib/useApi";
import type { VolunteerStatus } from "@/lib/types";

const FILTERS: { value: VolunteerStatus | ""; label: string }[] = [
  { value: "", label: "전체" },
  { value: "대기", label: "대기" },
  { value: "승인", label: "승인" },
  { value: "반려", label: "반려" },
];

function today() {
  const d = new Date();
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

function VolunteerForm({ onCreated }: { onCreated: () => void }) {
  const [activityName, setActivityName] = useState("");
  const [activityDate, setActivityDate] = useState(today());
  const [hours, setHours] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setDone(null);
    const h = Number(hours);
    if (!activityName.trim()) return setError("활동명을 입력하세요");
    if (!activityDate) return setError("활동일을 입력하세요");
    if (!hours || !Number.isFinite(h) || h <= 0) return setError("시간은 0보다 커야 합니다");
    setSubmitting(true);
    try {
      const created = await api.addVolunteer({
        activityName: activityName.trim(),
        activityDate,
        hours: h,
      });
      setDone(`"${created.activityName}" 내역을 등록했습니다. 관리자가 승인하면 누적 시간에 반영됩니다.`);
      setActivityName("");
      setHours("");
      onCreated();
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <form onSubmit={onSubmit} noValidate>
      <div className="grid gap-3 sm:grid-cols-[1fr_10rem_7rem_auto] sm:items-end">
        <div>
          <label htmlFor="v-name" className="mb-1.5 block text-sm font-medium">
            활동명
          </label>
          <input
            id="v-name"
            className="field"
            maxLength={100}
            value={activityName}
            onChange={(e) => setActivityName(e.target.value)}
          />
        </div>
        <div>
          <label htmlFor="v-date" className="mb-1.5 block text-sm font-medium">
            활동일
          </label>
          <input
            id="v-date"
            type="date"
            className="field"
            value={activityDate}
            onChange={(e) => setActivityDate(e.target.value)}
          />
        </div>
        <div>
          <label htmlFor="v-hours" className="mb-1.5 block text-sm font-medium">
            시간
          </label>
          <input
            id="v-hours"
            type="number"
            inputMode="decimal"
            min="0.1"
            max="9999.9"
            step="0.1"
            className="field num"
            value={hours}
            onChange={(e) => setHours(e.target.value)}
          />
        </div>
        <button type="submit" className="btn btn-primary" disabled={submitting}>
          {submitting ? "등록 중…" : "내역 등록"}
        </button>
      </div>
      <InlineError message={error} />
      {done && (
        <p role="status" className="mt-2 text-sm text-ok">
          {done}
        </p>
      )}
      <p className="mt-3 text-xs text-muted">
        등록한 내역은 대기 상태로 저장되며, 등록 후에는 수정·삭제할 수 없습니다.
      </p>
    </form>
  );
}

export default function VolunteersPage() {
  const [status, setStatus] = useState<VolunteerStatus | "">("");
  const { data, error, loading, reload } = useApi(() => api.volunteers(status), `vol-${status}`);

  return (
    <>
      <PageHeader title="봉사시간" description="승인된 시간만 누적 시간과 졸업요건 진단에 반영됩니다." />

      <div className="grid gap-4 lg:grid-cols-[16rem_1fr]">
        <Panel>
          <dl>
            <Stat
              label="승인된 누적 시간"
              value={data ? formatNumber(data.approvedHours) : "–"}
              unit="시간"
            />
          </dl>
        </Panel>
        <Panel title="내역 등록">
          <VolunteerForm onCreated={reload} />
        </Panel>
      </div>

      <Panel
        className="mt-4"
        title="봉사 내역"
        actions={
          <div role="group" aria-label="상태 필터" className="flex rounded-md border border-line p-0.5">
            {FILTERS.map((f) => (
              <button
                key={f.label}
                type="button"
                aria-pressed={status === f.value}
                onClick={() => setStatus(f.value)}
                className={`min-h-8 rounded-sm px-3 text-sm transition-colors ${
                  status === f.value ? "bg-accent text-accent-ink" : "text-muted hover:text-ink"
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>
        }
      >
        {loading && !data ? (
          <Loading />
        ) : error ? (
          <ErrorNotice error={error} onRetry={reload} />
        ) : data && data.records.length === 0 ? (
          <Empty>{status ? `${status} 상태의 내역이 없습니다.` : "등록한 봉사 내역이 없습니다."}</Empty>
        ) : data ? (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[32rem] text-sm">
              <thead>
                <tr className="border-b border-line text-left text-xs text-muted">
                  <th className="py-2 pr-3 font-medium">활동명</th>
                  <th className="py-2 pr-3 font-medium">활동일</th>
                  <th className="py-2 pr-3 text-right font-medium">시간</th>
                  <th className="py-2 pr-3 font-medium">상태</th>
                  <th className="py-2 font-medium">승인일</th>
                </tr>
              </thead>
              <tbody>
                {data.records.map((r) => (
                  <tr key={r.recordId} className="border-b border-line last:border-0">
                    <td className="py-2.5 pr-3">{r.activityName}</td>
                    <td className="num py-2.5 pr-3">{r.activityDate}</td>
                    <td className="num py-2.5 pr-3 text-right">{formatNumber(r.hours)}</td>
                    <td className="py-2.5 pr-3">
                      <Badge tone={statusTone(r.status)}>{r.status}</Badge>
                    </td>
                    <td className="num py-2.5 text-muted">{r.approvedAt ? r.approvedAt.slice(0, 10) : "–"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : null}
      </Panel>
    </>
  );
}
