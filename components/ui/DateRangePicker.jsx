"use client";

import React, { useEffect, useRef, useState } from "react";
import { Calendar as CalendarIcon, X } from "lucide-react";
import Calendar from "./Calendar";
import { formatDate, toISODate } from "@/lib/formatters";

export default function DateRangePicker({
  from,
  to,
  onChange, // ({ from, to }) => void
  className = "",
}) {
  const [open, setOpen] = useState(false);
  const [pickingEnd, setPickingEnd] = useState(false);
  const rootRef = useRef(null);

  const closePicker = () => {
    setOpen(false);
    setPickingEnd(false);
  };

  useEffect(() => {
    if (!open) return;
    const onDocClick = (e) => {
      if (rootRef.current && !rootRef.current.contains(e.target)) {
        closePicker();
      }
    };
    const onKey = (e) => {
      if (e.key === "Escape") closePicker();
    };
    document.addEventListener("mousedown", onDocClick);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDocClick);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const applyPreset = (type) => {
    const now = new Date();
    const end = toISODate(now);
    if (type === "7d") {
      const start = new Date(now);
      start.setDate(start.getDate() - 6);
      onChange?.({ from: toISODate(start), to: end });
      setOpen(false);
    } else if (type === "30d") {
      const start = new Date(now);
      start.setDate(start.getDate() - 29);
      onChange?.({ from: toISODate(start), to: end });
      setOpen(false);
    } else if (type === "month") {
      const start = new Date(now.getFullYear(), now.getMonth(), 1);
      onChange?.({ from: toISODate(start), to: end });
      setOpen(false);
    }
  };

  const handleSelectDate = (iso) => {
    if (!pickingEnd || !from || iso < from) {
      onChange?.({ from: iso, to: "" });
      setPickingEnd(true);
    } else {
      onChange?.({ from, to: iso });
      setPickingEnd(false);
      setOpen(false);
    }
  };

  const hasRange = Boolean(from || to);
  const label =
    from && to
      ? `${formatDate(from)} – ${formatDate(to)}`
      : from
      ? `From ${formatDate(from)}`
      : to
      ? `Until ${formatDate(to)}`
      : "Date range";

  return (
    <div ref={rootRef} className={`relative ${className}`}>
      <button
        type="button"
        aria-expanded={open}
        aria-label="Filter by date range"
        onClick={() => setOpen((v) => !v)}
        className="h-10 w-full flex items-center justify-between gap-2 rounded-lg border border-slate-200 bg-white px-3 text-sm text-left shadow-sm transition-colors duration-150 hover:border-slate-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
      >
        <span className="flex items-center gap-2 min-w-0 truncate">
          <CalendarIcon className="h-4 w-4 text-slate-400 shrink-0" strokeWidth={1.75} />
          <span className={`truncate ${hasRange ? "text-slate-900 font-medium" : "text-slate-500"}`}>
            {label}
          </span>
        </span>
        {hasRange && (
          <span
            role="button"
            tabIndex={0}
            aria-label="Clear date range"
            onClick={(e) => {
              e.stopPropagation();
              onChange?.({ from: "", to: "" });
            }}
            onKeyDown={(e) => {
              if (e.key === "Enter" || e.key === " ") {
                e.stopPropagation();
                onChange?.({ from: "", to: "" });
              }
            }}
            className="rounded p-0.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
          >
            <X className="h-3.5 w-3.5" strokeWidth={1.75} />
          </span>
        )}
      </button>

      {open && (
        <div className="absolute right-0 sm:left-0 sm:right-auto z-50 mt-1.5 rounded-xl border border-slate-200 bg-white p-3 shadow-sm">
          <div className="flex flex-wrap gap-1.5 mb-3 pb-2.5 border-b border-slate-100">
            <button
              type="button"
              onClick={() => applyPreset("7d")}
              className="rounded-md border border-slate-200 bg-slate-50 px-2 py-1 text-xs font-medium text-slate-700 hover:bg-blue-50 hover:border-blue-200 hover:text-blue-700 transition-colors"
            >
              Last 7 days
            </button>
            <button
              type="button"
              onClick={() => applyPreset("30d")}
              className="rounded-md border border-slate-200 bg-slate-50 px-2 py-1 text-xs font-medium text-slate-700 hover:bg-blue-50 hover:border-blue-200 hover:text-blue-700 transition-colors"
            >
              Last 30 days
            </button>
            <button
              type="button"
              onClick={() => applyPreset("month")}
              className="rounded-md border border-slate-200 bg-slate-50 px-2 py-1 text-xs font-medium text-slate-700 hover:bg-blue-50 hover:border-blue-200 hover:text-blue-700 transition-colors"
            >
              This month
            </button>
            <span className="text-[11px] text-slate-400 self-center ml-auto">
              {pickingEnd ? "Pick end date" : "Custom"}
            </span>
          </div>

          <Calendar
            rangeStart={from}
            rangeEnd={to}
            onSelect={handleSelectDate}
          />
        </div>
      )}
    </div>
  );
}
