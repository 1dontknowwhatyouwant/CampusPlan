"use client";

import { useState } from "react";
import { TimetableGrid, type GridCell } from "@/components/TimetableGrid";
import {
  Badge,
  Empty,
  ErrorNotice,
  InlineError,
  Loading,
  PageHeader,
  Panel,
  formatNumber,
  semesterLabel,
} from "@/components/ui";
import { ApiError, api, errorMessage } from "@/lib/api";
import { useApi } from "@/lib/useApi";
import {
  DAYS,
  type CourseCategory,
  type Day,
  type Semester,
  type SemesterStatus,
  type TimetableEntry,
} from "@/lib/types";

/* ---------- 학기 추가 ---------- */

function SemesterForm({ onCreated }: { onCreated: (s: Semester) => void }) {
  const [year, setYear] = useState(String(new Date().getFullYear()));
  const [term, setTerm] = useState<"1" | "2">("2");
  const [status, setStatus] = useState<SemesterStatus>("재학");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    const y = Number(year);
    if (!Number.isInteger(y)) return setError("연도를 숫자로 입력하세요");
    setSubmitting(true);
    try {
      onCreated(
        await api.createSemester({
          year: y,
          term: Number(term) as 1 | 2,
          status,
        }),
      );
    } catch (err) {
      setError(
        err instanceof ApiError && err.code === "DUPLICATE"
          ? "이미 있는 학기입니다"
          : errorMessage(err),
      );
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <form onSubmit={onSubmit} noValidate>
      <div className="flex flex-wrap items-end gap-3">
        <div>
          <label htmlFor="s-year" className="mb-2 block text-sm font-semibold text-ink-soft">
            연도
          </label>
          <input
            id="s-year"
            type="number"
            min={2000}
            max={2100}
            className="field num w-28"
            value={year}
            onChange={(e) => setYear(e.target.value)}
          />
        </div>
        <div>
          <label htmlFor="s-term" className="mb-2 block text-sm font-semibold text-ink-soft">
            학기
          </label>
          <select
            id="s-term"
            className="field w-24"
            value={term}
            onChange={(e) => setTerm(e.target.value as "1" | "2")}
          >
            <option value="1">1학기</option>
            <option value="2">2학기</option>
          </select>
        </div>
        <div>
          <label
            htmlFor="s-status"
            className="mb-2 block text-sm font-semibold text-ink-soft"
          >
            상태
          </label>
          <select
            id="s-status"
            className="field w-24"
            value={status}
            onChange={(e) => setStatus(e.target.value as SemesterStatus)}
          >
            <option value="예정">예정</option>
            <option value="재학">재학</option>
            <option value="이수">이수</option>
          </select>
        </div>
        <button type="submit" className="btn btn-primary" disabled={submitting}>
          학기 추가
        </button>
      </div>
      <InlineError message={error} />
      <p className="mt-2 text-xs text-muted">
        학기 상태는 만든 뒤 바꿀 수 없습니다. 재학 학기를 새로 만들면 대시보드의
        이번 학기가 그 학기로 바뀝니다.
      </p>
    </form>
  );
}

/* ---------- 시간 추가 ---------- */

interface SlotDraft {
  day: Day;
  period: string;
  room: string;
}

