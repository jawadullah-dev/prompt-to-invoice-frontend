"use client";

import React, { useEffect, useState, useCallback, useMemo, useRef } from "react";
import {
  ArrowRight,
  Building2,
  CheckCircle2,
  FileSignature,
  Image as ImageIcon,
  RotateCcw,
  Save,
  Trash2,
} from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import PageHeader from "@/components/ui/PageHeader";
import Button from "@/components/ui/Button";
import FormField from "@/components/ui/FormField";
import Select from "@/components/ui/Select";
import FileDropzone from "@/components/ui/FileDropzone";
import ConfirmDialog from "@/components/ui/ConfirmDialog";
import Skeleton from "@/components/ui/Skeleton";
import { useToast } from "@/components/ui/ToastProvider";

const API_BASE = (process.env.NEXT_PUBLIC_API_URL || "http://localhost:4000").replace(/\/+$/, "");

const COUNTRY_CODES = [
  { value: "+1", label: "+1 (US/CA)" },
  { value: "+44", label: "+44 (UK)" },
  { value: "+92", label: "+92 (PK)" },
  { value: "+971", label: "+971 (AE)" },
  { value: "+966", label: "+966 (SA)" },
  { value: "+49", label: "+49 (DE)" },
  { value: "+33", label: "+33 (FR)" },
  { value: "+61", label: "+61 (AU)" },
  { value: "+91", label: "+91 (IN)" },
];

function getDefaultCountryCode() {
  try {
    const lang = (navigator?.language || "").toUpperCase();
    if (lang.includes("GB")) return "+44";
    if (lang.includes("PK")) return "+92";
    if (lang.includes("AE")) return "+971";
    if (lang.includes("SA")) return "+966";
    if (lang.includes("DE")) return "+49";
    if (lang.includes("FR")) return "+33";
    if (lang.includes("AU")) return "+61";
    if (lang.includes("IN")) return "+91";
  } catch {}
  return "+1";
}

function splitPhone(raw = "", fallbackCode = "+1") {
  const s = String(raw || "").trim();
  if (!s) return { code: fallbackCode, number: "" };
  const matched = COUNTRY_CODES.slice()
    .sort((a, b) => b.value.length - a.value.length)
    .find((c) => s.startsWith(c.value));
  if (matched) {
    return {
      code: matched.value,
      number: s.slice(matched.value.length).trim(),
    };
  }
  return { code: fallbackCode, number: s };
}

const DEFAULT_META = {
  businessName: "",
  email: "",
  address: "",
  phone: "",
  taxId: "",
  logoUrl: null,
  stampUrl: null,
  signatureUrl: null,
  signatureOwnerName: "",
  signatureOwnerTitle: "",
  defaultTaxPercent: 0,
  profileId: null,
};

function resolveImageUrl(url) {
  if (!url || url === "null" || url === "undefined") return null;
  const s = String(url).trim();
  if (!s) return null;
  if (s.startsWith("blob:") || s.startsWith("data:")) return s;
  if (/^https?:\/\//i.test(s)) {
    try {
      const parsed = new URL(s);
      if (parsed.hostname === "localhost" || parsed.hostname === "127.0.0.1") {
        const path =
          parsed.pathname + (parsed.search || "") + (parsed.hash || "");
        return `${API_BASE.replace(/\/+$/, "")}${path}`;
      }
      return parsed.href;
    } catch {
      return null;
    }
  }
  return `${API_BASE.replace(/\/+$/, "")}/${s.replace(/^\/+/, "")}`;
}

const INPUT_CLASS =
  "h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm text-slate-900 placeholder:text-slate-400 shadow-sm transition-colors focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20 disabled:opacity-60 disabled:bg-slate-50";

const SECTIONS = [
  { id: "business-info", label: "Business info" },
  { id: "branding-tax", label: "Branding & tax" },
  { id: "digital-assets", label: "Digital assets" },
];

