"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import { useRouter, usePathname } from "next/navigation";
import {
  Building2,
  ChevronRight,
  ChevronsLeft,
  ChevronsRight,
  FileText,
  LayoutDashboard,
  LogOut,
  Menu,
  X,
} from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import DropdownMenu from "@/components/ui/DropdownMenu";
import Tooltip from "@/components/ui/Tooltip";

const NAV_ITEMS = [
  { to: "/app/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { to: "/app/invoices", label: "Invoices", icon: FileText },
  { to: "/app/business", label: "Business Profile", icon: Building2 },
];

function getHeaderMeta(pathname = "") {
  if (pathname === "/app/dashboard" || pathname === "/app") {
    return { isDashboard: true, crumbs: [], title: "Dashboard" };
  }
  if (pathname === "/app/invoices") {
    return {
      isDashboard: false,
      crumbs: [{ label: "Dashboard", href: "/app/dashboard" }],
      title: "Invoices",
    };
  }
  if (pathname === "/app/create-invoice" || pathname === "/app/invoices/new") {
    return {
      isDashboard: false,
      crumbs: [
        { label: "Invoices", href: "/app/invoices" },
      ],
      title: "Create Invoice",
    };
  }
  if (pathname.includes("/edit")) {
    return {
      isDashboard: false,
      crumbs: [{ label: "Invoices", href: "/app/invoices" }],
      title: "Edit Invoice",
    };
  }
  if (pathname.includes("/preview") || pathname.startsWith("/app/invoices/")) {
    return {
      isDashboard: false,
      crumbs: [{ label: "Invoices", href: "/app/invoices" }],
      title: "Invoice Preview",
    };
  }
  if (pathname === "/app/business") {
    return {
      isDashboard: false,
      crumbs: [{ label: "Dashboard", href: "/app/dashboard" }],
      title: "Business Profile",
    };
  }
  return { isDashboard: false, crumbs: [], title: "PromptToInvoice" };
}

export default function AppShell({ children }) {
  const router = useRouter();
  const pathname = usePathname();
  const { signOut, user } = useAuth();

  const [mobileOpen, setMobileOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(false);

  useEffect(() => {
    const id = requestAnimationFrame(() => {
      try {
        setCollapsed(localStorage.getItem("sidebar_collapsed") === "true");
      } catch {}
    });
    return () => cancelAnimationFrame(id);
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem("sidebar_collapsed", collapsed ? "true" : "false");
    } catch {}
  }, [collapsed]);

  useEffect(() => {
    document.body.style.overflow = mobileOpen ? "hidden" : "";
    return () => {
      document.body.style.overflow = "";
    };
  }, [mobileOpen]);

  const logout = async () => {
    try {
      await signOut();
    } catch (error) {
      console.warn("Signout error:", error);
    }
    router.push("/");
  };

  const displayName = (() => {
    if (!user) return "User";
    const name = user.name || "";
    return name.trim() || (user.email || "").split?.("@")?.[0] || "User";
  })();

  const firstName = displayName.split(" ").filter(Boolean)[0] || displayName;

  const initials = (() => {
    const parts = displayName.split(" ").filter(Boolean);
    if (parts.length <= 1) return (parts[0] || "U").charAt(0).toUpperCase();
    return (parts[0].charAt(0) + parts[parts.length - 1].charAt(0)).toUpperCase();
  })();

  const isLinkActive = (to) => pathname === to || pathname.startsWith(`${to}/`);
  const headerMeta = getHeaderMeta(pathname);

  return (
    <div className="min-h-screen bg-[var(--surface-muted)] text-[var(--text)]">
      <div className="lg:flex">
        {/* Desktop Sidebar */}
        <aside
          className={`no-print hidden lg:flex lg:flex-col lg:sticky lg:top-0 lg:h-screen shrink-0 border-r border-slate-200 bg-white transition-all duration-150 z-30 ${
            collapsed ? "w-[72px]" : "w-64"
          }`}
        >
          {/* Brand */}
          <div
            className={`flex h-16 items-center border-b border-slate-100 px-4 ${
              collapsed ? "justify-center" : "justify-between"
            }`}
          >
            <Link
              href="/app/dashboard"
              className="flex items-center gap-2.5 min-w-0"
            >
              <img
                src="/logo.png"
                alt="PromptToInvoice"
                className="h-8 w-8 shrink-0 object-contain"
              />
              {!collapsed && (
                <span className="truncate text-base font-semibold tracking-tight text-slate-900">
                  PromptToInvoice
                </span>
              )}
            </Link>
          </div>

          {/* Nav */}
          <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1" aria-label="Sidebar">
            {NAV_ITEMS.map(({ to, label, icon: Icon }) => {
              const active = isLinkActive(to);
              const linkEl = (
                <Link
                  key={to}
                  href={to}
                  className={`flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors duration-150 ${
                    collapsed ? "justify-center px-2" : ""
                  } ${
                    active
                      ? "bg-blue-50 text-blue-700"
                      : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
                  }`}
                >
                  <Icon
                    className={`h-4 w-4 shrink-0 ${
                      active ? "text-blue-600" : "text-slate-400"
                    }`}
                    strokeWidth={1.75}
                  />
                  {!collapsed && <span className="truncate">{label}</span>}
                </Link>
              );

              return collapsed ? (
                <Tooltip key={to} label={label} side="right">
                  {linkEl}
                </Tooltip>
              ) : (
                linkEl
              );
            })}
          </nav>

          {/* Bottom User & Logout */}
          <div className="border-t border-slate-100 p-3 space-y-2">
            {!collapsed && (
              <div className="flex items-center gap-2.5 rounded-lg px-2 py-1.5">
                <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-blue-600 text-xs font-semibold text-white">
                  {initials}
                </div>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-xs font-medium text-slate-900">
                    {displayName}
                  </p>
                  <p className="truncate text-[11px] text-slate-500">
                    {user?.email || ""}
                  </p>
                </div>
              </div>
            )}

            {collapsed ? (
              <Tooltip label="Logout" side="right">
                <button
                  type="button"
                  onClick={logout}
                  aria-label="Logout"
                  className="flex w-full items-center justify-center rounded-lg p-2 text-slate-600 hover:bg-rose-50 hover:text-rose-600 transition-colors duration-150"
                >
                  <LogOut className="h-4 w-4" strokeWidth={1.75} />
                </button>
              </Tooltip>
            ) : (
              <button
                type="button"
                onClick={logout}
                className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-medium text-slate-600 hover:bg-rose-50 hover:text-rose-600 transition-colors duration-150"
              >
                <LogOut className="h-4 w-4 shrink-0" strokeWidth={1.75} />
                <span>Logout</span>
              </button>
            )}
          </div>
        </aside>

        {/* Mobile Drawer */}
        {mobileOpen && (
          <div className="no-print lg:hidden fixed inset-0 z-50">
            <div
              className="fixed inset-0 bg-slate-900/40 backdrop-blur-[2px]"
              onClick={() => setMobileOpen(false)}
            />
            <div className="fixed inset-y-0 left-0 flex w-72 max-w-[85vw] flex-col border-r border-slate-200 bg-white">
              <div className="flex h-16 items-center justify-between border-b border-slate-100 px-4">
                <Link
                  href="/app/dashboard"
                  onClick={() => setMobileOpen(false)}
                  className="flex items-center gap-2.5"
                >
                  <img
                    src="/logo.png"
                    alt="PromptToInvoice"
                    className="h-8 w-8 object-contain"
                  />
                  <span className="text-base font-semibold text-slate-900">
                    PromptToInvoice
                  </span>
                </Link>
                <button
                  type="button"
                  onClick={() => setMobileOpen(false)}
                  aria-label="Close navigation menu"
                  className="rounded-lg p-2 text-slate-500 hover:bg-slate-100 hover:text-slate-900"
                >
                  <X className="h-5 w-5" strokeWidth={1.75} />
                </button>
              </div>

              <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1">
                {NAV_ITEMS.map(({ to, label, icon: Icon }) => {
                  const active = isLinkActive(to);
                  return (
                    <Link
                      key={to}
                      href={to}
                      onClick={() => setMobileOpen(false)}
                      className={`flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors ${
                        active
                          ? "bg-blue-50 text-blue-700"
                          : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
                      }`}
                    >
                      <Icon
                        className={`h-4 w-4 shrink-0 ${
                          active ? "text-blue-600" : "text-slate-400"
                        }`}
                        strokeWidth={1.75}
                      />
                      <span>{label}</span>
                    </Link>
                  );
                })}
              </nav>

              <div className="border-t border-slate-100 p-3">
                <button
                  type="button"
                  onClick={() => {
                    setMobileOpen(false);
                    logout();
                  }}
                  className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2.5 text-sm font-medium text-rose-600 hover:bg-rose-50 transition-colors"
                >
                  <LogOut className="h-4 w-4 shrink-0" strokeWidth={1.75} />
                  <span>Logout</span>
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Main Content Column */}
        <div className="flex-1 min-w-0 flex flex-col min-h-screen">
          <header className="no-print sticky top-0 z-30 flex h-16 items-center justify-between gap-4 border-b border-slate-200 bg-white px-4 sm:px-6">
            <div className="flex items-center gap-3 min-w-0">
              <button
                type="button"
                onClick={() => setMobileOpen(true)}
                aria-label="Open navigation menu"
                className="lg:hidden inline-flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50"
              >
                <Menu className="h-5 w-5" strokeWidth={1.75} />
              </button>

              <button
                type="button"
                onClick={() => setCollapsed((c) => !c)}
                aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
                className="hidden lg:inline-flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50 transition-colors"
              >
                {collapsed ? (
                  <ChevronsRight className="h-4 w-4" strokeWidth={1.75} />
                ) : (
                  <ChevronsLeft className="h-4 w-4" strokeWidth={1.75} />
                )}
              </button>

              <div className="min-w-0">
                {headerMeta.isDashboard ? (
                  <p className="truncate text-base font-semibold text-slate-900">
                    Welcome back,{" "}
                    <span className="text-blue-600">{firstName}</span>
                  </p>
                ) : (
                  <nav
                    aria-label="Breadcrumb"
                    className="flex items-center gap-1.5 text-sm min-w-0"
                  >
                    {headerMeta.crumbs.map((c) => (
                      <React.Fragment key={c.href}>
                        <Link
                          href={c.href}
                          className="text-slate-500 hover:text-slate-900 transition-colors truncate"
                        >
                          {c.label}
                        </Link>
                        <ChevronRight
                          className="h-3.5 w-3.5 text-slate-400 shrink-0"
                          strokeWidth={1.75}
                        />
                      </React.Fragment>
                    ))}
                    <span className="font-medium text-slate-900 truncate">
                      {headerMeta.title}
                    </span>
                  </nav>
                )}
              </div>
            </div>

            {/* Top-right Avatar Dropdown */}
            <DropdownMenu
              align="right"
              trigger={
                <button
                  type="button"
                  aria-label="Account menu"
                  className="flex items-center gap-2.5 rounded-lg p-1 pr-2 hover:bg-slate-100 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
                >
                  <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-blue-600 text-xs font-semibold text-white">
                    {initials}
                  </div>
                  <span className="hidden sm:block text-sm font-medium text-slate-700 max-w-[140px] truncate">
                    {displayName}
                  </span>
                </button>
              }
              items={[
                {
                  label: "Business Profile",
                  icon: Building2,
                  onClick: () => router.push("/app/business"),
                },
                { divider: true },
                {
                  label: "Logout",
                  icon: LogOut,
                  danger: true,
                  onClick: logout,
                },
              ]}
            />
          </header>

          <main className="flex-1 p-4 sm:p-5">
            <div className="w-full">{children}</div>
          </main>
        </div>
      </div>
    </div>
  );
}