function ScheduleForm({
  entry,
  onDone,
  onCancel,
}: {
  entry: TimetableEntry;
  onDone: () => void;
  onCancel: () => void;
}) {
  const [rows, setRows] = useState<SlotDraft[]>([
    { day: "월", period: "1", room: "" },
  ]);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  function update(i: number, patch: Partial<SlotDraft>) {
    setRows((prev) => prev.map((r, j) => (j === i ? { ...r, ...patch } : r)));
  }

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    const slots = rows.map((r) => ({
      day: r.day,
      period: Number(r.period),
      room: r.room.trim(),
    }));
    if (
      slots.some(
        (s) => !Number.isInteger(s.period) || s.period < 1 || s.period > 15,
      )
    )
      return setError("교시는 1~15 사이 정수로 입력하세요");
    setSubmitting(true);
    try {
      await api.addSchedules(entry.enrollmentId, slots);
      onDone();
    } catch (err) {
      const base =
        err instanceof ApiError && err.code === "SCHEDULE_CONFLICT"
          ? "같은 요일·교시에 다른 수업이 있습니다."
          : err instanceof ApiError && err.code === "DUPLICATE"
            ? "이 과목에 같은 요일·교시가 이미 있습니다."
            : errorMessage(err);
      setError(
        rows.length > 1
          ? `${base} 하나라도 실패하면 입력한 칸 전체가 등록되지 않습니다.`
          : base,
      );
      setSubmitting(false);
    }
  }

  return (
    <form
      onSubmit={onSubmit}
      className="mt-3 rounded-md bg-surface p-3"
      noValidate
    >
      <div className="space-y-2">
        {rows.map((row, i) => (
          <div key={i} className="flex flex-wrap items-end gap-2">
            <div>
              <label
                htmlFor={`d-${entry.enrollmentId}-${i}`}
                className="mb-1 block text-xs text-muted"
              >
                요일
              </label>
              <select
                id={`d-${entry.enrollmentId}-${i}`}
                className="field min-h-9 w-16 px-2 text-sm"
                value={row.day}
                onChange={(e) => update(i, { day: e.target.value as Day })}
              >
                {DAYS.map((d) => (
                  <option key={d}>{d}</option>
                ))}
              </select>
            </div>
            <div>
              <label
                htmlFor={`p-${entry.enrollmentId}-${i}`}
                className="mb-1 block text-xs text-muted"
              >
                교시
              </label>
              <input
                id={`p-${entry.enrollmentId}-${i}`}
                type="number"
                min={1}
                max={15}
                className="field num min-h-9 w-16 px-2 text-sm"
                value={row.period}
                onChange={(e) => update(i, { period: e.target.value })}
              />
            </div>
            <div className="min-w-0 flex-1">
              <label
                htmlFor={`r-${entry.enrollmentId}-${i}`}
                className="mb-1 block text-xs text-muted"
              >
                강의실 (선택)
              </label>
              <input
                id={`r-${entry.enrollmentId}-${i}`}
                maxLength={50}
                className="field min-h-9 text-sm"
                value={row.room}
                onChange={(e) => update(i, { room: e.target.value })}
              />
            </div>
            {rows.length > 1 && (
              <button
                type="button"
                className="btn btn-secondary btn-sm min-h-9"
                aria-label={`${i + 1}번째 칸 빼기`}
                onClick={() =>
                  setRows((prev) => prev.filter((_, j) => j !== i))
                }
              >
                빼기
              </button>
            )}
          </div>
        ))}
      </div>
      <InlineError message={error} />
      <div className="mt-3 flex flex-wrap gap-2">
        <button
          type="button"
          className="btn btn-secondary btn-sm"
          disabled={rows.length >= 30}
          onClick={() =>
            setRows((prev) => {
              const last = prev[prev.length - 1];
              return [
                ...prev,
                {
                  ...last,
                  period: String(Math.min(15, Number(last.period) + 1 || 1)),
                },
              ];
            })
          }
        >
          칸 더하기
        </button>
        <span className="flex-1" />
        <button
          type="button"
          className="btn btn-secondary btn-sm"
          onClick={onCancel}
        >
          닫기
        </button>
        <button
          type="submit"
          className="btn btn-primary btn-sm"
          disabled={submitting}
        >
          시간 등록
        </button>
      </div>
    </form>
  );
}

/* ---------- 과목 검색·수강 등록 ---------- */

const PAGE_SIZE = 10;

