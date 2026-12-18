"use client";

import React, { useState, useEffect, useCallback } from "react";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import {
  ArrowLeft,
  CheckCircle2,
  Copy,
  Edit3,
  MoreVertical,
  Printer,
} from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { getNavState, setNavState } from "@/lib/navState";
import { STATUS_OPTIONS } from "@/lib/formatters";
import InvoicePaper from "@/components/InvoicePaper";
import Button from "@/components/ui/Button";
import Select from "@/components/ui/Select";
import DropdownMenu from "@/components/ui/DropdownMenu";
import Skeleton from "@/components/ui/Skeleton";
import { useToast } from "@/components/ui/ToastProvider";

const API_BASE = (process.env.NEXT_PUBLIC_API_URL || "http://localhost:4000").replace(/\/+$/, "");

function resolveImageUrl(url) {
  if (!url) return null;
  const s = String(url).trim();
  if (s.startsWith("data:") || s.startsWith("blob:")) return s;
  if (/^https?:\/\//i.test(s)) {
    try {
      const parsed = new URL(s);
      if (parsed.hostname === "localhost" || parsed.hostname === "127.0.0.1") {
        const path =
          parsed.pathname + (parsed.search || "") + (parsed.hash || "");
        return `${API_BASE.replace(/\/+$/, "")}${path}`;
      }
      return parsed.href;
    } catch {}
  }
  return `${API_BASE.replace(/\/+$/, "")}/${s.replace(/^\/+/, "")}`;
}

