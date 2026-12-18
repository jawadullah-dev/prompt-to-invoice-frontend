"use client";

import React, { useEffect, useRef, useState } from "react";
import { Calendar as CalendarIcon, X } from "lucide-react";
import Calendar from "./Calendar";
import { formatDate } from "@/lib/formatters";

export default function DatePicker({
  id,
  value,
  onChange,
  placeholder = "Pick a date",
  minDate,
  presets = [], // [{ label, getValue: () => "YYYY-MM-DD" }]
  clearable = false,
  className = "",
  ariaLabel,
}) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef(null);

  useEffect(() => {
    if (!open) return;
    const onDocClick = (e) => {
      if (rootRef.current && !rootRef.current.contains(e.target)) {
        setOpen(false);
      }
    };
    const onKey = (e) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", onDocClick);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDocClick);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  return (
    <div ref={rootRef} className={`relative ${className}`}>
      <button
        id={id}
        type="button"
        aria-label={ariaLabel}
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
        className="h-10 w-full flex items-center justify-between gap-2 rounded-lg border border-slate-200 bg-white px-3 text-sm text-left shadow-sm transition-colors duration-150 hover:border-slate-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
      >
        <span className="flex items-center gap-2 min-w-0 truncate">
          <CalendarIcon className="h-4 w-4 text-slate-400 shrink-0" strokeWidth={1.75} />
          {value ? (
            <span className="text-slate-900 font-medium truncate">
              {formatDate(value)}
            </span>
          ) : (
            <span className="text-slate-400 truncate">{placeholder}</span>
          )}
        </span>
        {clearable && value && (
          <span
            role="button"
            tabIndex={0}
            aria-label="Clear date"
            onClick={(e) => {
              e.stopPropagation();
              onChange?.("");
            }}
            onKeyDown={(e) => {
              if (e.key === "Enter" || e.key === " ") {
                e.stopPropagation();
                onChange?.("");
              }
            }}
            className="rounded p-0.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
          >
            <X className="h-3.5 w-3.5" strokeWidth={1.75} />
          </span>
        )}
      </button>

      {open && (
        <div className="absolute left-0 z-50 mt-1.5 rounded-xl border border-slate-200 bg-white p-3 shadow-sm">
          {presets.length > 0 && (
            <div className="flex flex-wrap gap-1.5 mb-3 pb-2.5 border-b border-slate-100">
              {presets.map((p) => (
                <button
                  key={p.label}
                  type="button"
                  onClick={() => {
                    const nextVal = p.getValue();
                    onChange?.(nextVal);
                    setOpen(false);
                  }}
                  className="rounded-md border border-slate-200 bg-slate-50 px-2 py-1 text-xs font-medium text-slate-700 hover:bg-blue-50 hover:border-blue-200 hover:text-blue-700 transition-colors"
                >
                  {p.label}
                </button>
              ))}
            </div>
          )}
          <Calendar
            selected={value}
            minDate={minDate}
            onSelect={(iso) => {
              onChange?.(iso);
              setOpen(false);
            }}
          />
        </div>
      )}
    </div>
  );
}