function CourseSearch({
  semesterId,
  onEnrolled,
}: {
  semesterId: number;
  onEnrolled: () => void;
}) {
  const [input, setInput] = useState("");
  const [category, setCategory] = useState<CourseCategory | "">("");
  const [query, setQuery] = useState({
    q: "",
    category: "" as CourseCategory | "",
    page: 0,
  });
  const result = useApi(
    () =>
      api.courses({
        q: query.q,
        category: query.category,
        page: query.page,
        size: PAGE_SIZE,
      }),
    JSON.stringify(query),
  );
  const [message, setMessage] = useState<{
    tone: "ok" | "danger";
    text: string;
  } | null>(null);
  const [busyId, setBusyId] = useState<number | null>(null);

  async function enroll(courseId: number, name: string) {
    setBusyId(courseId);
    setMessage(null);
    try {
      await api.enroll(semesterId, courseId);
      setMessage({
        tone: "ok",
        text: `${name}을(를) 수강 등록했습니다. 요일·교시는 수강 과목 목록에서 입력하세요.`,
      });
      onEnrolled();
    } catch (err) {
      setMessage({
        tone: "danger",
        text:
          err instanceof ApiError && err.code === "DUPLICATE"
            ? `${name}은(는) 이 학기에 이미 등록한 과목입니다.`
            : errorMessage(err),
      });
    } finally {
      setBusyId(null);
    }
  }

  const total = result.data?.totalCount ?? 0;
  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));

  return (
    <div>
      <form
        className="flex flex-wrap gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          setQuery({ q: input.trim(), category, page: 0 });
        }}
      >
        <label htmlFor="c-q" className="sr-only">
          과목명 또는 과목코드
        </label>
        <input
          id="c-q"
          className="field min-w-0 flex-1"
          placeholder="과목명 또는 과목코드"
          value={input}
          onChange={(e) => setInput(e.target.value)}
        />
        <label htmlFor="c-cat" className="sr-only">
          구분
        </label>
        <select
          id="c-cat"
          className="field w-32"
          value={category}
          onChange={(e) => setCategory(e.target.value as CourseCategory | "")}
        >
          <option value="">전체 구분</option>
          <option value="전공">전공</option>
          <option value="교양필수">교양필수</option>
          <option value="교양선택">교양선택</option>
        </select>
        <button type="submit" className="btn btn-secondary">
          검색
        </button>
      </form>

      {message && (
        <p
          role="status"
          className={`mt-3 rounded-md px-3 py-2 text-sm ${
            message.tone === "ok"
              ? "bg-ok-soft text-ok"
              : "bg-danger-soft text-danger"
          }`}
        >
          {message.text}
        </p>
      )}

      <div className="mt-3">
        {result.loading && !result.data ? (
          <Loading />
        ) : result.error ? (
          <ErrorNotice error={result.error} onRetry={result.reload} />
        ) : result.data && result.data.items.length === 0 ? (
          <Empty>검색 결과가 없습니다.</Empty>
        ) : result.data ? (
          <>
            <ul className="divide-y divide-line">
              {result.data.items.map((c) => (
                <li key={c.courseId} className="flex items-center gap-3 py-2">
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium">{c.name}</p>
                    <p className="text-xs text-muted">
                      <span className="num">{c.code}</span> · {c.category} ·{" "}
                      <span className="num">{formatNumber(c.credits)}</span>학점
                    </p>
                  </div>
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    disabled={busyId !== null}
                    onClick={() => enroll(c.courseId, c.name)}
                    aria-label={`${c.name} 수강 등록`}
                  >
                    등록
                  </button>
                </li>
              ))}
            </ul>
            <div className="mt-3 flex items-center justify-between text-sm text-muted">
              <span>
                <span className="num">{total}</span>건 중{" "}
                <span className="num">{query.page + 1}</span>/
                <span className="num">{pages}</span>쪽
              </span>
              <div className="flex gap-2">
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  disabled={query.page === 0 || result.loading}
                  onClick={() => setQuery((q) => ({ ...q, page: q.page - 1 }))}
                >
                  이전
                </button>
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  disabled={query.page + 1 >= pages || result.loading}
                  onClick={() => setQuery((q) => ({ ...q, page: q.page + 1 }))}
                >
                  다음
                </button>
              </div>
            </div>
          </>
        ) : null}
      </div>
      <p className="mt-3 text-xs text-muted">
        과목 목록에는 요일·교시·담당교수가 없어 시간은 등록 후 직접 입력합니다.
      </p>
    </div>
  );
}

/* ---------- 화면 ---------- */

