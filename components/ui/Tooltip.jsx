"use client";

import React from "react";

export default function Tooltip({ label, children, side = "right" }) {
  if (!label) return children;
  const pos =
    side === "right"
      ? "left-full top-1/2 -translate-y-1/2 ml-2.5"
      : "bottom-full left-1/2 -translate-x-1/2 mb-2";
  return (
    <div className="relative group/tooltip inline-flex">
      {children}
      <div
        role="tooltip"
        className={`pointer-events-none absolute ${pos} z-50 whitespace-nowrap rounded-md bg-slate-900 px-2.5 py-1 text-xs font-medium text-white opacity-0 shadow-sm transition-opacity duration-150 group-hover/tooltip:opacity-100 group-focus-within/tooltip:opacity-100`}
      >
        {label}
      </div>
    </div>
  );
}
