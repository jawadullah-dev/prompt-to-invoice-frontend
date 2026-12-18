"use client";

import React from "react";

const STATUS_CONFIG = {
  paid: {
    label: "Paid",
    pill: "bg-emerald-50 text-emerald-700 border-emerald-200",
    dot: "bg-emerald-500",
  },
  unpaid: {
    label: "Unpaid",
    pill: "bg-amber-50 text-amber-700 border-amber-200",
    dot: "bg-amber-500",
  },
  overdue: {
    label: "Overdue",
    pill: "bg-rose-50 text-rose-700 border-rose-200",
    dot: "bg-rose-500",
  },
  draft: {
    label: "Draft",
    pill: "bg-slate-100 text-slate-700 border-slate-200",
    dot: "bg-slate-400",
  },
};

export default function StatusBadge({ status = "draft", size = "default", className = "" }) {
  const key = String(status || "draft").toLowerCase();
  const cfg = STATUS_CONFIG[key] || STATUS_CONFIG.draft;
  const sizeClass =
    size === "sm"
      ? "px-2 py-0.5 text-[11px]"
      : "px-2.5 py-1 text-xs";

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border font-medium leading-none whitespace-nowrap ${cfg.pill} ${sizeClass} ${className}`}
    >
      <span className={`h-1.5 w-1.5 rounded-full shrink-0 ${cfg.dot}`} />
      <span>{cfg.label}</span>
    </span>
  );
}
