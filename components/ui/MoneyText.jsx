"use client";

import React from "react";
import { formatMoney } from "@/lib/formatters";

export default function MoneyText({
  amount = 0,
  currency = "USD",
  className = "",
  mutedWhenZero = false,
}) {
  const num = Number(amount || 0);
  const isZero = !Number.isFinite(num) || num === 0;
  return (
    <span
      className={`tabular-nums ${mutedWhenZero && isZero ? "text-slate-400" : ""} ${className}`}
    >
      {formatMoney(num, currency)}
    </span>
  );
}
