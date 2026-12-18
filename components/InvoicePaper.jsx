"use client";

import React from "react";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import StatusBadge from "@/components/StatusBadge";
import MoneyText from "@/components/ui/MoneyText";
import { formatDate } from "@/lib/formatters";

export default function InvoicePaper({
  invoice,
  editHref = "/app/invoices",
  thankYouNote = "Thank you for your business.",
  onThankYouChange,
  editableFooter = false,
}) {
  if (!invoice) return null;

  const currency = invoice.currency || "USD";
  const items = Array.isArray(invoice.items) ? invoice.items : [];
  const subtotal =
    invoice.subtotal !== undefined
      ? Number(invoice.subtotal)
      : items.reduce(
          (s, it) => s + Number(it?.qty || 0) * Number(it?.unitPrice || 0),
          0
        );
  const discountPercent = Number(invoice.discountPercent ?? 0);
  const discount = (subtotal * discountPercent) / 100;
  const taxable = Math.max(0, subtotal - discount);
  const taxPercent = Number(invoice.taxPercent ?? 0);
  const tax =
    invoice.tax !== undefined && discountPercent === 0
      ? Number(invoice.tax)
      : (taxable * taxPercent) / 100;
  const total =
    invoice.total !== undefined && discountPercent === 0
      ? Number(invoice.total)
      : taxable + tax;

  const hasFrom = Boolean(
    invoice.fromBusinessName ||
      invoice.fromEmail ||
      invoice.fromPhone ||
      invoice.fromAddress
  );
  const client = invoice.client || {};
  const hasClient = Boolean(
    client.name || client.email || client.phone || client.address
  );

  const hasSignature = Boolean(invoice.signatureDataUrl);
  const hasStamp = Boolean(invoice.stampDataUrl);

  return (
    <div
      id="print-area"
      className="mx-auto w-full max-w-[794px] sm:aspect-[210/297] bg-white border border-slate-200 shadow-sm rounded-xl sm:rounded-none p-6 sm:p-11 flex flex-col justify-between text-slate-900 print:border-0 print:shadow-none print:p-0 print:max-w-none print:aspect-auto"
    >
      <div>
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-6 pb-8 border-b border-slate-200">
          <div className="flex items-start gap-3.5 min-w-0">
            {invoice.logoDataUrl && (
              <img
                src={invoice.logoDataUrl}
                alt="Company logo"
                className="h-12 w-auto max-w-[140px] object-contain shrink-0"
              />
            )}
            <div className="min-w-0">
              {invoice.fromBusinessName ? (
                <h2 className="text-lg font-semibold text-slate-900 truncate">
                  {invoice.fromBusinessName}
                </h2>
              ) : (
                <span className="text-sm font-medium text-slate-400 no-print">
                  Your Business
                </span>
              )}
              {invoice.fromTaxId && (
                <p className="text-xs text-slate-500 mt-0.5">
                  Tax ID: {invoice.fromTaxId}
                </p>
              )}
            </div>
          </div>

          <div className="sm:text-right shrink-0 space-y-1.5">
            <div className="flex sm:justify-end items-center gap-2.5">
              <span className="text-xs font-semibold tracking-widest uppercase text-slate-400">
                Invoice
              </span>
              <StatusBadge status={invoice.status || "draft"} />
            </div>
            <p className="text-xl font-semibold text-slate-900 tabular-nums">
              {invoice.invoiceNumber || invoice.id}
            </p>
            <div className="text-xs text-slate-500 space-y-0.5 pt-1">
              <p>
                Issued:{" "}
                <span className="text-slate-700 font-medium">
                  {formatDate(invoice.issueDate)}
                </span>
              </p>
              {invoice.dueDate && (
                <p>
                  Due:{" "}
                  <span className="text-slate-700 font-medium">
                    {formatDate(invoice.dueDate)}
                  </span>
                </p>
              )}
            </div>
          </div>
        </div>

        {/* From / Bill To */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-8 py-7 border-b border-slate-100">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 mb-2">
              Invoice From
            </p>
            {hasFrom ? (
              <div className="text-sm text-slate-600 space-y-1">
                {invoice.fromBusinessName && (
                  <p className="font-semibold text-slate-900">
                    {invoice.fromBusinessName}
                  </p>
                )}
                {invoice.fromAddress && (
                  <p className="whitespace-pre-line">{invoice.fromAddress}</p>
                )}
                {invoice.fromEmail && <p>{invoice.fromEmail}</p>}
                {invoice.fromPhone && <p>{invoice.fromPhone}</p>}
              </div>
            ) : (
              <Link
                href="/app/business"
                className="no-print inline-flex items-center gap-1.5 rounded-lg border border-dashed border-slate-300 bg-slate-50 px-3 py-2 text-xs font-medium text-blue-600 hover:bg-blue-50 hover:border-blue-300 transition-colors"
              >
                Add your business details
                <ArrowRight className="h-3.5 w-3.5" strokeWidth={1.75} />
              </Link>
            )}
          </div>

          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 mb-2">
              Bill To
            </p>
            {hasClient ? (
              <div className="text-sm text-slate-600 space-y-1">
                {client.name && (
                  <p className="font-semibold text-slate-900">{client.name}</p>
                )}
                {client.address && (
                  <p className="whitespace-pre-line">{client.address}</p>
                )}
                {client.email && <p>{client.email}</p>}
                {client.phone && <p>{client.phone}</p>}
              </div>
            ) : (
              <Link
                href={editHref}
                className="no-print inline-flex items-center gap-1.5 rounded-lg border border-dashed border-slate-300 bg-slate-50 px-3 py-2 text-xs font-medium text-blue-600 hover:bg-blue-50 hover:border-blue-300 transition-colors"
              >
                Add client details
                <ArrowRight className="h-3.5 w-3.5" strokeWidth={1.75} />
              </Link>
            )}
          </div>
        </div>

        {/* Items Table */}
        <div className="py-6 overflow-x-auto">
          <table className="w-full border-collapse text-left">
            <thead>
              <tr className="bg-slate-50 border-y border-slate-200">
                <th className="py-2.5 px-3 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                  Description
                </th>
                <th className="py-2.5 px-3 text-[11px] font-semibold uppercase tracking-wider text-slate-500 text-right w-20">
                  Qty
                </th>
                <th className="py-2.5 px-3 text-[11px] font-semibold uppercase tracking-wider text-slate-500 text-right w-28">
                  Unit Price
                </th>
                <th className="py-2.5 px-3 text-[11px] font-semibold uppercase tracking-wider text-slate-500 text-right w-28">
                  Amount
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {items.map((it, idx) => {
                const qty = Number(it?.qty || 0);
                const price = Number(it?.unitPrice || 0);
                const lineTotal = qty * price;
                return (
                  <tr key={it?.id || idx} className="avoid-break">
                    <td className="py-3 px-3 text-sm text-slate-800 break-words max-w-[300px]">
                      {it?.description || "—"}
                    </td>
                    <td className="py-3 px-3 text-sm text-slate-600 text-right tabular-nums">
                      {qty}
                    </td>
                    <td className="py-3 px-3 text-sm text-slate-600 text-right">
                      <MoneyText amount={price} currency={currency} />
                    </td>
                    <td className="py-3 px-3 text-sm font-medium text-slate-900 text-right">
                      <MoneyText amount={lineTotal} currency={currency} />
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        {/* Totals & Payment Details */}
        <div className="flex flex-col sm:flex-row justify-between gap-8 pt-4 avoid-break">
          <div className="flex-1 min-w-0 space-y-2 text-xs text-slate-500">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              Payment Details
            </p>
            <p>
              Currency:{" "}
              <span className="font-medium text-slate-700">{currency}</span>
            </p>
            {invoice.dueDate && (
              <p>
                Due Date:{" "}
                <span className="font-medium text-slate-700">
                  {formatDate(invoice.dueDate)}
                </span>
              </p>
            )}
            {invoice.notes && (
              <p className="pt-1 text-slate-600 whitespace-pre-line leading-relaxed">
                {invoice.notes}
              </p>
            )}
          </div>

          <div className="w-full sm:w-64 shrink-0 space-y-2 text-sm">
            <div className="flex justify-between text-slate-600">
              <span>Subtotal</span>
              <MoneyText
                amount={subtotal}
                currency={currency}
                className="font-medium text-slate-900"
              />
            </div>
            {discount > 0 && (
              <div className="flex justify-between text-slate-600">
                <span>Discount ({discountPercent}%)</span>
                <span className="tabular-nums text-emerald-600">
                  -<MoneyText amount={discount} currency={currency} />
                </span>
              </div>
            )}
            <div className="flex justify-between text-slate-600">
              <span>Tax ({taxPercent}%)</span>
              <MoneyText
                amount={tax}
                currency={currency}
                className="font-medium text-slate-900"
              />
            </div>
            <div className="flex justify-between items-baseline border-t border-slate-200 pt-2.5 mt-2.5">
              <span className="font-semibold text-slate-900">Amount Due</span>
              <MoneyText
                amount={total}
                currency={currency}
                className="text-lg font-semibold text-blue-600"
              />
            </div>
          </div>
        </div>
      </div>

      {/* Signature, Stamp & Footer */}
      <div className="mt-10 pt-6 border-t border-slate-100 space-y-6 avoid-break">
        {(hasSignature || hasStamp) && (
          <div className="flex flex-wrap items-end justify-between gap-6">
            {hasSignature && (
              <div>
                <img
                  src={invoice.signatureDataUrl}
                  alt="Authorized signature"
                  className="h-12 w-auto max-w-[160px] object-contain mb-1.5"
                />
                {(invoice.signatureName || invoice.signatureTitle) && (
                  <div className="border-t border-slate-200 pt-1 text-xs">
                    {invoice.signatureName && (
                      <p className="font-medium text-slate-800">
                        {invoice.signatureName}
                      </p>
                    )}
                    {invoice.signatureTitle && (
                      <p className="text-slate-500">{invoice.signatureTitle}</p>
                    )}
                  </div>
                )}
              </div>
            )}
            {hasStamp && (
              <img
                src={invoice.stampDataUrl}
                alt="Company stamp"
                className="h-16 w-auto max-w-[120px] object-contain ml-auto"
              />
            )}
          </div>
        )}

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs text-slate-500">
          {editableFooter && onThankYouChange ? (
            <input
              type="text"
              value={thankYouNote}
              onChange={(e) => onThankYouChange(e.target.value)}
              aria-label="Footer thank you note"
              className="w-full sm:max-w-sm rounded border border-transparent hover:border-slate-200 focus:border-blue-500 focus:outline-none px-1.5 py-0.5 text-xs text-slate-600 print:border-0 print:px-0"
            />
          ) : (
            <span>{thankYouNote}</span>
          )}
          <span className="text-[11px] text-slate-400 shrink-0">
            Generated by PromptToInvoice
          </span>
        </div>
      </div>
    </div>
  );
}
