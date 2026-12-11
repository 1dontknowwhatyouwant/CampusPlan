"use client";

import {
  Badge,
  Empty,
  ErrorNotice,
  Loading,
  PageHeader,
  Panel,
  Progress,
  TentativeBadge,
  formatNumber,
} from "@/components/ui";
import { api } from "@/lib/api";
import { useApi } from "@/lib/useApi";
import type { GraduationRule } from "@/lib/types";

const UNIT: Record<GraduationRule["ruleType"], string> = {
  TOTAL_CREDITS: "학점",
  MAJOR_CREDITS: "학점",
  GENERAL_CREDITS: "학점",
  VOLUNTEER_HOURS: "시간",
  REQUIRED_COURSE: "",
};

function RuleRow({ rule }: { rule: GraduationRule }) {
  const unit = UNIT[rule.ruleType];
  return (
    <li className="py-4 first:pt-0 last:pb-0">
      <div className="flex flex-wrap items-center gap-2">
        <h3 className="font-medium">{rule.ruleName}</h3>
        <Badge tone={rule.isMet ? "ok" : "warn"}>
          {rule.isMet ? "충족" : "미충족"}
        </Badge>
        {!rule.isVerified && <TentativeBadge />}
      </div>

      <div className="mt-3">
        <div className="mb-1.5 flex flex-wrap items-baseline justify-between gap-2 text-sm">
          <span>
            <span className="num font-medium">
              {formatNumber(rule.currentValue)}
            </span>
            <span className="text-muted">
              {" "}
              / <span className="num">
                {formatNumber(rule.requiredValue)}
              </span>{" "}
              {unit}
            </span>
          </span>
          {!rule.isMet && rule.requiredValue > rule.currentValue && (
            <span className="text-muted">
              <span className="num">
                {formatNumber(rule.requiredValue - rule.currentValue)}
              </span>{" "}
              {unit} 부족
            </span>
          )}
        </div>
        <Progress
          value={rule.currentValue}
          max={rule.requiredValue}
          met={rule.isMet}
        />
      </div>
    </li>
  );
}

/** 필수 과목 규칙(REQUIRED_COURSE)은 과목 이름과 이수 여부만 한 줄로 보여 줍니다. */
function CourseRow({ rule }: { rule: GraduationRule }) {
  return (
    <li className="flex flex-wrap items-center justify-between gap-2 py-3 first:pt-0 last:pb-0">
      <span className="flex flex-wrap items-center gap-2">
        <span>{rule.ruleName}</span>
        {!rule.isVerified && <TentativeBadge />}
      </span>
      <Badge tone={rule.isMet ? "ok" : "warn"}>
        {rule.isMet ? "이수" : "미이수"}
      </Badge>
    </li>
  );
}

export default function GraduationPage() {
  const { data, error, loading, reload } = useApi(
    api.graduationCheck,
    "graduation",
  );
  const valueRules =
    data?.rules.filter((r) => r.ruleType !== "REQUIRED_COURSE") ?? [];
  const courseRules =
    data?.rules.filter((r) => r.ruleType === "REQUIRED_COURSE") ?? [];

  return (
    <>
      <PageHeader title="졸업요건 진단" />
      {loading && !data ? (
        <Loading />
      ) : error && !data ? (
        <ErrorNotice error={error} onRetry={reload} />
      ) : data ? (
        <>
          <section className="mb-3 rounded-lg bg-panel p-6 sm:p-8 lg:mb-4">
            <p
              className={`text-[0.9375rem] font-bold ${
                data.allMet === true ? "text-ok" : data.allMet === false ? "text-warn" : "text-muted"
              }`}
            >
              {data.allMet === true
                ? "모든 기준 충족"
                : data.allMet === false
                  ? "미충족 기준 있음"
                  : "판정할 규칙 없음"}
            </p>
            {data.rules.length > 0 && (
              <p className="mt-2 flex items-baseline gap-1">
                <span className="num text-[2.75rem] leading-none font-bold tracking-[-0.03em]">
                  {data.rules.filter((r) => r.isMet).length}
                </span>
                <span className="text-xl font-bold text-ink-soft">
                  / {data.rules.length}개 기준 충족
                </span>
              </p>
            )}
          </section>

          {data.rules.length === 0 ? (
            <Panel title="기준별 결과">
              <Empty>적용되는 졸업 규칙이 없어 판정할 수 없습니다.</Empty>
            </Panel>
          ) : (
            <div className="space-y-4">
              {valueRules.length > 0 && (
                <Panel title="학점·봉사시간">
                  <ul className="divide-y divide-line">
                    {valueRules.map((rule) => (
                      <RuleRow key={rule.ruleId} rule={rule} />
                    ))}
                  </ul>
                </Panel>
              )}
              {courseRules.length > 0 && (
                <Panel
                  title="필수 과목"
                  actions={
                    <span className="num text-sm text-muted">
                      {courseRules.filter((r) => r.isMet).length} /{" "}
                      {courseRules.length} 이수
                    </span>
                  }
                >
                  <ul className="divide-y divide-line">
                    {courseRules.map((rule) => (
                      <CourseRow key={rule.ruleId} rule={rule} />
                    ))}
                  </ul>
                </Panel>
              )}
            </div>
          )}
        </>
      ) : null}
    </>
  );
}
