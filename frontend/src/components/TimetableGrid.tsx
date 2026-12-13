"use client";

// 월~토 × 교시 격자. 교시의 실제 시각은 데이터가 없어 번호로만 보여 줍니다(docs/screens.md 3.3).
import { DAYS, type Slot, type TimetableEntry } from "@/lib/types";

const MIN_PERIODS = 9;

// 과목마다 다른 옅은 바탕색. 글자색은 같은 계열의 진한 색으로 대비를 맞춥니다.
const TINTS = [
  "bg-[#e9f0fe] text-[#1b4fb8]",
  "bg-[#e3f6ef] text-[#0b6b4c]",
  "bg-[#fff0e6] text-[#a4400a]",
  "bg-[#fdeaf1] text-[#a3224f]",
  "bg-[#fff6d9] text-[#7a5a00]",
  "bg-[#e6f4fb] text-[#0d5a7d]",
  "bg-[#efeafd] text-[#4a33a3]",
];

export interface GridCell {
  entry: TimetableEntry;
  slot: Slot;
  tint: string;
}

export function TimetableGrid({
  entries,
  compact = false,
  onSlotClick,
  selectedScheduleId,
}: {
  entries: TimetableEntry[];
  compact?: boolean;
  onSlotClick?: (cell: GridCell) => void;
  selectedScheduleId?: number | null;
}) {
  const cells = new Map<string, GridCell>();
  let maxPeriod = MIN_PERIODS;
  entries.forEach((entry) => {
    // 과목이 늘거나 줄어도 같은 과목은 같은 색이 되도록 과목 번호로 정합니다.
    const tint = TINTS[entry.courseId % TINTS.length];
    for (const slot of entry.slots) {
      cells.set(`${slot.day}-${slot.period}`, { entry, slot, tint });
      maxPeriod = Math.max(maxPeriod, slot.period);
    }
  });
  const periods = Array.from({ length: maxPeriod }, (_, i) => i + 1);

  return (
    <div className="overflow-x-auto">
      <table className={`w-full min-w-[36rem] table-fixed border-collapse ${compact ? "text-xs" : "text-sm"}`}>
        <thead>
          <tr>
            <th scope="col" className="w-12 pb-2 text-left text-xs font-medium text-muted">
              <span className="sr-only">교시</span>
            </th>
            {DAYS.map((day) => (
              <th key={day} scope="col" className="pb-2 text-center text-sm font-semibold text-muted">
                {day}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {periods.map((period) => (
            <tr key={period}>
              <th scope="row" className="pr-2 text-left align-top text-xs font-normal text-muted">
                <span className="num">{period}</span>
                <span className="sr-only">교시</span>
              </th>
              {DAYS.map((day) => {
                const cell = cells.get(`${day}-${period}`);
                return (
                  <td
                    key={day}
                    className={`border border-line p-[3px] align-top ${compact ? "h-9" : "h-16"}`}
                  >
                    {cell &&
                      (onSlotClick ? (
                        <button
                          type="button"
                          onClick={() => onSlotClick(cell)}
                          aria-pressed={selectedScheduleId === cell.slot.scheduleId}
                          aria-label={`${day}요일 ${period}교시 ${cell.entry.courseName}${cell.slot.room ? ` ${cell.slot.room}` : ""} 선택`}
                          className={`h-full w-full rounded-sm px-2 py-1.5 text-left transition-shadow ${cell.tint} ${
                            selectedScheduleId === cell.slot.scheduleId
                              ? "ring-2 ring-accent"
                              : "hover:ring-2 hover:ring-current/20"
                          }`}
                        >
                          <CellText cell={cell} compact={compact} />
                        </button>
                      ) : (
                        <div className={`h-full rounded-sm px-2 ${compact ? "py-1" : "py-1.5"} ${cell.tint}`}>
                          <CellText cell={cell} compact={compact} />
                        </div>
                      ))}
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

// 전역 word-break: keep-all 때문에 띄어쓰기 없는 긴 과목명이 줄바꿈되지 않고 잘리므로,
// 칸 안에서는 글자 단위로 줄을 바꿉니다(break-all). 전체 이름은 title로도 보여 줍니다.
function CellText({ cell, compact }: { cell: GridCell; compact: boolean }) {
  return (
    <>
      <span
        title={cell.entry.courseName}
        className={`block leading-tight font-semibold break-all ${compact ? "line-clamp-1" : "line-clamp-3"}`}
      >
        {cell.entry.courseName}
      </span>
      {!compact && cell.slot.room && (
        <span className="line-clamp-1 block text-xs break-all opacity-80">{cell.slot.room}</span>
      )}
    </>
  );
}
