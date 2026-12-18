"use client";

import React, { useEffect, useState, useCallback, useRef } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import {
  ArrowLeft,
  Building2,
  Eye,
  FileText,
  Image as ImageIcon,
  Layers,
  Plus,
  Receipt,
  Save,
  Trash2,
  User,
} from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { getNavState, setNavState } from "@/lib/navState";
import { CURRENCIES, STATUS_OPTIONS, toISODate } from "@/lib/formatters";
import PageHeader from "@/components/ui/PageHeader";
import Button from "@/components/ui/Button";
import FormField from "@/components/ui/FormField";
import Select from "@/components/ui/Select";
import DatePicker from "@/components/ui/DatePicker";
import FileDropzone from "@/components/ui/FileDropzone";
import MoneyText from "@/components/ui/MoneyText";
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

function readJSON(key, fallback = null) {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw);
  } catch {
    return fallback;
  }
}

function writeJSON(key, val) {
  try {
    localStorage.setItem(key, JSON.stringify(val));
  } catch {}
}

function getStoredInvoices() {
  return readJSON("invoices_v1", []) || [];
}

function saveStoredInvoices(arr) {
  writeJSON("invoices_v1", arr);
}

function uid() {
  try {
    if (typeof crypto !== "undefined" && crypto.randomUUID)
      return crypto.randomUUID();
  } catch {}
  return Math.random().toString(36).slice(2, 9);
}

function computeTotals(items = [], taxPercent = 0, discountPercent = 0) {
  const safe = Array.isArray(items) ? items.filter(Boolean) : [];
  const subtotal = safe.reduce(
    (s, it) => s + Number(it.qty || 0) * Number(it.unitPrice || 0),
    0
  );
  const discount = (subtotal * Number(discountPercent || 0)) / 100;
  const taxable = Math.max(0, subtotal - discount);
  const tax = (taxable * Number(taxPercent || 0)) / 100;
  const total = taxable + tax;
  return { subtotal, discount, tax, total };
}

function addDaysISO(baseISO, days) {
  const raw = baseISO || toISODate(new Date());
  const match = raw.match(/^(\d{4})-(\d{2})-(\d{2})/);
  const d = match
    ? new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]))
    : new Date();
  d.setDate(d.getDate() + days);
  return toISODate(d);
}

function CardHeader({ icon: Icon, title, right }) {
  return (
    <div className="flex items-center justify-between gap-3 pb-4 mb-4 border-b border-slate-100">
      <div className="flex items-center gap-2.5 min-w-0">
        <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-blue-50 text-blue-600">
          <Icon className="h-4 w-4" strokeWidth={1.75} />
        </div>
        <h2 className="text-base font-semibold text-slate-900 truncate">
          {title}
        </h2>
      </div>
      {right}
    </div>
  );
}

const INPUT_CLASS =
  "h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm text-slate-900 placeholder:text-slate-400 shadow-sm transition-colors focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20";

