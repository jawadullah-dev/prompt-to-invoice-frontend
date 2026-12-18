"use client";

import React, { useMemo, useState, useEffect, useCallback } from "react";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  ArrowUpDown,
  CheckCircle2,
  Clock,
  Copy,
  Download,
  Edit3,
  Eye,
  FileEdit,
  FileText,
  MoreVertical,
  Plus,
  RefreshCw,
  RotateCcw,
  Search,
  Sparkles,
  Trash2,
  User,
  X,
} from "lucide-react";
import StatusBadge from "@/components/StatusBadge";
import AiInvoiceModal from "@/components/AiInvoiceModal";
import { useAuth } from "@/context/AuthContext";
import { setNavState } from "@/lib/navState";
import { formatDate } from "@/lib/formatters";
import PageHeader from "@/components/ui/PageHeader";
import Button from "@/components/ui/Button";
import Select from "@/components/ui/Select";
import DateRangePicker from "@/components/ui/DateRangePicker";
import DropdownMenu from "@/components/ui/DropdownMenu";
import ConfirmDialog from "@/components/ui/ConfirmDialog";
import MoneyText from "@/components/ui/MoneyText";
import Skeleton from "@/components/ui/Skeleton";
import EmptyState from "@/components/ui/EmptyState";
import { useToast } from "@/components/ui/ToastProvider";

const API_BASE = (process.env.NEXT_PUBLIC_API_URL || "http://localhost:4000").replace(/\/+$/, "");

function makeCopyInvoiceNumber(baseId = "") {
  const clean = String(baseId || "INV").replace(/-COPY.*$/i, "");
  return `${clean}-COPY-${String(Date.now()).slice(-4)}`;
}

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

function normalizeInvoiceFromServer(inv = {}) {
  const id = inv.invoiceNumber || inv.id || inv._id || String(inv._id || "");
  const amount =
    inv.total ??
    inv.amount ??
    (inv.subtotal !== undefined ? inv.subtotal + (inv.tax ?? 0) : 0);
  const status = String(inv.status ?? inv.statusLabel ?? "draft").toLowerCase();
  const logo = resolveImageUrl(
    inv.logoDataUrl ?? inv.logoUrl ?? inv.logo ?? null
  );
  const stamp = resolveImageUrl(
    inv.stampDataUrl ?? inv.stampUrl ?? inv.stamp ?? null
  );
  const signature = resolveImageUrl(
    inv.signatureDataUrl ?? inv.signatureUrl ?? inv.signature ?? null
  );

  return {
    ...inv,
    id,
    amount: Number(amount || 0),
    status,
    logo,
    stamp,
    signature,
  };
}

function normalizeClient(raw) {
  if (!raw) return { name: "", email: "", address: "", phone: "" };
  if (typeof raw === "string")
    return { name: raw, email: "", address: "", phone: "" };
  if (typeof raw === "object") {
    return {
      name: raw.name ?? raw.company ?? raw.client ?? "",
      email: raw.email ?? raw.emailAddress ?? "",
      address: raw.address ?? "",
      phone: raw.phone ?? raw.contact ?? "",
    };
  }
  return { name: "", email: "", address: "", phone: "" };
}

const STATUS_FILTER_OPTIONS = [
  { value: "all", label: "All statuses" },
  { value: "draft", label: "Draft", dotClass: "bg-slate-400" },
  { value: "unpaid", label: "Unpaid", dotClass: "bg-amber-500" },
  { value: "paid", label: "Paid", dotClass: "bg-emerald-500" },
  { value: "overdue", label: "Overdue", dotClass: "bg-rose-500" },
];

const SORT_OPTIONS = [
  { value: "issueDate:desc", label: "Issue date · Newest first" },
  { value: "issueDate:asc", label: "Issue date · Oldest first" },
  { value: "dueDate:asc", label: "Due date · Soonest first" },
  { value: "client:asc", label: "Client · A to Z" },
  { value: "amount:desc", label: "Amount · High to low" },
  { value: "amount:asc", label: "Amount · Low to high" },
];

