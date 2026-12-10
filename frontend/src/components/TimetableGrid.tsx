"use client";

// 월~토 × 교시 격자. 교시의 실제 시각은 데이터가 없어 번호로만 보여 줍니다(docs/screens.md 3.3).
import { DAYS, type Slot, type TimetableEntry } from "@/lib/types";

const MIN_PERIODS = 9;

// 과목마다 다른 바탕색. 청록 계열 안에서 구분만 되도록 둡니다(보라 계열 제외).
const TINTS = [
  "bg-[#dcebe9] text-[#06525c]",
  "bg-[#e3ecf5] text-[#1d4f7a]",
  "bg-[#f3ead9] text-[#7a4b06]",
  "bg-[#e6efdc] text-[#3d5f17]",
  "bg-[#f5e3df] text-[#8a2e22]",
  "bg-[#e1eef0] text-[#0f5662]",
  "bg-[#ece8de] text-[#5b4a1f]",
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
              <th key={day} scope="col" className="pb-2 text-center text-xs font-medium text-muted">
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
                    className={`border border-line p-0.5 align-top ${compact ? "h-9" : "h-14"}`}
                  >
                    {cell &&
                      (onSlotClick ? (
                        <button
                          type="button"
                          onClick={() => onSlotClick(cell)}
                          aria-pressed={selectedScheduleId === cell.slot.scheduleId}
                          aria-label={`${day}요일 ${period}교시 ${cell.entry.courseName}${cell.slot.room ? ` ${cell.slot.room}` : ""} 선택`}
                          className={`h-full w-full rounded-sm px-1.5 py-1 text-left transition-shadow ${cell.tint} ${
                            selectedScheduleId === cell.slot.scheduleId
                              ? "ring-2 ring-ink"
                              : "hover:ring-1 hover:ring-line-strong"
                          }`}
                        >
                          <CellText cell={cell} compact={compact} />
                        </button>
                      ) : (
                        <div className={`h-full rounded-sm px-1.5 py-1 ${cell.tint}`}>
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

function CellText({ cell, compact }: { cell: GridCell; compact: boolean }) {
  return (
    <>
      <span className="line-clamp-1 block font-medium">{cell.entry.courseName}</span>
      {!compact && cell.slot.room && (
        <span className="line-clamp-1 block text-xs opacity-80">{cell.slot.room}</span>
      )}
    </>
  );
}
