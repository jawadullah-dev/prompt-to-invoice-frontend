"use client";

import React, { useMemo, useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { parseISODate, toISODate } from "@/lib/formatters";

const WEEKDAYS = ["Su", "Mo", "Tu", "We", "Th", "Fr", "Sa"];

export default function Calendar({
  selected, // ISO string "YYYY-MM-DD" or null
  rangeStart, // ISO string
  rangeEnd, // ISO string
  onSelect, // (isoDate) => void
  minDate, // ISO string
}) {
  const initialDate =
    parseISODate(selected) ||
    parseISODate(rangeStart) ||
    new Date();

  const [viewYear, setViewYear] = useState(initialDate.getFullYear());
  const [viewMonth, setViewMonth] = useState(initialDate.getMonth());

  const monthLabel = useMemo(
    () =>
      new Intl.DateTimeFormat("en-US", {
        month: "long",
        year: "numeric",
      }).format(new Date(viewYear, viewMonth, 1)),
    [viewYear, viewMonth]
  );

  const cells = useMemo(() => {
    const firstDay = new Date(viewYear, viewMonth, 1).getDay();
    const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();
    const arr = [];
    for (let i = 0; i < firstDay; i++) arr.push(null);
    for (let d = 1; d <= daysInMonth; d++) {
      arr.push(toISODate(new Date(viewYear, viewMonth, d)));
    }
    return arr;
  }, [viewYear, viewMonth]);

  const prevMonth = () => {
    if (viewMonth === 0) {
      setViewMonth(11);
      setViewYear((y) => y - 1);
    } else {
      setViewMonth((m) => m - 1);
    }
  };

  const nextMonth = () => {
    if (viewMonth === 11) {
      setViewMonth(0);
      setViewYear((y) => y + 1);
    } else {
      setViewMonth((m) => m + 1);
    }
  };

  const todayISO = toISODate(new Date());

  return (
    <div className="w-[260px] select-none">
      <div className="flex items-center justify-between mb-2">
        <button
          type="button"
          onClick={prevMonth}
          aria-label="Previous month"
          className="flex h-7 w-7 items-center justify-center rounded-lg text-slate-600 hover:bg-slate-100 transition-colors"
        >
          <ChevronLeft className="h-4 w-4" strokeWidth={1.75} />
        </button>
        <span className="text-sm font-semibold text-slate-900">{monthLabel}</span>
        <button
          type="button"
          onClick={nextMonth}
          aria-label="Next month"
          className="flex h-7 w-7 items-center justify-center rounded-lg text-slate-600 hover:bg-slate-100 transition-colors"
        >
          <ChevronRight className="h-4 w-4" strokeWidth={1.75} />
        </button>
      </div>

      <div className="grid grid-cols-7 gap-0.5 text-center mb-1">
        {WEEKDAYS.map((w) => (
          <div key={w} className="text-[11px] font-medium text-slate-400 py-1">
            {w}
          </div>
        ))}
      </div>

      <div className="grid grid-cols-7 gap-0.5 text-center">
        {cells.map((iso, i) => {
          if (!iso) return <div key={`empty-${i}`} className="h-8" />;
          const isDisabled = Boolean(minDate && iso < minDate);
          const isSelected = selected === iso || rangeStart === iso || rangeEnd === iso;
          const isInRange =
            rangeStart && rangeEnd && iso > rangeStart && iso < rangeEnd;
          const isToday = iso === todayISO;

          return (
            <button
              key={iso}
              type="button"
              disabled={isDisabled}
              onClick={() => onSelect?.(iso)}
              className={`h-8 w-full rounded-lg text-xs font-medium tabular-nums transition-colors duration-150 ${
                isSelected
                  ? "bg-blue-600 text-white"
                  : isInRange
                  ? "bg-blue-50 text-blue-700"
                  : isToday
                  ? "border border-blue-200 text-blue-700 hover:bg-blue-50"
                  : "text-slate-700 hover:bg-slate-100"
              } disabled:opacity-35 disabled:pointer-events-none`}
            >
              {Number(iso.slice(8, 10))}
            </button>
          );
        })}
      </div>
    </div>
  );
}