const SORT_LABELS = {
  "issueDate:desc": "Sorted by Issue date · Newest first",
  "issueDate:asc": "Sorted by Issue date · Oldest first",
  "dueDate:asc": "Sorted by Due date · Soonest first",
  "client:asc": "Sorted by Client · A to Z",
  "amount:desc": "Sorted by Amount · High to low",
  "amount:asc": "Sorted by Amount · Low to high",
};

function Pagination({ page, totalPages, onChange }) {
  const safeTotal = Math.max(1, totalPages);
  const pages = [];
  const start = Math.max(1, page - 2);
  const end = Math.min(safeTotal, start + 4);
  for (let i = start; i <= end; i++) pages.push(i);

  return (
    <div className="flex flex-wrap items-center gap-2">
      <span className="text-xs text-slate-500 mr-1 tabular-nums">
        Page {page} of {safeTotal}
      </span>
      <button
        type="button"
        onClick={() => onChange(Math.max(1, page - 1))}
        disabled={page === 1}
        className="h-8 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-45 disabled:pointer-events-none transition-colors"
      >
        Previous
      </button>
      <div className="flex items-center gap-1">
        {pages.map((p) => (
          <button
            key={p}
            type="button"
            onClick={() => onChange(p)}
            className={`h-8 w-8 rounded-lg text-xs font-medium tabular-nums transition-colors ${
              p === page
                ? "bg-blue-600 text-white"
                : "border border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
            }`}
          >
            {p}
          </button>
        ))}
      </div>
      <button
        type="button"
        onClick={() => onChange(Math.min(safeTotal, page + 1))}
        disabled={page === safeTotal}
        className="h-8 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-45 disabled:pointer-events-none transition-colors"
      >
        Next
      </button>
    </div>
  );
}

