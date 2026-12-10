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
        <Badge tone={rule.isMet ? "ok" : "warn"}>{rule.isMet ? "충족" : "미충족"}</Badge>
        {!rule.isVerified && <TentativeBadge />}
      </div>

      {rule.ruleType === "REQUIRED_COURSE" ? (
        <p className="mt-2 text-sm text-muted">{rule.isMet ? "이수" : "미이수"}</p>
      ) : (
        <div className="mt-3">
          <div className="mb-1.5 flex flex-wrap items-baseline justify-between gap-2 text-sm">
            <span>
              <span className="num font-medium">{formatNumber(rule.currentValue)}</span>
              <span className="text-muted">
                {" "}
                / <span className="num">{formatNumber(rule.requiredValue)}</span> {unit}
              </span>
            </span>
            {!rule.isMet && rule.requiredValue > rule.currentValue && (
              <span className="text-muted">
                <span className="num">{formatNumber(rule.requiredValue - rule.currentValue)}</span>{" "}
                {unit} 부족
              </span>
            )}
          </div>
          <Progress value={rule.currentValue} max={rule.requiredValue} met={rule.isMet} />
        </div>
      )}
    </li>
  );
}

export default function GraduationPage() {
  const { data, error, loading, reload } = useApi(api.graduationCheck, "graduation");

  return (
    <>
      <PageHeader
        title="졸업요건 진단"
        description="학교의 공식 졸업 판정이 아닙니다. 등록된 수강·성적·봉사 기록으로 계산한 참고 결과입니다."
      />
      {loading && !data ? (
        <Loading />
      ) : error && !data ? (
        <ErrorNotice error={error} onRetry={reload} />
      ) : data ? (
        <>
          <div
            className={`mb-4 rounded-lg border px-5 py-4 ${
              data.allMet === true
                ? "border-ok/30 bg-ok-soft text-ok"
                : data.allMet === false
                  ? "border-warn/30 bg-warn-soft text-warn"
                  : "border-line bg-surface text-muted"
            }`}
          >
            <p className="text-lg font-semibold">
              {data.allMet === true
                ? "모든 기준 충족"
                : data.allMet === false
                  ? "미충족 기준 있음"
                  : "판정할 규칙 없음"}
            </p>
            {data.rules.length > 0 && (
              <p className="mt-0.5 text-sm">
                {data.rules.length}개 기준 중 {data.rules.filter((r) => r.isMet).length}개 충족
              </p>
            )}
          </div>

          {data.rules.some((r) => !r.isVerified) && (
            <p className="mb-4 text-sm text-muted">
              <TentativeBadge /> 표시는 공식 자료로 확인되기 전의 임시·테스트 기준입니다.
            </p>
          )}

          <Panel title="기준별 결과">
            {data.rules.length === 0 ? (
              <Empty>적용되는 졸업 규칙이 없어 판정할 수 없습니다.</Empty>
            ) : (
              <ul className="divide-y divide-line">
                {data.rules.map((rule) => (
                  <RuleRow key={rule.ruleId} rule={rule} />
                ))}
              </ul>
            )}
          </Panel>

          <p className="mt-4 text-xs text-muted">
            교양필수·교양선택 세부 학점과 필수 과목 기준은 아직 DB에 없어 진단에 포함되지 않습니다.
          </p>
        </>
      ) : null}
    </>
  );
}