export default function TimetablePage() {
  const semesters = useApi(api.semesters, "semesters");
  const [picked, setPicked] = useState<number | null>(null);
  const [showSemesterForm, setShowSemesterForm] = useState(false);

  // 처음에는 재학 학기 중 가장 최근 학기(목록이 최신순), 없으면 가장 최근 학기
  const list = semesters.data ?? [];
  const defaultId =
    (list.find((s) => s.status === "재학") ?? list[0])?.semesterId ?? null;
  const semesterId = picked ?? defaultId;
  const semester = list.find((s) => s.semesterId === semesterId) ?? null;

  const timetable = useApi(
    () => api.timetable(semesterId ?? undefined),
    `tt-${semesterId}`,
    semesterId !== null,
  );

  const [selected, setSelected] = useState<GridCell | null>(null);
  const [gridError, setGridError] = useState<string | null>(null);
  const [openForm, setOpenForm] = useState<number | null>(null);
  const [entryError, setEntryError] = useState<{
    id: number;
    text: string;
  } | null>(null);
  const [busy, setBusy] = useState(false);

  async function deleteSlot() {
    if (!selected) return;
    setBusy(true);
    setGridError(null);
    try {
      await api.deleteSchedule(selected.slot.scheduleId);
      setSelected(null);
    } catch (err) {
      setGridError(errorMessage(err));
    } finally {
      setBusy(false);
      void timetable.reload();
    }
  }

  async function cancelEnrollment(entry: TimetableEntry) {
    if (
      !window.confirm(
        `${entry.courseName} 수강을 취소할까요? 등록한 시간표 칸과 입력한 성적도 함께 지워지며 되돌릴 수 없습니다.`,
      )
    )
      return;
    setBusy(true);
    setEntryError(null);
    try {
      await api.cancelEnrollment(entry.enrollmentId);
      if (selected?.entry.enrollmentId === entry.enrollmentId)
        setSelected(null);
    } catch (err) {
      setEntryError({ id: entry.enrollmentId, text: errorMessage(err) });
    } finally {
      setBusy(false);
      void timetable.reload();
    }
  }

  function selectSemester(id: number) {
    setPicked(id);
    setSelected(null);
    setOpenForm(null);
    setGridError(null);
    setEntryError(null);
  }

  if (semesters.loading && !semesters.data) return <Loading />;
  if (semesters.error && !semesters.data)
    return <ErrorNotice error={semesters.error} onRetry={semesters.reload} />;

  const semesterForm = (
    <SemesterForm
      onCreated={(s) => {
        setShowSemesterForm(false);
        void semesters.reload();
        selectSemester(s.semesterId);
      }}
    />
  );

  return (
    <>
      <PageHeader
        title="시간표"
        description="학기를 고르고 과목을 수강 등록한 뒤 요일·교시를 입력합니다."
        actions={
          list.length > 0 && (
            <>
              <label htmlFor="sem" className="sr-only">
                학기 선택
              </label>
              <select
                id="sem"
                className="field w-48"
                value={semesterId ?? ""}
                onChange={(e) => selectSemester(Number(e.target.value))}
              >
                {list.map((s) => (
                  <option key={s.semesterId} value={s.semesterId}>
                    {semesterLabel(s)} ({s.status})
                  </option>
                ))}
              </select>
              <button
                type="button"
                className="btn btn-secondary"
                aria-expanded={showSemesterForm}
                onClick={() => setShowSemesterForm((v) => !v)}
              >
                학기 추가
              </button>
            </>
          )
        }
      />

      {list.length === 0 ? (
        <Panel title="학기를 먼저 추가하세요">
          <p className="mb-4 text-sm text-muted">
            등록된 학기가 없습니다. 학기를 만든 뒤 과목을 수강 등록할 수
            있습니다.
          </p>
          {semesterForm}
        </Panel>
      ) : (
        <>
          {showSemesterForm && (
            <Panel title="학기 추가" className="mb-4">
              {semesterForm}
            </Panel>
          )}

          <div className="grid gap-3 lg:gap-4 xl:grid-cols-[1fr_22rem] [&>*]:min-w-0">
            <Panel
              title={
                semester
                  ? `${semesterLabel(semester)} 주간 시간표`
                  : "주간 시간표"
              }
              actions={
                semester && (
                  <Badge tone={semester.status === "재학" ? "ok" : "neutral"}>
                    {semester.status}
                  </Badge>
                )
              }
            >
              {timetable.loading && !timetable.data ? (
                <Loading />
              ) : timetable.error ? (
                <ErrorNotice
                  error={timetable.error}
                  onRetry={timetable.reload}
                />
              ) : timetable.data ? (
                <>
                  <TimetableGrid
                    entries={timetable.data.entries}
                    onSlotClick={(cell) =>
                      setSelected((cur) =>
                        cur?.slot.scheduleId === cell.slot.scheduleId
                          ? null
                          : cell,
                      )
                    }
                    selectedScheduleId={selected?.slot.scheduleId ?? null}
                  />
                  <div className="mt-3 min-h-10">
                    {selected ? (
                      <div className="flex flex-wrap items-center gap-3 text-sm">
                        <span>
                          <strong className="font-medium">
                            {selected.entry.courseName}
                          </strong>{" "}
                          · {selected.slot.day}요일 {selected.slot.period}교시
                          {selected.slot.room ? ` · ${selected.slot.room}` : ""}
                        </span>
                        <button
                          type="button"
                          className="btn btn-danger btn-sm"
                          disabled={busy}
                          onClick={deleteSlot}
                        >
                          이 칸 삭제
                        </button>
                        <button
                          type="button"
                          className="btn btn-secondary btn-sm"
                          onClick={() => setSelected(null)}
                        >
                          선택 해제
                        </button>
                      </div>
                    ) : (
                      <p className="text-xs text-muted">
                        칸을 누르면 그 칸을 삭제할 수 있습니다. 교시는 번호로만
                        표시합니다.
                      </p>
                    )}
                    <InlineError message={gridError} />
                  </div>
                </>
              ) : null}
            </Panel>

            <Panel title="수강 과목">
              {timetable.data && timetable.data.entries.length === 0 ? (
                <Empty>
                  이 학기에 수강 등록한 과목이 없습니다. 아래에서 과목을 검색해
                  등록하세요.
                </Empty>
              ) : (
                <ul className="divide-y divide-line">
                  {timetable.data?.entries.map((entry) => (
                    <li
                      key={entry.enrollmentId}
                      className="py-3 first:pt-0 last:pb-0"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <p className="font-medium">{entry.courseName}</p>
                          <p className="text-xs text-muted">
                            <span className="num">
                              {formatNumber(entry.credits)}
                            </span>
                            학점 ·{" "}
                            {entry.slots.length === 0
                              ? "시간 미등록"
                              : entry.slots
                                  .map(
                                    (s) =>
                                      `${s.day}${s.period}${s.room ? `(${s.room})` : ""}`,
                                  )
                                  .join(", ")}
                          </p>
                        </div>
                        <div className="flex shrink-0 gap-1">
                          <button
                            type="button"
                            className="btn btn-secondary btn-sm"
                            aria-expanded={openForm === entry.enrollmentId}
                            onClick={() =>
                              setOpenForm((cur) =>
                                cur === entry.enrollmentId
                                  ? null
                                  : entry.enrollmentId,
                              )
                            }
                          >
                            시간 추가
                          </button>
                          <button
                            type="button"
                            className="btn btn-danger btn-sm"
                            disabled={busy}
                            onClick={() => cancelEnrollment(entry)}
                          >
                            수강 취소
                          </button>
                        </div>
                      </div>
                      {entryError?.id === entry.enrollmentId && (
                        <InlineError message={entryError.text} />
                      )}
                      {openForm === entry.enrollmentId && (
                        <ScheduleForm
                          entry={entry}
                          onCancel={() => setOpenForm(null)}
                          onDone={() => {
                            setOpenForm(null);
                            void timetable.reload();
                          }}
                        />
                      )}
                    </li>
                  ))}
                </ul>
              )}
            </Panel>
          </div>

          {semesterId !== null && (
            <Panel title="과목 추가" className="mt-4">
              <CourseSearch
                semesterId={semesterId}
                onEnrolled={() => void timetable.reload()}
              />
            </Panel>
          )}
        </>
      )}
    </>
  );
}