export default function InvoicesPage() {
  const router = useRouter();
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

  const [allInvoices, setAllInvoices] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  // Filters & debounced search
  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("all");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [perPage, setPerPage] = useState(6);
  const [sortValue, setSortValue] = useState("issueDate:desc");
  const [page, setPage] = useState(1);

  // Modals
  const [aiOpen, setAiOpen] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    const t = setTimeout(() => {
      setSearch(searchInput);
      setPage(1);
    }, 300);
    return () => clearTimeout(t);
  }, [searchInput]);

  const fetchInvoices = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const token = await obtainToken();
      const headers = { Accept: "application/json" };
      if (token) headers.Authorization = `Bearer ${token}`;

      const res = await fetch(`${API_BASE}/api/invoices`, {
        method: "GET",
        headers,
      });
      if (res.status === 401) {
        setError("Unauthorized. Please sign in.");
        setAllInvoices([]);
        return;
      }
      if (!res.ok) {
        const json = await res.json().catch(() => null);
        throw new Error(json?.message || `Failed to fetch (${res.status})`);
      }
      const json = await res.json().catch(() => null);
      const raw = Array.isArray(json?.data) ? json.data : json || [];
      setAllInvoices(raw.map(normalizeInvoiceFromServer));
    } catch (err) {
      console.error("fetchInvoices error:", err);
      setError(err?.message || "Failed to load invoices");
    } finally {
      setLoading(false);
    }
  }, [obtainToken]);

  useEffect(() => {
    const id = setTimeout(() => {
      fetchInvoices();
    }, 0);
    return () => clearTimeout(id);
  }, [fetchInvoices, isSignedIn]);

  // Stats
  const stats = useMemo(() => {
    const sumBy = (pred) => {
      const list = allInvoices.filter(pred);
      const total = list.reduce((s, inv) => s + Number(inv.amount || 0), 0);
      return { count: list.length, total };
    };
    return {
      all: sumBy(() => true),
      paid: sumBy((i) => i.status === "paid"),
      unpaid: sumBy((i) => i.status === "unpaid"),
      overdue: sumBy((i) => i.status === "overdue"),
      draft: sumBy((i) => i.status === "draft"),
    };
  }, [allInvoices]);

  const hasActiveFilters = Boolean(search.trim() || status !== "all" || from || to);

  const filtered = useMemo(() => {
    let arr = Array.isArray(allInvoices) ? allInvoices.slice() : [];

    if (search.trim()) {
      const q = search.toLowerCase();
      arr = arr.filter((i) => {
        const client = normalizeClient(i.client);
        return (
          (client.name && client.name.toLowerCase().includes(q)) ||
          (client.email && client.email.toLowerCase().includes(q)) ||
          (i.id && i.id.toLowerCase().includes(q))
        );
      });
    }

    if (status !== "all") {
      arr = arr.filter((i) => i.status === status);
    }

    if (from || to) {
      arr = arr.filter((i) => {
        const d = new Date(i.issueDate || i.date || i.createdAt).setHours(0, 0, 0, 0);
        if (Number.isNaN(d)) return false;
        if (from) {
          const f = new Date(from).setHours(0, 0, 0, 0);
          if (d < f) return false;
        }
        if (to) {
          const t = new Date(to).setHours(23, 59, 59, 999);
          if (d > t) return false;
        }
        return true;
      });
    }

    const [sortKey, sortDir] = sortValue.split(":");
    const dir = sortDir === "asc" ? 1 : -1;

    arr.sort((a, b) => {
      if (sortKey === "amount") {
        return (Number(a.amount || 0) - Number(b.amount || 0)) * dir;
      }
      if (sortKey === "client") {
        const ac = normalizeClient(a.client).name.toLowerCase();
        const bc = normalizeClient(b.client).name.toLowerCase();
        return ac.localeCompare(bc) * dir;
      }
      const ad = Date.parse(a[sortKey] || a.issueDate || a.createdAt || "") || 0;
      const bd = Date.parse(b[sortKey] || b.issueDate || b.createdAt || "") || 0;
      return (ad - bd) * dir;
    });

    return arr;
  }, [allInvoices, search, status, from, to, sortValue]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / perPage));
  const currentPage = Math.min(page, totalPages);
  const startIndex = (currentPage - 1) * perPage;
  const pageData = filtered.slice(startIndex, startIndex + perPage);

  const resetFilters = () => {
    setSearchInput("");
    setSearch("");
    setStatus("all");
    setFrom("");
    setTo("");
    setPage(1);
  };

  function openPreview(inv) {
    const found = allInvoices.find((x) => x && x.id === inv.id) || inv;
    setNavState(inv.id, found);
    router.push(`/app/invoices/${inv.id}/preview`);
  }

  function openEdit(inv) {
    const found = allInvoices.find((x) => x && x.id === inv.id) || inv;
    setNavState(inv.id, found);
    router.push(`/app/invoices/${inv.id}/edit`);
  }

  async function handleMarkAsPaid(inv) {
    try {
      const token = await obtainToken();
      if (!token) {
        toast.error("Sign in required");
        router.push("/login");
        return;
      }
      const res = await fetch(
        `${API_BASE}/api/invoices/${encodeURIComponent(inv.id)}`,
        {
          method: "PUT",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({ status: "paid" }),
        }
      );
      if (!res.ok) {
        const j = await res.json().catch(() => null);
        throw new Error(j?.message || "Failed to update status");
      }
      setAllInvoices((prev) =>
        prev.map((x) => (x.id === inv.id ? { ...x, status: "paid" } : x))
      );
      toast.success("Marked as paid", inv.id);
    } catch (err) {
      toast.error(err?.message || "Could not update invoice");
    }
  }

  async function handleDuplicate(inv) {
    try {
      const token = await obtainToken();
      if (!token) {
        toast.error("Sign in required");
        router.push("/login");
        return;
      }
      const newNumber = makeCopyInvoiceNumber(inv.invoiceNumber || inv.id);
      const payload = {
        ...inv,
        _id: undefined,
        id: undefined,
        invoiceNumber: newNumber,
        status: "draft",
      };
      const res = await fetch(`${API_BASE}/api/invoices`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(payload),
      });
      if (!res.ok) {
        const j = await res.json().catch(() => null);
        throw new Error(j?.message || "Duplicate failed");
      }
      const j = await res.json().catch(() => null);
      const saved = normalizeInvoiceFromServer(j?.data || j);
      toast.success("Invoice duplicated", `Created ${saved.id}`);
      await fetchInvoices();
    } catch (err) {
      toast.error(err?.message || "Could not duplicate invoice");
    }
  }

  async function confirmDelete() {
    if (!deleteTarget?.id) return;
    setDeleting(true);
    try {
      const token = await obtainToken();
      if (!token) {
        toast.error("Sign in required");
        router.push("/login");
        return;
      }
      const res = await fetch(
        `${API_BASE}/api/invoices/${encodeURIComponent(deleteTarget.id)}`,
        {
          method: "DELETE",
          headers: { Authorization: `Bearer ${token}` },
        }
      );
      if (!res.ok) {
        const json = await res.json().catch(() => null);
        throw new Error(json?.message || `Delete failed (${res.status})`);
      }
      toast.success("Invoice deleted", deleteTarget.id);
      setDeleteTarget(null);
      await fetchInvoices();
    } catch (err) {
      toast.error(err?.message || "Failed to delete invoice");
    } finally {
      setDeleting(false);
    }
  }

  async function handleGenerateFromAI(rawText) {
    const token = await obtainToken();
    if (!token) {
      throw new Error("Please sign in to generate invoices with AI.");
    }
    const aiRes = await fetch(`${API_BASE}/api/ai/generate`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ prompt: rawText }),
    });

    const bodyText = await aiRes.text().catch(() => null);
    let bodyJson = null;
    try {
      bodyJson = bodyText ? JSON.parse(bodyText) : null;
    } catch {}

    if (!aiRes.ok) {
      const msg =
        bodyJson?.message || bodyJson?.detail || bodyText || `AI failed (${aiRes.status})`;
      throw new Error(msg);
    }

    const aiInvoice = bodyJson?.data || bodyJson;
    if (!aiInvoice) {
      throw new Error("AI returned no invoice data.");
    }

    const createRes = await fetch(`${API_BASE}/api/invoices`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify(aiInvoice),
    });

    if (!createRes.ok) {
      const errText = await createRes.text().catch(() => null);
      let errJson = null;
      try {
        errJson = errText ? JSON.parse(errText) : null;
      } catch {}
      throw new Error(
        errJson?.message || errJson?.detail || errText || `Create failed (${createRes.status})`
      );
    }

    const createJson = await createRes.json().catch(() => null);
    const saved = normalizeInvoiceFromServer(createJson?.data || createJson);
    setAiOpen(false);
    toast.success("AI invoice created", `Opening ${saved.id}`);
    await fetchInvoices();
    setNavState(saved.id, saved);
    router.push(`/app/invoices/${saved.id}/edit`);
  }

  const statCards = [
    {
      key: "all",
      label: "All Invoices",
      count: stats.all.count,
      total: stats.all.total,
      icon: FileText,
      iconBg: "bg-slate-100 text-slate-600",
    },
    {
      key: "paid",
      label: "Paid",
      count: stats.paid.count,
      total: stats.paid.total,
      icon: CheckCircle2,
      iconBg: "bg-emerald-50 text-emerald-600",
    },
    {
      key: "unpaid",
      label: "Unpaid",
      count: stats.unpaid.count,
      total: stats.unpaid.total,
      icon: Clock,
      iconBg: "bg-amber-50 text-amber-600",
    },
    {
      key: "overdue",
      label: "Overdue",
      count: stats.overdue.count,
      total: stats.overdue.total,
      icon: AlertTriangle,
      iconBg: "bg-rose-50 text-rose-600",
    },
    {
      key: "draft",
      label: "Drafts",
      count: stats.draft.count,
      total: stats.draft.total,
      icon: FileEdit,
      iconBg: "bg-slate-100 text-slate-500",
    },
  ];

  const getRowMenuItems = (inv) => [
    { label: "View preview", icon: Eye, onClick: () => openPreview(inv) },
    { label: "Edit invoice", icon: Edit3, onClick: () => openEdit(inv) },
    { label: "Duplicate", icon: Copy, onClick: () => handleDuplicate(inv) },
    {
      label: "Download PDF",
      icon: Download,
      onClick: () => {
        setNavState(inv.id, inv);
        router.push(`/app/invoices/${inv.id}/preview?print=1`);
      },
    },
    ...(inv.status !== "paid"
      ? [
          {
            label: "Mark as paid",
            icon: CheckCircle2,
            onClick: () => handleMarkAsPaid(inv),
          },
        ]
      : []),
    { divider: true },
    {
      label: "Delete",
      icon: Trash2,
      danger: true,
      onClick: () => setDeleteTarget(inv),
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Invoices"
        subtitle="Create, track, and manage customer invoices in one place."
        actions={
          <>
            <Button
              variant="outline"
              onClick={() => setAiOpen(true)}
              className="border-blue-200 bg-blue-50/60 text-blue-700 hover:bg-blue-50 hover:border-blue-300"
            >
              <Sparkles className="h-4 w-4 text-blue-600" strokeWidth={1.75} />
              Create with AI
            </Button>
            <Button
              variant="primary"
              onClick={() => router.push("/app/create-invoice")}
            >
              <Plus className="h-4 w-4" strokeWidth={1.75} />
              Create Invoice
            </Button>
          </>
        }
      />

      {/* Error banner */}
      {error && (
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">
          <span>{error}</span>
          <div className="flex items-center gap-2">
            <Button variant="outline" size="sm" onClick={fetchInvoices}>
              Retry
            </Button>
            {String(error).toLowerCase().includes("unauthorized") && (
              <Button
                variant="primary"
                size="sm"
                onClick={() => router.push("/login")}
              >
                Sign in
              </Button>
            )}
          </div>
        </div>
      )}

      {/* Clickable Stat Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4">
        {statCards.map((c) => {
          const Icon = c.icon;
          const active = status === c.key;
          return (
            <button
              key={c.key}
              type="button"
              onClick={() => {
                setStatus((prev) => (prev === c.key ? "all" : c.key));
                setPage(1);
              }}
              className={`flex flex-col justify-between rounded-xl border p-4 text-left transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 ${
                active
                  ? "border-blue-500 bg-blue-50/40 shadow-sm"
                  : "border-slate-200 bg-white hover:border-slate-300 shadow-sm"
              }`}
            >
              <div className="flex items-center justify-between w-full">
                <span className="text-xs font-medium text-slate-500">
                  {c.label}
                </span>
                <span
                  className={`flex h-7 w-7 items-center justify-center rounded-lg ${c.iconBg}`}
                >
                  <Icon className="h-3.5 w-3.5" strokeWidth={1.75} />
                </span>
              </div>
              <div className="mt-3">
                <div className="text-2xl font-semibold text-slate-900 tabular-nums">
                  {c.count}
                </div>
                <div className="mt-0.5 text-xs text-slate-500">
                  <MoneyText amount={c.total} currency="USD" />
                </div>
              </div>
            </button>
          );
        })}
      </div>

      {/* Unified Table Card */}
      <div className="rounded-xl border border-slate-200 bg-white shadow-sm">
        {/* Toolbar */}
        <div className="rounded-t-xl border-b border-slate-200 p-4 sm:p-6 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                All Invoices
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Showing{" "}
                <span className="font-medium text-slate-700 tabular-nums">
                  {filtered.length}
                </span>{" "}
                of{" "}
                <span className="tabular-nums">{allInvoices.length}</span>{" "}
                invoices · {SORT_LABELS[sortValue] || "Sorted by Issue date"}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {hasActiveFilters && (
                <Button variant="ghost" size="sm" onClick={resetFilters}>
                  <RotateCcw className="h-3.5 w-3.5" strokeWidth={1.75} />
                  Reset filters
                </Button>
              )}
              <Button
                variant="outline"
                size="sm"
                onClick={fetchInvoices}
                disabled={loading}
              >
                <RefreshCw
                  className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`}
                  strokeWidth={1.75}
                />
                Refresh
              </Button>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-3">
            {/* Search */}
            <div className="relative lg:col-span-4">
              <Search
                className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400"
                strokeWidth={1.75}
              />
              <input
                id="invoice-search"
                type="text"
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                placeholder="Search client, email, or invoice #"
                className="h-10 w-full rounded-lg border border-slate-200 bg-white pl-9 pr-8 text-sm text-slate-900 placeholder:text-slate-400 shadow-sm focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
              />
              {searchInput && (
                <button
                  type="button"
                  aria-label="Clear search"
                  onClick={() => {
                    setSearchInput("");
                    setSearch("");
                    setPage(1);
                  }}
                  className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
                >
                  <X className="h-3.5 w-3.5" strokeWidth={1.75} />
                </button>
              )}
            </div>

            {/* Status Select */}
            <div className="lg:col-span-2">
              <Select
                id="status-filter"
                ariaLabel="Filter by status"
                value={status}
                onChange={(val) => {
                  setStatus(val);
                  setPage(1);
                }}
                options={STATUS_FILTER_OPTIONS}
              />
            </div>

            {/* Date Range Picker */}
            <div className="lg:col-span-3">
              <DateRangePicker
                from={from}
                to={to}
                onChange={({ from: f, to: t }) => {
                  setFrom(f);
                  setTo(t);
                  setPage(1);
                }}
              />
            </div>

            {/* Sort Select */}
            <div className="lg:col-span-3">
              <Select
                id="sort-select"
                ariaLabel="Sort invoices"
                value={sortValue}
                onChange={(val) => setSortValue(val)}
                options={SORT_OPTIONS}
              />
            </div>
          </div>
        </div>

        {/* Desktop Table */}
        <div className="hidden md:block">
          <table className="w-full border-collapse text-left">
            <thead className="sticky top-0 z-10 bg-slate-50 border-b border-slate-200">
              <tr>
                <th className="px-6 py-3 text-xs font-medium text-slate-500 uppercase tracking-wider">
                  Client
                </th>
                <th className="px-6 py-3 text-xs font-medium text-slate-500 uppercase tracking-wider text-right">
                  Amount
                </th>
                <th className="px-6 py-3 text-xs font-medium text-slate-500 uppercase tracking-wider">
                  Status
                </th>
                <th className="px-6 py-3 text-xs font-medium text-slate-500 uppercase tracking-wider">
                  Due Date
                </th>
                <th className="px-6 py-3 text-xs font-medium text-slate-500 uppercase tracking-wider text-right">
                  Actions
                </th>
              </tr>
            </thead>

            <tbody className="divide-y divide-slate-100">
              {loading ? (
                Array.from({ length: 5 }).map((_, i) => (
                  <tr key={`skel-${i}`}>
                    <td className="px-6 py-4">
                      <div className="flex items-center gap-3">
                        <Skeleton className="h-9 w-9 rounded-lg" />
                        <div className="space-y-1.5">
                          <Skeleton className="h-4 w-32" />
                          <Skeleton className="h-3 w-20" />
                        </div>
                      </div>
                    </td>
                    <td className="px-6 py-4 text-right">
                      <Skeleton className="h-4 w-20 ml-auto" />
                    </td>
                    <td className="px-6 py-4">
                      <Skeleton className="h-6 w-16 rounded-full" />
                    </td>
                    <td className="px-6 py-4">
                      <Skeleton className="h-4 w-24" />
                    </td>
                    <td className="px-6 py-4 text-right">
                      <Skeleton className="h-8 w-8 rounded-lg ml-auto" />
                    </td>
                  </tr>
                ))
              ) : pageData.length === 0 ? (
                <tr>
                  <td colSpan={5}>
                    {allInvoices.length === 0 ? (
                      <EmptyState
                        icon={FileText}
                        title="No invoices yet"
                        description="Create your first invoice manually or describe a job with AI."
                        action={
                          <div className="flex items-center gap-2">
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() => setAiOpen(true)}
                            >
                              <Sparkles className="h-4 w-4 text-blue-600" strokeWidth={1.75} />
                              Create with AI
                            </Button>
                            <Button
                              variant="primary"
                              size="sm"
                              onClick={() => router.push("/app/create-invoice")}
                            >
                              <Plus className="h-4 w-4" strokeWidth={1.75} />
                              Create your first invoice
                            </Button>
                          </div>
                        }
                      />
                    ) : (
                      <EmptyState
                        icon={Search}
                        title="No matching invoices"
                        description="Try adjusting your search or filter criteria."
                        action={
                          <Button variant="outline" size="sm" onClick={resetFilters}>
                            Reset filters
                          </Button>
                        }
                      />
                    )}
                  </td>
                </tr>
              ) : (
                pageData.map((inv, idx) => {
                  const client = normalizeClient(inv.client);
                  const hasClient = Boolean(client.name && client.name.trim());
                  const initial = hasClient
                    ? client.name.trim().charAt(0).toUpperCase()
                    : null;
                  const openUp = pageData.length >= 2 && idx >= pageData.length - 1;

                  return (
                    <tr
                      key={inv.id}
                      onClick={() => openPreview(inv)}
                      className="cursor-pointer hover:bg-slate-50/80 transition-colors duration-150"
                    >
                      <td className="px-6 py-3.5">
                        <div className="flex items-center gap-3 min-w-0">
                          <div
                            className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-xs font-semibold ${
                              hasClient
                                ? "bg-blue-50 text-blue-700"
                                : "bg-slate-100 text-slate-400"
                            }`}
                          >
                            {initial || <User className="h-4 w-4" strokeWidth={1.75} />}
                          </div>
                          <div className="min-w-0">
                            <p
                              className={`text-sm font-medium truncate ${
                                hasClient ? "text-slate-900" : "text-slate-400 italic"
                              }`}
                            >
                              {hasClient ? client.name : "No client yet"}
                            </p>
                            <p className="text-xs text-slate-500 truncate">
                              {inv.id}
                              {client.email ? ` · ${client.email}` : ""}
                            </p>
                          </div>
                        </div>
                      </td>

                      <td className="px-6 py-3.5 text-right text-sm font-medium text-slate-900">
                        <MoneyText
                          amount={inv.amount}
                          currency={inv.currency || "USD"}
                          mutedWhenZero
                        />
                      </td>

                      <td className="px-6 py-3.5">
                        <StatusBadge status={inv.status} />
                      </td>

                      <td className="px-6 py-3.5 text-sm text-slate-600 whitespace-nowrap">
                        {formatDate(inv.dueDate)}
                      </td>

                      <td className="px-6 py-3.5 text-right">
                        <DropdownMenu
                          align="right"
                          direction={openUp ? "up" : "down"}
                          items={getRowMenuItems(inv)}
                          trigger={
                            <button
                              type="button"
                              aria-label={`Actions for ${inv.id}`}
                              className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-900 transition-colors"
                            >
                              <MoreVertical className="h-4 w-4" strokeWidth={1.75} />
                            </button>
                          }
                        />
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Mobile Stacked Cards */}
        <div className="md:hidden divide-y divide-slate-100">
          {loading ? (
            Array.from({ length: 4 }).map((_, i) => (
              <div key={`mskel-${i}`} className="p-4 space-y-2.5">
                <div className="flex justify-between">
                  <Skeleton className="h-4 w-32" />
                  <Skeleton className="h-5 w-16 rounded-full" />
                </div>
                <div className="flex justify-between">
                  <Skeleton className="h-3 w-24" />
                  <Skeleton className="h-4 w-20" />
                </div>
              </div>
            ))
          ) : pageData.length === 0 ? (
            allInvoices.length === 0 ? (
              <EmptyState
                icon={FileText}
                title="No invoices yet"
                description="Create your first invoice manually or with AI."
                action={
                  <Button
                    variant="primary"
                    size="sm"
                    onClick={() => router.push("/app/create-invoice")}
                  >
                    <Plus className="h-4 w-4" strokeWidth={1.75} />
                    Create your first invoice
                  </Button>
                }
              />
            ) : (
              <EmptyState
                icon={Search}
                title="No matching invoices"
                description="Try adjusting your search or filter criteria."
                action={
                  <Button variant="outline" size="sm" onClick={resetFilters}>
                    Reset filters
                  </Button>
                }
              />
            )
          ) : (
            pageData.map((inv) => {
              const client = normalizeClient(inv.client);
              const hasClient = Boolean(client.name && client.name.trim());

              return (
                <div
                  key={`m-${inv.id}`}
                  onClick={() => openPreview(inv)}
                  className="p-4 active:bg-slate-50 transition-colors cursor-pointer"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p
                        className={`text-sm font-medium truncate ${
                          hasClient ? "text-slate-900" : "text-slate-400 italic"
                        }`}
                      >
                        {hasClient ? client.name : "No client yet"}
                      </p>
                      <p className="text-xs text-slate-500 mt-0.5">{inv.id}</p>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <StatusBadge status={inv.status} size="sm" />
                      <DropdownMenu
                        align="right"
                        items={getRowMenuItems(inv)}
                        trigger={
                          <button
                            type="button"
                            aria-label={`Actions for ${inv.id}`}
                            className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100"
                          >
                            <MoreVertical className="h-4 w-4" strokeWidth={1.75} />
                          </button>
                        }
                      />
                    </div>
                  </div>
                  <div className="mt-2.5 flex items-center justify-between text-xs text-slate-500">
                    <span>Due {formatDate(inv.dueDate)}</span>
                    <span className="text-sm font-semibold text-slate-900">
                      <MoneyText
                        amount={inv.amount}
                        currency={inv.currency || "USD"}
                        mutedWhenZero
                      />
                    </span>
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* Footer / Pagination */}
        {!loading && pageData.length > 0 && (
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 rounded-b-xl border-t border-slate-200 bg-slate-50/70 px-4 sm:px-6 py-3.5">
            <div className="flex items-center gap-2">
              <span className="text-xs text-slate-500">Rows:</span>
              <div className="inline-flex rounded-lg border border-slate-200 bg-white p-0.5">
                {[6, 10, 20].map((size) => (
                  <button
                    key={size}
                    type="button"
                    onClick={() => {
                      setPerPage(size);
                      setPage(1);
                    }}
                    className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors ${
                      perPage === size
                        ? "bg-blue-600 text-white"
                        : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
                    }`}
                  >
                    {size}
                  </button>
                ))}
              </div>
            </div>

            <Pagination
              page={currentPage}
              totalPages={totalPages}
              onChange={(p) => setPage(p)}
            />
          </div>
        )}
      </div>

      {/* AI modal */}
      <AiInvoiceModal
        open={aiOpen}
        onClose={() => setAiOpen(false)}
        onGenerate={handleGenerateFromAI}
        initialText=""
      />

      {/* Delete confirmation */}
      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete invoice?"
        description={`Invoice ${deleteTarget?.id || ""} will be permanently deleted. This action cannot be undone.`}
        confirmLabel="Delete invoice"
        loading={deleting}
        onConfirm={confirmDelete}
        onCancel={() => !deleting && setDeleteTarget(null)}
      />
    </div>
  );
}
