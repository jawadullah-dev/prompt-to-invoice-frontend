"use client";

import React from "react";
import { Loader2 } from "lucide-react";

const VARIANT_CLASSES = {
  primary:
    "bg-blue-600 text-white border border-blue-600 hover:bg-blue-700 hover:border-blue-700 shadow-sm",
  outline:
    "bg-white text-slate-700 border border-slate-200 hover:bg-slate-50 hover:border-slate-300 shadow-sm",
  ghost:
    "bg-transparent text-slate-600 border border-transparent hover:bg-slate-100 hover:text-slate-900",
  "destructive-ghost":
    "bg-transparent text-slate-600 border border-transparent hover:bg-rose-50 hover:text-rose-600",
  destructive:
    "bg-rose-600 text-white border border-rose-600 hover:bg-rose-700 shadow-sm",
};

const SIZE_CLASSES = {
  sm: "h-9 px-3 text-[13px] rounded-lg",
  md: "h-10 px-4 text-sm rounded-lg",
};

export default function Button({
  variant = "primary",
  size = "md",
  loading = false,
  disabled = false,
  type = "button",
  className = "",
  children,
  ...props
}) {
  const vClass = VARIANT_CLASSES[variant] || VARIANT_CLASSES.primary;
  const sClass = SIZE_CLASSES[size] || SIZE_CLASSES.md;

  return (
    <button
      type={type}
      disabled={disabled || loading}
      className={`inline-flex items-center justify-center gap-2 font-medium transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 focus-visible:ring-offset-1 disabled:opacity-50 disabled:pointer-events-none select-none ${vClass} ${sClass} ${className}`}
      {...props}
    >
      {loading && <Loader2 className="w-4 h-4 animate-spin shrink-0" strokeWidth={1.75} />}
      {children}
    </button>
  );
}