export default function CreateInvoice() {
  const router = useRouter();
  const { id } = useParams();
  const invoiceFromState = id ? getNavState(id) : null;
  const isEditing = Boolean(id && id !== "new");

  const { getToken, isSignedIn } = useAuth();
  const toast = useToast();

  const obtainToken = useCallback(async () => {
    if (typeof getToken !== "function") return null;
    try {
      let token = await getToken({ template: "default" }).catch(() => null);
      if (!token) {
        token = await getToken({ forceRefresh: true }).catch(() => null);
      }
      return token;
    } catch {
      return null;
    }
  }, [getToken]);

  function buildDefaultInvoice() {
    const localId = uid();
    return {
      id: localId,
      invoiceNumber: "",
      issueDate: toISODate(new Date()),
      dueDate: "",
      fromBusinessName: "",
      fromEmail: "",
      fromAddress: "",
      fromPhone: "",
      fromTaxId: "",
      client: { name: "", email: "", address: "", phone: "" },
      items: [{ id: uid(), description: "Service / Item", qty: 1, unitPrice: 0 }],
      currency: "USD",
      status: "draft",
      stampDataUrl: null,
      signatureDataUrl: null,
      logoDataUrl: null,
      signatureName: "",
      signatureTitle: "",
      taxPercent: undefined,
      discountPercent: 0,
      notes: "",
    };
  }

  const [invoice, setInvoice] = useState(() => buildDefaultInvoice());
  const [items, setItems] = useState(invoice.items || []);
  const [loading, setLoading] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [lastSavedAt, setLastSavedAt] = useState(null);
  const [errors, setErrors] = useState({});
  const itemDescRefs = useRef([]);

  const markDirty = () => {
    setDirty(true);
  };

  useEffect(() => {
    const onBeforeUnload = (e) => {
      if (!dirty) return;
      e.preventDefault();
      e.returnValue = "";
    };
    window.addEventListener("beforeunload", onBeforeUnload);
    return () => window.removeEventListener("beforeunload", onBeforeUnload);
  }, [dirty]);

  function updateInvoiceField(field, value) {
    markDirty();
    setInvoice((inv) => (inv ? { ...inv, [field]: value } : inv));
    if (errors[field]) {
      setErrors((prev) => ({ ...prev, [field]: "" }));
    }
  }

  function updateClient(field, value) {
    markDirty();
    setInvoice((inv) =>
      inv ? { ...inv, client: { ...(inv.client || {}), [field]: value } } : inv
    );
  }

  function updateItem(idx, key, value) {
    markDirty();
    setItems((arr) => {
      const copy = arr.slice();
      const it = { ...(copy[idx] || {}) };
      if (key === "description") {
        it.description = value;
      } else {
        const str = String(value ?? "");
        if (str !== "" && !/^\d*\.?\d*$/.test(str)) {
          return arr;
        }
        it[key] = str;
      }
      copy[idx] = it;
      setInvoice((inv) => (inv ? { ...inv, items: copy } : inv));
      return copy;
    });
  }

  function addItem(focusNew = false) {
    markDirty();
    const it = { id: uid(), description: "", qty: 1, unitPrice: 0 };
    setItems((arr) => {
      const next = [...arr, it];
      setInvoice((inv) => (inv ? { ...inv, items: next } : inv));
      if (focusNew) {
        setTimeout(() => {
          itemDescRefs.current[next.length - 1]?.focus();
        }, 20);
      }
      return next;
    });
  }

  function removeItem(idx) {
    if (items.length <= 1) return;
    markDirty();
    setItems((arr) => {
      const next = arr.filter((_, i) => i !== idx);
      setInvoice((inv) => (inv ? { ...inv, items: next } : inv));
      return next;
    });
  }

  function handleImageUpload(file, kind = "logo") {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = ({ target }) => {
      const dataUrl = target?.result;
      if (!dataUrl) return;
      markDirty();
      setInvoice((inv) =>
        inv
          ? {
              ...inv,
              [`${kind}DataUrl`]: dataUrl,
            }
          : inv
      );
    };
    reader.readAsDataURL(file);
  }

  function removeImage(kind = "logo") {
    markDirty();
    setInvoice((inv) => (inv ? { ...inv, [`${kind}DataUrl`]: null } : inv));
  }

  // Prefill from business profile
  useEffect(() => {
    let mounted = true;
    async function fetchBusinessProfile() {
      try {
        const token = await obtainToken();
        if (!token) return;
        const res = await fetch(`${API_BASE}/api/businessProfile/me`, {
          method: "GET",
          headers: {
            Authorization: `Bearer ${token}`,
            Accept: "application/json",
          },
        });
        if (!res.ok) return;
        const json = await res.json().catch(() => null);
        const data = json?.data || json || null;
        if (!data || !mounted) return;

        setInvoice((prev) => {
          if (!prev) return prev;
          return {
            ...prev,
            fromBusinessName: prev.fromBusinessName?.trim()
              ? prev.fromBusinessName
              : data.businessName ?? "",
            fromEmail: prev.fromEmail?.trim() ? prev.fromEmail : data.email ?? "",
            fromAddress: prev.fromAddress?.trim()
              ? prev.fromAddress
              : data.address ?? "",
            fromPhone: prev.fromPhone?.trim() ? prev.fromPhone : data.phone ?? "",
            fromTaxId: prev.fromTaxId?.trim()
              ? prev.fromTaxId
              : data.taxId ?? data.gst ?? "",
            logoDataUrl: prev.logoDataUrl || resolveImageUrl(data.logoUrl) || null,
            stampDataUrl: prev.stampDataUrl || resolveImageUrl(data.stampUrl) || null,
            signatureDataUrl:
              prev.signatureDataUrl || resolveImageUrl(data.signatureUrl) || null,
            signatureName: prev.signatureName || data.signatureOwnerName || "",
            signatureTitle: prev.signatureTitle || data.signatureOwnerTitle || "",
            taxPercent:
              prev.taxPercent !== undefined && prev.taxPercent !== null
                ? prev.taxPercent
                : Number(data.defaultTaxPercent ?? 0),
          };
        });
      } catch (err) {
        console.warn("Failed to fetch business profile:", err);
      }
    }
    fetchBusinessProfile();
    return () => {
      mounted = false;
    };
  }, [isSignedIn, obtainToken]);

  // Load invoice when editing
  useEffect(() => {
    let mounted = true;
    async function prepare() {
      if (invoiceFromState) {
        const base = { ...buildDefaultInvoice(), ...invoiceFromState };
        base.logoDataUrl =
          resolveImageUrl(base.logoDataUrl ?? base.logoUrl ?? base.logo) || null;
        base.stampDataUrl =
          resolveImageUrl(base.stampDataUrl ?? base.stampUrl ?? base.stamp) || null;
        base.signatureDataUrl =
          resolveImageUrl(
            base.signatureDataUrl ?? base.signatureUrl ?? base.signature
          ) || null;
        base.taxPercent = Number(base.taxPercent ?? 0);
        base.status = String(base.status || "draft").toLowerCase();
        setInvoice(base);
        setItems(Array.isArray(base.items) && base.items.length ? base.items : buildDefaultInvoice().items);
        setDirty(false);
        return;
      }

      if (isEditing && id) {
        try {
          const token = await obtainToken();
          const headers = { Accept: "application/json" };
          if (token) headers.Authorization = `Bearer ${token}`;
          const res = await fetch(
            `${API_BASE}/api/invoices/${encodeURIComponent(id)}`,
            { method: "GET", headers }
          );
          if (res.ok) {
            const json = await res.json().catch(() => null);
            const data = json?.data || json || null;
            if (data && mounted) {
              const merged = {
                ...buildDefaultInvoice(),
                ...data,
                id: data._id ?? data.id ?? id,
                taxPercent: Number(data.taxPercent ?? 0),
                status: String(data.status || "draft").toLowerCase(),
                logoDataUrl:
                  resolveImageUrl(data.logoDataUrl ?? data.logoUrl ?? data.logo) || null,
                stampDataUrl:
                  resolveImageUrl(data.stampDataUrl ?? data.stampUrl ?? data.stamp) || null,
                signatureDataUrl:
                  resolveImageUrl(
                    data.signatureDataUrl ?? data.signatureUrl ?? data.signature
                  ) || null,
              };
              setInvoice(merged);
              setItems(Array.isArray(merged.items) && merged.items.length ? merged.items : buildDefaultInvoice().items);
              setDirty(false);
              return;
            }
          }
        } catch (err) {
          console.warn("Fetch invoice error:", err);
        }

        const localMatch = getStoredInvoices().find(
          (x) => x && (x.id === id || x._id === id || x.invoiceNumber === id)
        );
        if (localMatch && mounted) {
          setInvoice({
            ...buildDefaultInvoice(),
            ...localMatch,
            taxPercent: Number(localMatch.taxPercent ?? 0),
          });
          setItems(localMatch.items || buildDefaultInvoice().items);
          setDirty(false);
        }
      }
    }
    prepare();
    return () => {
      mounted = false;
    };
  }, [id, isEditing, obtainToken]);

  const generateUniqueInvoiceNumber = useCallback(async () => {
    const today = new Date();
    const ymd = `${today.getFullYear()}${String(today.getMonth() + 1).padStart(
      2,
      "0"
    )}${String(today.getDate()).padStart(2, "0")}`;
    return `INV-${ymd}-${Math.floor(1000 + Math.random() * 9000)}`;
  }, []);

  useEffect(() => {
    let mounted = true;
    async function initNum() {
      if (!isEditing && invoice && !invoice.invoiceNumber) {
        const gen = await generateUniqueInvoiceNumber();
        if (mounted) {
          setInvoice((inv) =>
            inv && !inv.invoiceNumber ? { ...inv, invoiceNumber: gen } : inv
          );
        }
      }
    }
    initNum();
    return () => {
      mounted = false;
    };
  }, [isEditing, invoice?.invoiceNumber, generateUniqueInvoiceNumber]);

  const effectiveTaxPercent = Number(invoice?.taxPercent ?? 0);
  const effectiveDiscountPercent = Number(invoice?.discountPercent ?? 0);
  const totals = computeTotals(items, effectiveTaxPercent, effectiveDiscountPercent);

  function validateForm() {
    const nextErrors = {};
    if (invoice?.dueDate && invoice?.issueDate && invoice.dueDate < invoice.issueDate) {
      nextErrors.dueDate = "Due date must be on or after the issue date.";
    }
    const validItems = (items || []).filter(
      (it) => String(it?.description || "").trim().length > 0
    );
    if (validItems.length === 0) {
      nextErrors.items = "Add at least one item with a description.";
    }
    setErrors(nextErrors);
    return Object.keys(nextErrors).length === 0;
  }

  async function handleSave(overrideStatus = null) {
    if (!invoice) return;
    if (!validateForm()) {
      toast.error("Please fix validation errors before saving.");
      return;
    }

    setLoading(true);
    try {
      const normalizedItems = (items || []).map((it) => ({
        ...it,
        qty: Math.max(1, Number(it.qty || 1)),
        unitPrice: Number(it.unitPrice || 0),
      }));
      const computed = computeTotals(
        normalizedItems,
        effectiveTaxPercent,
        effectiveDiscountPercent
      );

      const prepared = {
        issueDate: invoice.issueDate || toISODate(new Date()),
        dueDate: invoice.dueDate || "",
        fromBusinessName: invoice.fromBusinessName || "",
        fromEmail: invoice.fromEmail || "",
        fromAddress: invoice.fromAddress || "",
        fromPhone: invoice.fromPhone || "",
        fromTaxId: invoice.fromTaxId || "",
        client: invoice.client || {},
        items: normalizedItems,
        currency: invoice.currency || "USD",
        status: overrideStatus || invoice.status || "draft",
        taxPercent: effectiveTaxPercent,
        discountPercent: effectiveDiscountPercent,
        subtotal: computed.subtotal,
        tax: computed.tax,
        total: computed.total,
        logoDataUrl: invoice.logoDataUrl || null,
        stampDataUrl: invoice.stampDataUrl || null,
        signatureDataUrl: invoice.signatureDataUrl || null,
        signatureName: invoice.signatureName || "",
        signatureTitle: invoice.signatureTitle || "",
        notes: invoice.notes || "",
        localId: invoice.id,
      };

      if (invoice.invoiceNumber && String(invoice.invoiceNumber).trim()) {
        prepared.invoiceNumber = String(invoice.invoiceNumber).trim();
      }

      const endpoint =
        isEditing && invoice.id
          ? `${API_BASE}/api/invoices/${encodeURIComponent(invoice.id)}`
          : `${API_BASE}/api/invoices`;
      const method = isEditing && invoice.id ? "PUT" : "POST";

      const token = await obtainToken();
      const headers = { "Content-Type": "application/json" };
      if (token) headers.Authorization = `Bearer ${token}`;

      const res = await fetch(endpoint, {
        method,
        headers,
        body: JSON.stringify(prepared),
      });

      const json = await res.json().catch(() => null);
      if (res.status === 409) {
        throw new Error(json?.message || "Invoice number already exists.");
      }
      if (!res.ok) {
        throw new Error(json?.message || `Save failed (${res.status})`);
      }

      const saved = json?.data || json || null;
      const savedId = saved?._id ?? saved?.id ?? invoice.id;
      const merged = {
        ...prepared,
        id: savedId,
        invoiceNumber:
          saved?.invoiceNumber ?? prepared.invoiceNumber ?? invoice.invoiceNumber,
        taxPercent: Number(saved?.taxPercent ?? prepared.taxPercent),
        subtotal: saved?.subtotal ?? prepared.subtotal,
        tax: saved?.tax ?? prepared.tax,
        total: saved?.total ?? prepared.total,
      };

      setInvoice((inv) => ({ ...inv, ...merged }));
      setItems(Array.isArray(saved?.items) ? saved.items : normalizedItems);
      setDirty(false);
      setLastSavedAt(new Date());

      const all = getStoredInvoices();
      const idx = all.findIndex(
        (x) =>
          x &&
          (x.id === invoice.id ||
            x._id === invoice.id ||
            x.invoiceNumber === invoice.invoiceNumber)
      );
      if (idx >= 0) all[idx] = merged;
      else all.unshift(merged);
      saveStoredInvoices(all);

      toast.success(
        overrideStatus === "draft"
          ? "Draft saved"
          : isEditing
          ? "Invoice updated"
          : "Invoice created",
        merged.invoiceNumber
      );

      if (!overrideStatus) {
        router.push("/app/invoices");
      }
    } catch (err) {
      toast.error(err?.message || "Failed to save invoice");
    } finally {
      setLoading(false);
    }
  }

  function handlePreview() {
    const normalizedItems = (items || []).map((it) => ({
      ...it,
      qty: Math.max(1, Number(it.qty || 1)),
      unitPrice: Number(it.unitPrice || 0),
    }));
    const prepared = {
      ...invoice,
      items: normalizedItems,
      taxPercent: effectiveTaxPercent,
      discountPercent: effectiveDiscountPercent,
      subtotal: totals.subtotal,
      tax: totals.tax,
      total: totals.total,
    };
    setNavState(invoice.id, prepared);
    router.push(`/app/invoices/${invoice.id}/preview`);
  }

  const currencyOptions = CURRENCIES.map((c) => ({
    value: c.code,
    label: `${c.code} — ${c.name}`,
    sublabel: c.symbol,
  }));

  const duePresets = [
    { label: "Due on receipt", getValue: () => addDaysISO(invoice?.issueDate, 0) },
    { label: "Net 7", getValue: () => addDaysISO(invoice?.issueDate, 7) },
    { label: "Net 15", getValue: () => addDaysISO(invoice?.issueDate, 15) },
    { label: "Net 30", getValue: () => addDaysISO(invoice?.issueDate, 30) },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title={isEditing ? "Edit Invoice" : "Create Invoice"}
        subtitle="Fill in client, line items, and tax details. Totals calculate automatically."
      />

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left 2/3 Form Column */}
        <div className="lg:col-span-8 space-y-6">
          {/* Invoice Details */}
          <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
            <CardHeader icon={FileText} title="Invoice Details" />
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <FormField
                label="Invoice Number"
                htmlFor="invoice-number"
                hint="Auto-generated. You can customize it."
              >
                <input
                  id="invoice-number"
                  type="text"
                  value={invoice?.invoiceNumber || ""}
                  onChange={(e) => updateInvoiceField("invoiceNumber", e.target.value)}
                  placeholder="INV-20261218-1001"
                  className={INPUT_CLASS}
                />
              </FormField>

              <FormField label="Currency" htmlFor="invoice-currency">
                <Select
                  id="invoice-currency"
                  searchable
                  searchPlaceholder="Search currency..."
                  value={invoice?.currency || "USD"}
                  onChange={(val) => updateInvoiceField("currency", val)}
                  options={currencyOptions}
                />
              </FormField>

              <FormField label="Issue Date" htmlFor="issue-date">
                <DatePicker
                  id="issue-date"
                  value={invoice?.issueDate || ""}
                  onChange={(val) => updateInvoiceField("issueDate", val)}
                />
              </FormField>

              <FormField
                label="Due Date"
                htmlFor="due-date"
                error={errors.dueDate}
              >
                <DatePicker
                  id="due-date"
                  value={invoice?.dueDate || ""}
                  onChange={(val) => updateInvoiceField("dueDate", val)}
                  minDate={invoice?.issueDate || undefined}
                  presets={duePresets}
                  clearable
                  placeholder="Select due date"
                />
              </FormField>

              <div className="sm:col-span-2">
                <FormField label="Status">
                  <div className="inline-flex flex-wrap gap-1.5 rounded-lg border border-slate-200 bg-slate-50 p-1">
                    {STATUS_OPTIONS.map((opt) => {
                      const active =
                        String(invoice?.status || "draft").toLowerCase() ===
                        opt.value;
                      return (
                        <button
                          key={opt.value}
                          type="button"
                          onClick={() => updateInvoiceField("status", opt.value)}
                          className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
                            active
                              ? "bg-white text-slate-900 shadow-sm"
                              : "text-slate-600 hover:text-slate-900"
                          }`}
                        >
                          <span className={`h-2 w-2 rounded-full ${opt.dotClass}`} />
                          {opt.label}
                        </button>
                      );
                    })}
                  </div>
                </FormField>
              </div>
            </div>
          </section>

          {/* Bill From & Bill To */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
              <CardHeader
                icon={Building2}
                title="Bill From"
                right={
                  <Link
                    href="/app/business"
                    className="text-xs font-medium text-blue-600 hover:text-blue-700"
                  >
                    Edit in Business Profile
                  </Link>
                }
              />
              <div className="space-y-4">
                <FormField label="Business Name" htmlFor="from-business">
                  <input
                    id="from-business"
                    type="text"
                    value={invoice?.fromBusinessName || ""}
                    onChange={(e) =>
                      updateInvoiceField("fromBusinessName", e.target.value)
                    }
                    placeholder="Your company name"
                    className={INPUT_CLASS}
                  />
                </FormField>
                <FormField label="Email" htmlFor="from-email">
                  <input
                    id="from-email"
                    type="email"
                    value={invoice?.fromEmail || ""}
                    onChange={(e) => updateInvoiceField("fromEmail", e.target.value)}
                    placeholder="billing@company.com"
                    className={INPUT_CLASS}
                  />
                </FormField>
                <FormField label="Phone" htmlFor="from-phone">
                  <input
                    id="from-phone"
                    type="text"
                    value={invoice?.fromPhone || ""}
                    onChange={(e) => updateInvoiceField("fromPhone", e.target.value)}
                    placeholder="+1 555 010 9999"
                    className={INPUT_CLASS}
                  />
                </FormField>
                <FormField label="Address" htmlFor="from-address">
                  <input
                    id="from-address"
                    type="text"
                    value={invoice?.fromAddress || ""}
                    onChange={(e) =>
                      updateInvoiceField("fromAddress", e.target.value)
                    }
                    placeholder="Street, city, country"
                    className={INPUT_CLASS}
                  />
                </FormField>
                <FormField label="Tax ID" htmlFor="from-tax">
                  <input
                    id="from-tax"
                    type="text"
                    value={invoice?.fromTaxId || ""}
                    onChange={(e) => updateInvoiceField("fromTaxId", e.target.value)}
                    placeholder="Tax / VAT / NTN number (optional)"
                    className={INPUT_CLASS}
                  />
                </FormField>
              </div>
            </section>

            <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
              <CardHeader icon={User} title="Bill To (Client)" />
              <div className="space-y-4">
                <FormField label="Client Name" htmlFor="client-name">
                  <input
                    id="client-name"
                    type="text"
                    value={invoice?.client?.name || ""}
                    onChange={(e) => updateClient("name", e.target.value)}
                    placeholder="Client or company name"
                    className={INPUT_CLASS}
                  />
                </FormField>
                <FormField label="Client Email" htmlFor="client-email">
                  <input
                    id="client-email"
                    type="email"
                    value={invoice?.client?.email || ""}
                    onChange={(e) => updateClient("email", e.target.value)}
                    placeholder="client@example.com"
                    className={INPUT_CLASS}
                  />
                </FormField>
                <FormField label="Client Phone" htmlFor="client-phone">
                  <input
                    id="client-phone"
                    type="text"
                    value={invoice?.client?.phone || ""}
                    onChange={(e) => updateClient("phone", e.target.value)}
                    placeholder="+1 555 019 2834"
                    className={INPUT_CLASS}
                  />
                </FormField>
                <FormField label="Client Address" htmlFor="client-address">
                  <input
                    id="client-address"
                    type="text"
                    value={invoice?.client?.address || ""}
                    onChange={(e) => updateClient("address", e.target.value)}
                    placeholder="Street, city, country"
                    className={INPUT_CLASS}
                  />
                </FormField>
              </div>
            </section>
          </div>

          {/* Items & Services */}
          <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
            <CardHeader icon={Layers} title="Items & Services" />

            {errors.items && (
              <p className="mb-3 text-xs text-rose-600" role="alert">
                {errors.items}
              </p>
            )}

            <div className="hidden sm:grid sm:grid-cols-12 gap-3 pb-2 mb-2 border-b border-slate-100 text-xs font-medium text-slate-500 uppercase tracking-wider">
              <div className="sm:col-span-5">Description</div>
              <div className="sm:col-span-2 text-right">Qty</div>
              <div className="sm:col-span-2 text-right">Unit price</div>
              <div className="sm:col-span-2 text-right">Amount</div>
              <div className="sm:col-span-1" />
            </div>

            <div className="space-y-3">
              {items.map((it, idx) => {
                const lineTotal =
                  Number(it?.qty || 0) * Number(it?.unitPrice || 0);
                return (
                  <div
                    key={it.id || idx}
                    className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-center rounded-lg border border-slate-100 sm:border-0 p-3 sm:p-0"
                  >
                    <div className="sm:col-span-5">
                      <label className="sm:hidden block text-xs font-medium text-slate-500 mb-1">
                        Description
                      </label>
                      <input
                        ref={(el) => {
                          itemDescRefs.current[idx] = el;
                        }}
                        type="text"
                        value={it?.description ?? ""}
                        onChange={(e) =>
                          updateItem(idx, "description", e.target.value)
                        }
                        onKeyDown={(e) => {
                          if (e.key === "Enter") {
                            e.preventDefault();
                            addItem(true);
                          }
                        }}
                        placeholder="Item or service description"
                        className={INPUT_CLASS}
                      />
                    </div>

                    <div className="grid grid-cols-2 sm:contents gap-3">
                      <div className="sm:col-span-2">
                        <label className="sm:hidden block text-xs font-medium text-slate-500 mb-1">
                          Qty
                        </label>
                        <input
                          type="text"
                          inputMode="decimal"
                          value={String(it?.qty ?? "")}
                          onChange={(e) => updateItem(idx, "qty", e.target.value)}
                          onBlur={() => {
                            if (!it?.qty || Number(it.qty) < 1) {
                              updateItem(idx, "qty", "1");
                            }
                          }}
                          className={`${INPUT_CLASS} text-right tabular-nums`}
                        />
                      </div>

                      <div className="sm:col-span-2">
                        <label className="sm:hidden block text-xs font-medium text-slate-500 mb-1">
                          Unit price
                        </label>
                        <input
                          type="text"
                          inputMode="decimal"
                          value={String(it?.unitPrice ?? "")}
                          onChange={(e) =>
                            updateItem(idx, "unitPrice", e.target.value)
                          }
                          placeholder="0.00"
                          className={`${INPUT_CLASS} text-right tabular-nums`}
                        />
                      </div>
                    </div>

                    <div className="flex items-center justify-between sm:contents">
                      <div className="sm:col-span-2 text-right text-sm font-medium text-slate-900">
                        <MoneyText
                          amount={lineTotal}
                          currency={invoice?.currency || "USD"}
                        />
                      </div>

                      <div className="sm:col-span-1 flex justify-end">
                        <button
                          type="button"
                          disabled={items.length <= 1}
                          onClick={() => removeItem(idx)}
                          aria-label={`Remove item ${idx + 1}`}
                          className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-slate-400 hover:bg-rose-50 hover:text-rose-600 disabled:opacity-30 disabled:pointer-events-none transition-colors"
                        >
                          <Trash2 className="h-4 w-4" strokeWidth={1.75} />
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>

            <button
              type="button"
              onClick={() => addItem(true)}
              className="mt-4 flex w-full items-center justify-center gap-2 rounded-lg border border-dashed border-slate-300 py-2.5 text-sm font-medium text-slate-600 hover:border-blue-400 hover:bg-blue-50/40 hover:text-blue-700 transition-colors"
            >
              <Plus className="h-4 w-4" strokeWidth={1.75} />
              Add item
            </button>
          </section>

          {/* Branding Assets & Notes */}
          <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm space-y-6">
            <div>
              <CardHeader icon={ImageIcon} title="Logo, Stamp & Signature" />
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <FileDropzone
                  label="Company Logo"
                  value={invoice?.logoDataUrl}
                  onFileSelect={(f) => handleImageUpload(f, "logo")}
                  onRemove={() => removeImage("logo")}
                />
                <FileDropzone
                  label="Company Stamp"
                  value={invoice?.stampDataUrl}
                  onFileSelect={(f) => handleImageUpload(f, "stamp")}
                  onRemove={() => removeImage("stamp")}
                />
                <FileDropzone
                  label="Signature"
                  value={invoice?.signatureDataUrl}
                  onFileSelect={(f) => handleImageUpload(f, "signature")}
                  onRemove={() => removeImage("signature")}
                />
              </div>
              <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 gap-4">
                <FormField label="Signature Name" htmlFor="sig-name">
                  <input
                    id="sig-name"
                    type="text"
                    value={invoice?.signatureName || ""}
                    onChange={(e) =>
                      updateInvoiceField("signatureName", e.target.value)
                    }
                    placeholder="Authorized signer"
                    className={INPUT_CLASS}
                  />
                </FormField>
                <FormField label="Signature Title" htmlFor="sig-title">
                  <input
                    id="sig-title"
                    type="text"
                    value={invoice?.signatureTitle || ""}
                    onChange={(e) =>
                      updateInvoiceField("signatureTitle", e.target.value)
                    }
                    placeholder="e.g. Managing Director"
                    className={INPUT_CLASS}
                  />
                </FormField>
              </div>
            </div>

            <FormField label="Notes / Payment Instructions" htmlFor="invoice-notes">
              <textarea
                id="invoice-notes"
                rows={3}
                value={invoice?.notes || ""}
                onChange={(e) => updateInvoiceField("notes", e.target.value)}
                placeholder="Thank you for your business. Bank details or payment terms..."
                className="w-full rounded-lg border border-slate-200 bg-white p-3 text-sm text-slate-900 placeholder:text-slate-400 shadow-sm focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
              />
            </FormField>
          </section>
        </div>

        {/* Right 1/3 Sticky Summary Column */}
        <aside className="lg:col-span-4 lg:sticky lg:top-20 space-y-6">
          <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
            <CardHeader icon={Receipt} title="Summary & Tax" />

            <div className="space-y-4">
              <FormField label="Tax Rate" htmlFor="tax-percent">
                <div className="relative">
                  <input
                    id="tax-percent"
                    type="number"
                    min={0}
                    max={100}
                    step="0.01"
                    value={invoice?.taxPercent ?? 0}
                    onChange={(e) =>
                      updateInvoiceField("taxPercent", Number(e.target.value || 0))
                    }
                    className={`${INPUT_CLASS} pr-9 text-left tabular-nums`}
                  />
                  <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-sm text-slate-400">
                    %
                  </span>
                </div>
              </FormField>

              <FormField label="Discount (optional)" htmlFor="discount-percent">
                <div className="relative">
                  <input
                    id="discount-percent"
                    type="number"
                    min={0}
                    max={100}
                    step="0.01"
                    value={invoice?.discountPercent ?? 0}
                    onChange={(e) =>
                      updateInvoiceField(
                        "discountPercent",
                        Number(e.target.value || 0)
                      )
                    }
                    className={`${INPUT_CLASS} pr-9 text-left tabular-nums`}
                  />
                  <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-sm text-slate-400">
                    %
                  </span>
                </div>
              </FormField>

              <div className="border-t border-slate-100 pt-4 space-y-2.5 text-sm">
                <div className="flex items-center justify-between text-slate-600">
                  <span>Subtotal</span>
                  <MoneyText
                    amount={totals.subtotal}
                    currency={invoice?.currency || "USD"}
                    className="font-medium text-slate-900"
                  />
                </div>
                {totals.discount > 0 && (
                  <div className="flex items-center justify-between text-slate-600">
                    <span>Discount ({effectiveDiscountPercent}%)</span>
                    <span className="tabular-nums text-emerald-600">
                      -<MoneyText amount={totals.discount} currency={invoice?.currency || "USD"} />
                    </span>
                  </div>
                )}
                <div className="flex items-center justify-between text-slate-600">
                  <span>Tax ({effectiveTaxPercent}%)</span>
                  <MoneyText
                    amount={totals.tax}
                    currency={invoice?.currency || "USD"}
                    className="font-medium text-slate-900"
                  />
                </div>
                <div className="flex items-center justify-between border-t border-slate-200 pt-3">
                  <span className="text-base font-semibold text-slate-900">
                    Total
                  </span>
                  <MoneyText
                    amount={totals.total}
                    currency={invoice?.currency || "USD"}
                    className="text-xl font-semibold text-blue-600"
                  />
                </div>
              </div>
            </div>
          </section>
        </aside>
      </div>

      {/* Sticky Bottom Action Bar */}
      <div className="no-print sticky bottom-0 z-20 -mx-4 sm:-mx-5 border-t border-slate-200 bg-white/95 backdrop-blur-sm px-4 sm:px-5 py-3">
        <div className="flex w-full flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <Button
              variant="ghost"
              size="sm"
              onClick={() => router.push("/app/invoices")}
            >
              <ArrowLeft className="h-4 w-4" strokeWidth={1.75} />
              Back
            </Button>
            <span className="text-xs text-slate-500 hidden sm:inline">
              {dirty
                ? "Unsaved changes"
                : lastSavedAt
                ? "Saved · just now"
                : "All changes saved"}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              loading={loading}
              onClick={() => handleSave("draft")}
            >
              Save draft
            </Button>
            <Button variant="outline" size="sm" onClick={handlePreview}>
              <Eye className="h-4 w-4" strokeWidth={1.75} />
              Preview
            </Button>
            <Button
              variant="primary"
              size="sm"
              loading={loading}
              onClick={() => handleSave()}
            >
              <Save className="h-4 w-4" strokeWidth={1.75} />
              {isEditing ? "Save changes" : "Save invoice"}
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