function SectionCard({ id, icon: Icon, title, description, children }) {
  return (
    <section
      id={id}
      className="scroll-mt-24 rounded-xl border border-slate-200 bg-white p-6 shadow-sm"
    >
      <div className="flex items-start gap-3 pb-5 mb-5 border-b border-slate-100">
        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-blue-50 text-blue-600">
          <Icon className="h-4 w-4" strokeWidth={1.75} />
        </div>
        <div className="min-w-0">
          <h2 className="text-base font-semibold text-slate-900">{title}</h2>
          {description && (
            <p className="mt-0.5 text-[13px] text-slate-500">{description}</p>
          )}
        </div>
      </div>
      {children}
    </section>
  );
}

export default function BusinessProfile() {
  const { getToken, isSignedIn, isLoaded } = useAuth();
  const toast = useToast();

  const [meta, setMeta] = useState(DEFAULT_META);
  const [savedMeta, setSavedMeta] = useState(DEFAULT_META);
  const [phoneCode, setPhoneCode] = useState("+1");
  const [phoneNumber, setPhoneNumber] = useState("");
  const [savedPhone, setSavedPhone] = useState({ code: "+1", number: "" });

  const [files, setFiles] = useState({ logo: null, stamp: null, signature: null });
  const [previews, setPreviews] = useState({
    logo: null,
    stamp: null,
    signature: null,
  });
  const [savedPreviews, setSavedPreviews] = useState({
    logo: null,
    stamp: null,
    signature: null,
  });

  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(null);
  const [saving, setSaving] = useState(false);
  const [resetOpen, setResetOpen] = useState(false);
  const [errors, setErrors] = useState({});
  const [activeSection, setActiveSection] = useState("business-info");
  const [dirty, setDirty] = useState(false);

  const objectUrlsRef = useRef([]);

  useEffect(() => {
    const id = requestAnimationFrame(() => {
      const defCode = getDefaultCountryCode();
      setPhoneCode(defCode);
      setSavedPhone({ code: defCode, number: "" });
    });
    return () => cancelAnimationFrame(id);
  }, []);

  useEffect(() => {
    const urls = objectUrlsRef.current;
    return () => {
      urls.forEach((u) => {
        try {
          URL.revokeObjectURL(u);
        } catch {}
      });
    };
  }, []);

  useEffect(() => {
    const onBeforeUnload = (e) => {
      if (!dirty) return;
      e.preventDefault();
      e.returnValue = "";
    };
    window.addEventListener("beforeunload", onBeforeUnload);
    return () => window.removeEventListener("beforeunload", onBeforeUnload);
  }, [dirty]);

  // Scroll-spy for section nav
  useEffect(() => {
    const onScroll = () => {
      for (let i = SECTIONS.length - 1; i >= 0; i--) {
        const el = document.getElementById(SECTIONS[i].id);
        if (el) {
          const rect = el.getBoundingClientRect();
          if (rect.top <= 160) {
            setActiveSection(SECTIONS[i].id);
            break;
          }
        }
      }
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  const getAuthToken = useCallback(async () => {
    if (!isLoaded || !isSignedIn || typeof getToken !== "function") return null;
    try {
      let t = await getToken().catch(() => null);
      if (!t) t = await getToken({ forceRefresh: true }).catch(() => null);
      return t || null;
    } catch {
      return null;
    }
  }, [getToken, isLoaded, isSignedIn]);

  const fetchProfile = useCallback(async () => {
    if (!isLoaded) return;
    if (!isSignedIn) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setLoadError(null);
    try {
      const token = await getAuthToken();
      if (!token) {
        setLoading(false);
        return;
      }
      const res = await fetch(`${API_BASE}/api/businessProfile/me`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok && res.status !== 404) {
        throw new Error(`Failed to load profile (${res.status})`);
      }
      const json = await res.json().catch(() => null);
      const data = json?.data;
      if (!data) {
        setLoading(false);
        return;
      }

      const defCode = getDefaultCountryCode();
      const parsedPhone = splitPhone(data.phone || "", defCode);
      const serverMeta = {
        businessName: data.businessName ?? "",
        email: data.email ?? "",
        address: data.address ?? "",
        phone: data.phone ?? "",
        taxId: data.taxId ?? data.gst ?? "",
        logoUrl: resolveImageUrl(data.logoUrl),
        stampUrl: resolveImageUrl(data.stampUrl),
        signatureUrl: resolveImageUrl(data.signatureUrl),
        signatureOwnerName: data.signatureOwnerName ?? "",
        signatureOwnerTitle: data.signatureOwnerTitle ?? "",
        defaultTaxPercent: Number(data.defaultTaxPercent ?? 0),
        profileId: data._id ?? null,
      };
      const serverPreviews = {
        logo: serverMeta.logoUrl,
        stamp: serverMeta.stampUrl,
        signature: serverMeta.signatureUrl,
      };

      setMeta(serverMeta);
      setSavedMeta(serverMeta);
      setPhoneCode(parsedPhone.code);
      setPhoneNumber(parsedPhone.number);
      setSavedPhone(parsedPhone);
      setPreviews(serverPreviews);
      setSavedPreviews(serverPreviews);
      setFiles({ logo: null, stamp: null, signature: null });
      setDirty(false);
    } catch (err) {
      setLoadError(err?.message || "Could not load business profile");
    } finally {
      setLoading(false);
    }
  }, [getAuthToken, isLoaded, isSignedIn]);

  useEffect(() => {
    const id = setTimeout(() => {
      fetchProfile();
    }, 0);
    return () => clearTimeout(id);
  }, [fetchProfile]);

  function updateMeta(field, value) {
    setDirty(true);
    setMeta((prev) => ({ ...prev, [field]: value }));
    if (errors[field]) setErrors((prev) => ({ ...prev, [field]: "" }));
  }

  function handleLocalFilePick(kind, file) {
    if (!file) return;
    const objUrl = URL.createObjectURL(file);
    objectUrlsRef.current.push(objUrl);
    setDirty(true);
    setFiles((f) => ({ ...f, [kind]: file }));
    setPreviews((p) => ({ ...p, [kind]: objUrl }));
  }

  function handleRemoveFile(kind) {
    setDirty(true);
    setFiles((f) => ({ ...f, [kind]: null }));
    setPreviews((p) => ({ ...p, [kind]: null }));
    setMeta((m) => ({ ...m, [`${kind}Url`]: null }));
  }

  function validate() {
    const next = {};
    const name = String(meta.businessName || "").trim();
    const email = String(meta.email || "").trim();
    const phoneNum = String(phoneNumber || "").trim();
    const tax = Number(meta.defaultTaxPercent);

    if (!name) {
      next.businessName = "Business name is required.";
    }
    if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      next.email = "Enter a valid email address.";
    }
    if (phoneNum && !/^[0-9\s\-()]{5,20}$/.test(phoneNum)) {
      next.phone = "Enter a valid phone number.";
    }
    if (Number.isNaN(tax) || tax < 0 || tax > 100) {
      next.defaultTaxPercent = "Tax rate must be between 0 and 100.";
    }

    setErrors(next);
    return Object.keys(next).length === 0;
  }

  async function handleSave(e) {
    e?.preventDefault?.();
    if (!validate()) {
      toast.error("Please fix the highlighted fields");
      return;
    }

    setSaving(true);
    try {
      const token = await getAuthToken();
      if (!token) {
        toast.error("Sign in required");
        return;
      }

      const trimmedPhone = phoneNumber.trim()
        ? `${phoneCode} ${phoneNumber.trim()}`
        : "";

      const payloadMeta = {
        businessName: meta.businessName.trim(),
        email: meta.email.trim(),
        address: meta.address.trim(),
        phone: trimmedPhone,
        taxId: meta.taxId.trim(),
        signatureOwnerName: meta.signatureOwnerName.trim(),
        signatureOwnerTitle: meta.signatureOwnerTitle.trim(),
        defaultTaxPercent: Number(meta.defaultTaxPercent || 0),
      };

      const fd = new FormData();
      Object.entries(payloadMeta).forEach(([k, v]) => {
        fd.append(k, String(v));
      });

      if (files.logo) fd.append("logo", files.logo);
      else fd.append("logoUrl", meta.logoUrl || "");

      if (files.stamp) fd.append("stamp", files.stamp);
      else fd.append("stampUrl", meta.stampUrl || "");

      if (files.signature) fd.append("signature", files.signature);
      else fd.append("signatureUrl", meta.signatureUrl || "");

      const url = meta.profileId
        ? `${API_BASE}/api/businessProfile/${meta.profileId}`
        : `${API_BASE}/api/businessProfile`;
      const method = meta.profileId ? "PUT" : "POST";

      const res = await fetch(url, {
        method,
        headers: { Authorization: `Bearer ${token}` },
        body: fd,
      });

      if (!res.ok) {
        const j = await res.json().catch(() => null);
        throw new Error(j?.message || `Save failed (${res.status})`);
      }

      const json = await res.json().catch(() => null);
      const saved = json?.data;

      const updatedMeta = {
        ...payloadMeta,
        logoUrl: resolveImageUrl(saved?.logoUrl ?? previews.logo),
        stampUrl: resolveImageUrl(saved?.stampUrl ?? previews.stamp),
        signatureUrl: resolveImageUrl(saved?.signatureUrl ?? previews.signature),
        profileId: saved?._id ?? meta.profileId,
      };
      const updatedPreviews = {
        logo: updatedMeta.logoUrl,
        stamp: updatedMeta.stampUrl,
        signature: updatedMeta.signatureUrl,
      };

      setMeta(updatedMeta);
      setSavedMeta(updatedMeta);
      setSavedPhone({ code: phoneCode, number: phoneNumber.trim() });
      setPreviews(updatedPreviews);
      setSavedPreviews(updatedPreviews);
      setFiles({ logo: null, stamp: null, signature: null });
      setDirty(false);
      toast.success("Profile saved");
    } catch (err) {
      toast.error(err?.message || "Failed to save profile", "Please try again.");
    } finally {
      setSaving(false);
    }
  }

  function handleDiscard() {
    setMeta(savedMeta);
    setPhoneCode(savedPhone.code);
    setPhoneNumber(savedPhone.number);
    setPreviews(savedPreviews);
    setFiles({ logo: null, stamp: null, signature: null });
    setErrors({});
    setDirty(false);
    toast.info("Changes discarded");
  }

  function handleConfirmReset() {
    const defCode = getDefaultCountryCode();
    setMeta({ ...DEFAULT_META, profileId: meta.profileId });
    setPhoneCode(defCode);
    setPhoneNumber("");
    setPreviews({ logo: null, stamp: null, signature: null });
    setFiles({ logo: null, stamp: null, signature: null });
    setErrors({});
    setDirty(true);
    setResetOpen(false);
    toast.info("Profile cleared", "Click Save Profile to apply.");
  }

  // Profile completeness (5 items)
  const completeness = useMemo(() => {
    const checks = [
      {
        label: "Business name",
        done: Boolean(meta.businessName?.trim()),
        target: "business-info",
      },
      {
        label: "Address",
        done: Boolean(meta.address?.trim()),
        target: "business-info",
      },
      {
        label: "Contact email or phone",
        done: Boolean(meta.email?.trim() || phoneNumber?.trim()),
        target: "business-info",
      },
      {
        label: "Company logo",
        done: Boolean(previews.logo),
        target: "branding-tax",
      },
      {
        label: "Authorized signature",
        done: Boolean(previews.signature),
        target: "digital-assets",
      },
    ];
    const doneCount = checks.filter((c) => c.done).length;
    const nextMissing = checks.find((c) => !c.done) || null;
    return {
      doneCount,
      total: checks.length,
      percent: Math.round((doneCount / checks.length) * 100),
      nextMissing,
    };
  }, [meta.businessName, meta.address, meta.email, phoneNumber, previews.logo, previews.signature]);

  if (loading) {
    return (
      <div className="w-full space-y-6">
        <Skeleton className="h-9 w-56" />
        <Skeleton className="h-20 w-full rounded-xl" />
        <Skeleton className="h-72 w-full rounded-xl" />
        <Skeleton className="h-56 w-full rounded-xl" />
      </div>
    );
  }

  return (
    <div className="w-full space-y-6">
      <PageHeader
        title="Business Profile"
        subtitle="Manage your company details, branding assets, and default tax rate for new invoices."
      />

      {loadError && (
        <div className="flex items-center justify-between gap-3 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">
          <span>{loadError}</span>
          <Button variant="outline" size="sm" onClick={fetchProfile}>
            Retry
          </Button>
        </div>
      )}

      {/* Profile Completeness */}
      <div className="rounded-xl border border-slate-200 bg-white p-4 sm:p-5 shadow-sm">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <CheckCircle2
              className={`h-5 w-5 shrink-0 ${
                completeness.doneCount === completeness.total
                  ? "text-emerald-600"
                  : "text-blue-600"
              }`}
              strokeWidth={1.75}
            />
            <div>
              <p className="text-sm font-semibold text-slate-900">
                Profile completeness:{" "}
                <span className="tabular-nums">
                  {completeness.doneCount} of {completeness.total}
                </span>{" "}
                complete
              </p>
              <p className="text-xs text-slate-500">
                {completeness.nextMissing
                  ? "Complete your profile so invoices show real company details instead of blanks."
                  : "Your profile is complete and ready for all new invoices."}
              </p>
            </div>
          </div>

          {completeness.nextMissing && (
            <a
              href={`#${completeness.nextMissing.target}`}
              className="inline-flex items-center gap-1 text-xs font-medium text-blue-600 hover:text-blue-700 shrink-0"
            >
              Add {completeness.nextMissing.label.toLowerCase()}
              <ArrowRight className="h-3.5 w-3.5" strokeWidth={1.75} />
            </a>
          )}
        </div>

        <div className="mt-3 h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
          <div
            className="h-full rounded-full bg-blue-600 transition-all duration-200"
            style={{ width: `${completeness.percent}%` }}
          />
        </div>
      </div>

      {/* Sticky Section Nav */}
      <nav
        aria-label="Profile sections"
        className="hidden md:flex items-center gap-1 rounded-xl border border-slate-200 bg-white/95 backdrop-blur-sm p-1 shadow-sm sticky top-20 z-20 w-fit"
      >
        {SECTIONS.map((sec) => {
          const active = activeSection === sec.id;
          return (
            <a
              key={sec.id}
              href={`#${sec.id}`}
              onClick={() => setActiveSection(sec.id)}
              className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-colors ${
                active
                  ? "bg-blue-50 text-blue-700"
                  : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
              }`}
            >
              {sec.label}
            </a>
          );
        })}
      </nav>

      {/* Main Form */}
      <form onSubmit={handleSave} className="space-y-6">
        <div className="space-y-6">
          {/* Business Information */}
          <SectionCard
            id="business-info"
            icon={Building2}
            title="Business Information"
            description="Appears in the Bill From section of your invoices and PDFs."
          >
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <FormField
                label="Business Name"
                htmlFor="bp-name"
                required
                error={errors.businessName}
              >
                <input
                  id="bp-name"
                  type="text"
                  disabled={saving}
                  value={meta.businessName}
                  onChange={(e) => updateMeta("businessName", e.target.value)}
                  placeholder="Your company or studio name"
                  className={INPUT_CLASS}
                />
              </FormField>

              <FormField label="Email" htmlFor="bp-email" error={errors.email}>
                <input
                  id="bp-email"
                  type="email"
                  disabled={saving}
                  value={meta.email}
                  onChange={(e) => updateMeta("email", e.target.value)}
                  placeholder="billing@company.com"
                  className={INPUT_CLASS}
                />
              </FormField>

              <FormField label="Phone" htmlFor="bp-phone" error={errors.phone}>
                <div className="flex gap-2">
                  <div className="w-32 shrink-0">
                    <Select
                      ariaLabel="Country calling code"
                      disabled={saving}
                      value={phoneCode}
                      onChange={(val) => {
                        setDirty(true);
                        setPhoneCode(val);
                      }}
                      options={COUNTRY_CODES}
                    />
                  </div>
                  <input
                    id="bp-phone"
                    type="tel"
                    disabled={saving}
                    value={phoneNumber}
                    onChange={(e) => {
                      setDirty(true);
                      setPhoneNumber(e.target.value);
                      if (errors.phone) setErrors((p) => ({ ...p, phone: "" }));
                    }}
                    placeholder="555 010 9999"
                    className={INPUT_CLASS}
                  />
                </div>
              </FormField>

              <FormField
                label="Tax ID / VAT / NTN number (optional)"
                htmlFor="bp-taxid"
              >
                <input
                  id="bp-taxid"
                  type="text"
                  disabled={saving}
                  value={meta.taxId}
                  onChange={(e) => updateMeta("taxId", e.target.value)}
                  placeholder="Registration or tax number"
                  className={INPUT_CLASS}
                />
              </FormField>

              <div className="sm:col-span-2">
                <FormField label="Address" htmlFor="bp-address">
                  <textarea
                    id="bp-address"
                    rows={3}
                    disabled={saving}
                    value={meta.address}
                    onChange={(e) => updateMeta("address", e.target.value)}
                    placeholder="Street address, city, postal code, country"
                    className="w-full rounded-lg border border-slate-200 bg-white p-3 text-sm text-slate-900 placeholder:text-slate-400 shadow-sm focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20 disabled:opacity-60 disabled:bg-slate-50"
                  />
                </FormField>
              </div>
            </div>
          </SectionCard>

          {/* Branding & Tax */}
          <SectionCard
            id="branding-tax"
            icon={ImageIcon}
            title="Branding & Tax"
            description="Upload your company logo and set your default invoice tax rate."
          >
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-stretch">
              <FileDropzone
                label="Company Logo"
                value={previews.logo}
                fileInfo={
                  files.logo
                    ? { name: files.logo.name, size: files.logo.size }
                    : null
                }
                onFileSelect={(f) => handleLocalFilePick("logo", f)}
                onRemove={() => handleRemoveFile("logo")}
                hint="PNG or JPG, max 5MB · Recommended 400×160px"
              />

              <div className="flex flex-col">
                <span className="text-[13px] font-medium text-slate-700 mb-1.5">
                  Default Tax Rate
                </span>
                <div className="flex flex-1 flex-col justify-between rounded-xl border border-slate-200 bg-slate-50/50 p-4 h-44">
                  <FormField
                    htmlFor="bp-tax-rate"
                    error={errors.defaultTaxPercent}
                  >
                    <div className="relative">
                      <input
                        id="bp-tax-rate"
                        type="number"
                        min={0}
                        max={100}
                        step="0.01"
                        disabled={saving}
                        value={meta.defaultTaxPercent}
                        onChange={(e) =>
                          updateMeta(
                            "defaultTaxPercent",
                            e.target.value === "" ? 0 : Number(e.target.value)
                          )
                        }
                        className={`${INPUT_CLASS} pr-9 text-left tabular-nums`}
                      />
                      <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-sm text-slate-400">
                        %
                      </span>
                    </div>
                  </FormField>
                  <p className="text-[13px] text-slate-500 leading-snug">
                    This tax rate will be prefilled in new invoices.
                  </p>
                </div>
              </div>
            </div>
          </SectionCard>

          {/* Digital Assets */}
          <SectionCard
            id="digital-assets"
            icon={FileSignature}
            title="Digital Assets"
            description="Add an official stamp and signature to appear at the bottom of your invoices."
          >
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <FileDropzone
                label="Company Stamp"
                value={previews.stamp}
                fileInfo={
                  files.stamp
                    ? { name: files.stamp.name, size: files.stamp.size }
                    : null
                }
                onFileSelect={(f) => handleLocalFilePick("stamp", f)}
                onRemove={() => handleRemoveFile("stamp")}
                accept="image/png"
                allowedTypes={["image/png"]}
                typeErrorMessage="PNG with transparent background recommended."
                hint="PNG with transparent background recommended"
                checkerboard
              />

              <FileDropzone
                label="Authorized Signature"
                value={previews.signature}
                fileInfo={
                  files.signature
                    ? { name: files.signature.name, size: files.signature.size }
                    : null
                }
                onFileSelect={(f) => handleLocalFilePick("signature", f)}
                onRemove={() => handleRemoveFile("signature")}
                accept="image/png"
                allowedTypes={["image/png"]}
                typeErrorMessage="PNG with transparent background recommended."
                hint="PNG with transparent background recommended"
                checkerboard
              />

              <FormField label="Signature owner name" htmlFor="bp-sig-name">
                <input
                  id="bp-sig-name"
                  type="text"
                  disabled={saving}
                  value={meta.signatureOwnerName}
                  onChange={(e) =>
                    updateMeta("signatureOwnerName", e.target.value)
                  }
                  placeholder="John Doe"
                  className={INPUT_CLASS}
                />
              </FormField>

              <FormField label="Title / designation" htmlFor="bp-sig-title">
                <input
                  id="bp-sig-title"
                  type="text"
                  disabled={saving}
                  value={meta.signatureOwnerTitle}
                  onChange={(e) =>
                    updateMeta("signatureOwnerTitle", e.target.value)
                  }
                  placeholder="Director / CEO"
                  className={INPUT_CLASS}
                />
              </FormField>
            </div>
          </SectionCard>
        </div>

        {/* Sticky Bottom Action Bar */}
        <div className="sticky bottom-0 z-20 -mx-4 sm:-mx-5 border-t border-slate-200 bg-white/95 backdrop-blur-sm px-4 sm:px-5 py-3">
          <div className="flex w-full flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <Button
                variant="destructive-ghost"
                size="sm"
                disabled={saving}
                onClick={() => setResetOpen(true)}
              >
                <Trash2 className="h-4 w-4" strokeWidth={1.75} />
                Reset profile
              </Button>
              <span className="text-xs text-slate-500 hidden sm:inline">
                {dirty ? "Unsaved changes" : "All changes saved"}
              </span>
            </div>

            <div className="flex items-center gap-2">
              <Button
                variant="outline"
                size="sm"
                disabled={!dirty || saving}
                onClick={handleDiscard}
              >
                <RotateCcw className="h-3.5 w-3.5" strokeWidth={1.75} />
                Discard changes
              </Button>
              <Button
                type="submit"
                variant="primary"
                size="sm"
                disabled={!dirty}
                loading={saving}
              >
                <Save className="h-4 w-4" strokeWidth={1.75} />
                Save Profile
              </Button>
            </div>
          </div>
        </div>
      </form>

      <ConfirmDialog
        open={resetOpen}
        title="Reset business profile?"
        description="This will clear all fields, logo, stamp, and signature from the form. You can still discard before saving."
        confirmLabel="Reset profile"
        onConfirm={handleConfirmReset}
        onCancel={() => setResetOpen(false)}
      />
    </div>
  );
}