export default function InvoicePreview() {
  const { id } = useParams();
  const router = useRouter();
  const searchParams = useSearchParams();
  const { getToken } = useAuth();
  const toast = useToast();

  const [invoice, setInvoice] = useState(() => (id ? getNavState(id) : null));
  const [loading, setLoading] = useState(!invoice);
  const [error, setError] = useState(null);
  const [thankYouNote, setThankYouNote] = useState("Thank you for your business.");

  const obtainToken = useCallback(async () => {
    if (typeof getToken !== "function") return null;
    try {
      let token = await getToken({ template: "default" }).catch(() => null);
      if (!token) token = await getToken({ forceRefresh: true }).catch(() => null);
      return token;
    } catch {
      return null;
    }
  }, [getToken]);

  const loadData = useCallback(async () => {
    if (!id) return;
    setLoading(true);
    setError(null);
    try {
      const token = await obtainToken();
      const headers = { Accept: "application/json" };
      if (token) headers.Authorization = `Bearer ${token}`;

      const [invRes, profRes] = await Promise.all([
        fetch(`${API_BASE}/api/invoices/${encodeURIComponent(id)}`, { headers }),
        token
          ? fetch(`${API_BASE}/api/businessProfile/me`, { headers }).catch(() => null)
          : Promise.resolve(null),
      ]);

      let serverProfile = {};
      if (profRes && profRes.ok) {
        const pJson = await profRes.json().catch(() => null);
        serverProfile = pJson?.data || pJson || {};
      }

      if (invRes.ok) {
        const iJson = await invRes.json().catch(() => null);
        const raw = iJson?.data || iJson;
        if (raw) {
          const normalized = {
            ...raw,
            id: raw._id ?? raw.id ?? id,
            taxPercent: Number(raw.taxPercent ?? serverProfile.defaultTaxPercent ?? 0),
            status: String(raw.status || "draft").toLowerCase(),
            fromBusinessName: raw.fromBusinessName || serverProfile.businessName || "",
            fromEmail: raw.fromEmail || serverProfile.email || "",
            fromPhone: raw.fromPhone || serverProfile.phone || "",
            fromAddress: raw.fromAddress || serverProfile.address || "",
            fromTaxId: raw.fromTaxId || serverProfile.taxId || "",
            logoDataUrl:
              resolveImageUrl(
                raw.logoDataUrl ?? raw.logoUrl ?? serverProfile.logoUrl
              ) || null,
            stampDataUrl:
              resolveImageUrl(
                raw.stampDataUrl ?? raw.stampUrl ?? serverProfile.stampUrl
              ) || null,
            signatureDataUrl:
              resolveImageUrl(
                raw.signatureDataUrl ??
                  raw.signatureUrl ??
                  serverProfile.signatureUrl
              ) || null,
            signatureName:
              raw.signatureName || serverProfile.signatureOwnerName || "",
            signatureTitle:
              raw.signatureTitle || serverProfile.signatureOwnerTitle || "",
          };
          setInvoice(normalized);
          setLoading(false);
          return;
        }
      }

      if (!invoice) {
        throw new Error("Invoice not found");
      }
    } catch (err) {
      if (!invoice) setError(err?.message || "Failed to load invoice");
    } finally {
      setLoading(false);
    }
  }, [id, obtainToken]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  useEffect(() => {
    if (searchParams?.get("print") === "1" && !loading && invoice) {
      const t = setTimeout(() => window.print(), 300);
      return () => clearTimeout(t);
    }
  }, [searchParams, loading, invoice]);

  async function handleStatusChange(nextStatus) {
    if (!invoice?.id) return;
    const prev = invoice.status;
    setInvoice((cur) => (cur ? { ...cur, status: nextStatus } : cur));
    try {
      const token = await obtainToken();
      if (!token) {
        toast.error("Sign in required to update status");
        setInvoice((cur) => (cur ? { ...cur, status: prev } : cur));
        return;
      }
      const res = await fetch(
        `${API_BASE}/api/invoices/${encodeURIComponent(invoice.id)}`,
        {
          method: "PUT",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({ status: nextStatus }),
        }
      );
      if (!res.ok) throw new Error("Failed to update status");
      toast.success("Status updated", `Marked as ${nextStatus}`);
    } catch (err) {
      setInvoice((cur) => (cur ? { ...cur, status: prev } : cur));
      toast.error(err?.message || "Could not update status");
    }
  }

  async function handleDuplicate() {
    if (!invoice) return;
    try {
      const token = await obtainToken();
      if (!token) {
        toast.error("Sign in required");
        return;
      }
      const newNumber = `INV-${Math.floor(1000 + Math.random() * 9000)}`;
      const res = await fetch(`${API_BASE}/api/invoices`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          ...invoice,
          _id: undefined,
          id: undefined,
          invoiceNumber: newNumber,
          status: "draft",
        }),
      });
      if (!res.ok) throw new Error("Failed to duplicate");
      const j = await res.json().catch(() => null);
      const saved = j?.data || j;
      toast.success("Invoice duplicated", saved?.invoiceNumber || newNumber);
      router.push(`/app/invoices/${saved?._id || saved?.invoiceNumber || newNumber}/edit`);
    } catch (err) {
      toast.error(err?.message || "Could not duplicate invoice");
    }
  }

  const editHref = `/app/invoices/${invoice?.invoiceNumber || id}/edit`;

  return (
    <div className="space-y-6">
      {/* Action Bar */}
      <div className="no-print flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
        <div className="flex items-center gap-2">
          <Button
            variant="ghost"
            size="sm"
            onClick={() => router.push("/app/invoices")}
          >
            <ArrowLeft className="h-4 w-4" strokeWidth={1.75} />
            Invoices
          </Button>
          {invoice && (
            <span className="text-sm font-semibold text-slate-900 tabular-nums">
              {invoice.invoiceNumber || invoice.id}
            </span>
          )}
        </div>

        {invoice && (
          <div className="flex flex-wrap items-center gap-2">
            <div className="w-36">
              <Select
                size="sm"
                ariaLabel="Invoice status"
                value={invoice.status || "draft"}
                onChange={handleStatusChange}
                options={STATUS_OPTIONS}
              />
            </div>

            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                setNavState(invoice.id, invoice);
                router.push(editHref);
              }}
            >
              <Edit3 className="h-4 w-4" strokeWidth={1.75} />
              Edit Invoice
            </Button>

            <Button
              variant="primary"
              size="sm"
              onClick={() => window.print()}
            >
              <Printer className="h-4 w-4" strokeWidth={1.75} />
              Print / Save as PDF
            </Button>

            <DropdownMenu
              align="right"
              trigger={
                <Button variant="outline" size="sm" aria-label="More actions">
                  <MoreVertical className="h-4 w-4" strokeWidth={1.75} />
                </Button>
              }
              items={[
                ...(invoice.status !== "paid"
                  ? [
                      {
                        label: "Mark as paid",
                        icon: CheckCircle2,
                        onClick: () => handleStatusChange("paid"),
                      },
                    ]
                  : []),
                {
                  label: "Duplicate",
                  icon: Copy,
                  onClick: handleDuplicate,
                },
              ]}
            />
          </div>
        )}
      </div>

      {/* Canvas */}
      {loading ? (
        <div className="mx-auto max-w-[794px] rounded-xl border border-slate-200 bg-white p-10 space-y-6">
          <div className="flex justify-between">
            <Skeleton className="h-10 w-40" />
            <Skeleton className="h-10 w-32" />
          </div>
          <Skeleton className="h-24 w-full" />
          <Skeleton className="h-48 w-full" />
        </div>
      ) : error ? (
        <div className="mx-auto max-w-md rounded-xl border border-rose-200 bg-rose-50 p-6 text-center space-y-3">
          <p className="text-sm font-medium text-rose-800">{error}</p>
          <Button variant="outline" size="sm" onClick={loadData}>
            Retry
          </Button>
        </div>
      ) : (
        <div className="rounded-xl bg-slate-100/80 p-3 sm:p-8 print:bg-white print:p-0">
          <InvoicePaper
            invoice={invoice}
            editHref={editHref}
            thankYouNote={thankYouNote}
            onThankYouChange={setThankYouNote}
            editableFooter
          />
        </div>
      )}
    </div>
  );
}
