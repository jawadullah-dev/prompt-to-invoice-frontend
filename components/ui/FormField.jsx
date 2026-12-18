"use client";

import React from "react";

export default function FormField({
  label,
  htmlFor,
  error,
  hint,
  required = false,
  className = "",
  children,
}) {
  return (
    <div className={`flex flex-col ${className}`}>
      {label && (
        <label
          htmlFor={htmlFor}
          className="text-[13px] font-medium text-slate-700 mb-1.5"
        >
          {label}
          {required && <span className="text-rose-500 ml-0.5">*</span>}
        </label>
      )}
      {children}
      {error ? (
        <p className="mt-1 text-xs text-rose-600" role="alert">
          {error}
        </p>
      ) : hint ? (
        <p className="mt-1 text-xs text-slate-500">{hint}</p>
      ) : null}
    </div>
  );
}
