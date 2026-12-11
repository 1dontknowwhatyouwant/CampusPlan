// 화면 공통 부품. 테두리 없는 흰 카드 한 모양, 채움 버튼, 둥근 배지만 씁니다(docs/DESIGN.md).
import { errorMessage } from "@/lib/api";

export function PageHeader({
  title,
  description,
  actions,
}: {
  title: string;
  description?: React.ReactNode;
  actions?: React.ReactNode;
}) {
  return (
    <header className="mb-5 flex flex-wrap items-end justify-between gap-4 px-1 lg:mb-7">
      <div className="min-w-0">
        <h1 className="text-[1.625rem] leading-tight font-bold tracking-[-0.02em]">{title}</h1>
        {description && <p className="mt-1.5 text-[0.9375rem] text-muted">{description}</p>}
      </div>
      {/* 회색 바탕 위에 놓이므로 입력·보조 버튼을 흰색으로 */}
      {actions && (
        <div className="flex flex-wrap gap-2 [&_.btn-secondary]:bg-panel [&_.btn-secondary:hover]:bg-surface-strong [&_.field]:bg-panel [&_.segmented]:bg-surface-strong">
          {actions}
        </div>
      )}
    </header>
  );
}

export function Panel({
  title,
  actions,
  children,
  className = "",
}: {
  title?: React.ReactNode;
  actions?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <section className={`rounded-lg bg-panel p-5 sm:p-6 ${className}`}>
      {(title || actions) && (
        <div className="mb-5 flex flex-wrap items-center justify-between gap-2">
          {title && <h2 className="text-lg font-bold tracking-[-0.01em]">{title}</h2>}
          {actions}
        </div>
      )}
      {children}
    </section>
  );
}

export function Loading({ label = "불러오는 중" }: { label?: string }) {
  return (
    <p className="py-10 text-center text-[0.9375rem] text-faint" role="status">
      {label}…
    </p>
  );
}

export function ErrorNotice({
  error,
  message,
  onRetry,
}: {
  error?: unknown;
  message?: string;
  onRetry?: () => void;
}) {
  return (
    <div
      role="alert"
      className="flex flex-wrap items-center justify-between gap-3 rounded-md bg-danger-soft px-4 py-3 text-sm font-medium text-danger"
    >
      <span>{message ?? errorMessage(error)}</span>
      {onRetry && (
        <button type="button" className="btn btn-secondary btn-sm" onClick={onRetry}>
          다시 시도
        </button>
      )}
    </div>
  );
}

/** 입력 영역 근처에 붙이는 짧은 오류 문구 */
export function InlineError({ message }: { message: string | null }) {
  if (!message) return null;
  return (
    <p role="alert" className="mt-2 text-sm text-danger">
      {message}
    </p>
  );
}

export function Empty({ children }: { children: React.ReactNode }) {
  return (
    <div className="rounded-md bg-surface px-4 py-10 text-center text-[0.9375rem] leading-relaxed text-muted">
      {children}
    </div>
  );
}

type Tone = "ok" | "warn" | "danger" | "neutral" | "accent";
const toneClass: Record<Tone, string> = {
  ok: "bg-ok-soft text-ok",
  warn: "bg-warn-soft text-warn",
  danger: "bg-danger-soft text-danger",
  neutral: "bg-surface text-muted",
  accent: "bg-accent text-accent-ink",
};

export function Badge({ tone = "neutral", children }: { tone?: Tone; children: React.ReactNode }) {
  return (
    <span
      className={`inline-flex items-center rounded-full px-2 py-0.5 text-xs font-semibold whitespace-nowrap ${toneClass[tone]}`}
    >
      {children}
    </span>
  );
}

/** 임시·테스트 기준 표시 */
export function TentativeBadge() {
  return <Badge tone="warn">임시 기준</Badge>;
}

/** 진행 막대. 비율은 표시용이며 충족 여부는 서버 값(isMet)을 씁니다. */
export function Progress({ value, max, met }: { value: number; max: number; met: boolean }) {
  const ratio = max > 0 ? Math.min(1, Math.max(0, value / max)) : 0;
  return (
    <div
      className="h-2.5 w-full overflow-hidden rounded-full bg-surface"
      role="progressbar"
      aria-valuemin={0}
      aria-valuemax={max}
      aria-valuenow={value}
    >
      <div
        className={`h-full rounded-full transition-[width] duration-700 ease-out ${met ? "bg-ok" : "bg-warn"}`}
        style={{ width: `${ratio * 100}%` }}
      />
    </div>
  );
}

export function Stat({ label, value, unit }: { label: string; value: React.ReactNode; unit?: string }) {
  return (
    <div>
      <dt className="text-sm text-muted">{label}</dt>
      <dd className="mt-1.5 flex items-baseline gap-0.5">
        <span className="num text-[1.75rem] leading-none font-bold tracking-[-0.02em]">{value}</span>
        {unit && <span className="text-[0.9375rem] font-semibold text-ink-soft">{unit}</span>}
      </dd>
    </div>
  );
}

/** DB DECIMAL(소수 1자리) 숫자를 그대로 보여 줍니다. 정수면 소수점 없이. */
export function formatNumber(value: number) {
  return Number.isInteger(value) ? String(value) : value.toFixed(1);
}

export function semesterLabel(s: { year: number; term: number }) {
  return `${s.year}년 ${s.term}학기`;
}

export function statusTone(status: "대기" | "승인" | "반려"): Tone {
  return status === "승인" ? "ok" : status === "반려" ? "danger" : "neutral";
}
