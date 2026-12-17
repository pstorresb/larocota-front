"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import {
  BarChart3,
  CalendarDays,
  LogOut,
  Menu,
  PackageOpen,
  PanelLeftClose,
  PanelLeftOpen,
  Settings,
  ShoppingBag,
  Tags,
  Users,
  X,
} from "lucide-react";
import { BRAND_ICON_SRC, BrandLogo } from "@/components/brand-logo";
import { ThemeToggle } from "@/components/theme-toggle";
import { api, ApiError, type AuthUser } from "@/lib/api/client";
import { useMediaQuery } from "@/lib/use-media-query";

const nav = [
  ["Resumen", "/admin", BarChart3],
  ["Pedidos", "/admin/orders", ShoppingBag],
  ["Productos", "/admin/products", PackageOpen],
  ["Categorías", "/admin/categories", Tags],
  ["Ciclos", "/admin/cycles", CalendarDays],
  ["Usuarios", "/admin/users", Users],
  ["Configuración", "/admin/settings", Settings],
] as const;

type NavPref = "collapsed" | "expanded";

const NAV_PREF_KEY = "larocota-admin-nav";

function readNavPref(): NavPref | null {
  if (typeof window === "undefined") return null;
  try {
    const stored = window.localStorage.getItem(NAV_PREF_KEY);
    return stored === "collapsed" || stored === "expanded" ? stored : null;
  } catch {
    return null;
  }
}

export function AdminShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const [user, setUser] = useState<AuthUser | null>(null);
  const [loading, setLoading] = useState(true);
  /** `null` means the admin never chose: narrow windows start with the icon rail. */
  const [navPref, setNavPref] = useState<NavPref | null>(readNavPref);
  const [mobileOpen, setMobileOpen] = useState(false);
  const toggle = useRef<HTMLButtonElement>(null);

  const isMobile = useMediaQuery("(max-width: 760px)");
  const isNarrow = useMediaQuery("(max-width: 1000px)");
  const collapsed = !isMobile && (navPref ? navPref === "collapsed" : isNarrow);
  const drawerOpen = isMobile && mobileOpen;

  useEffect(() => {
    let active = true;
    api.me().then(({ user: sessionUser }) => {
      if (!active) return;
      if (sessionUser.role !== "admin" && sessionUser.role !== "superadmin") {
        router.replace("/account");
        return;
      }
      setUser(sessionUser);
      setLoading(false);
    }).catch((reason) => {
      if (!active) return;
      if (reason instanceof ApiError && reason.status === 401) router.replace("/login?next=/admin");
      else router.replace("/login");
    });
    return () => { active = false; };
  }, [router]);

  useEffect(() => {
    if (!drawerOpen) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      setMobileOpen(false);
      toggle.current?.focus();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [drawerOpen]);

  async function logout() {
    await api.logout().catch(() => undefined);
    router.replace("/login");
  }

  function toggleNav() {
    if (isMobile) {
      setMobileOpen((open) => !open);
      return;
    }
    const next: NavPref = collapsed ? "expanded" : "collapsed";
    setNavPref(next);
    try { window.localStorage.setItem(NAV_PREF_KEY, next); } catch { /* The choice just won't survive a reload. */ }
  }

  if (loading || !user) return <main className="admin-access-state"><span className="admin-loader" /><strong>Verificando acceso administrativo…</strong></main>;

  const shellClass = ["admin-shell", collapsed ? "is-collapsed" : "", drawerOpen ? "is-nav-open" : ""].filter(Boolean).join(" ");
  const toggleLabel = isMobile ? "Abrir el menú" : collapsed ? "Expandir el menú" : "Contraer el menú";
  const ToggleIcon = isMobile ? Menu : collapsed ? PanelLeftOpen : PanelLeftClose;

  return (
    <div className={shellClass}>
      <aside className="admin-sidebar" id="admin-nav">
        <Link className="admin-logo" href="/" aria-label="Ir a la tienda">
          {collapsed
            ? <Image className="admin-logo-icon" src={BRAND_ICON_SRC} alt="La Rocota" width={40} height={40} unoptimized />
            : <BrandLogo />}
        </Link>
        <button type="button" className="icon-button admin-nav-close" aria-label="Cerrar el menú" onClick={() => setMobileOpen(false)}>
          <X size={20} />
        </button>
        <span className="admin-label">Administración</span>
        <nav aria-label="Administración">
          {nav.map(([label, href, Icon]) => {
            const isActive = href === "/admin" ? pathname === href : pathname.startsWith(href);
            return (
              <Link
                className={isActive ? "active" : ""}
                href={href}
                key={href}
                title={collapsed ? label : undefined}
                aria-current={isActive ? "page" : undefined}
                onClick={() => setMobileOpen(false)}
              >
                <Icon size={18} />
                <span>{label}</span>
              </Link>
            );
          })}
        </nav>
        <button type="button" className="admin-logout" title={collapsed ? "Cerrar sesión" : undefined} onClick={logout}>
          <LogOut size={17} />
          <span>Cerrar sesión</span>
        </button>
      </aside>
      {drawerOpen && <button type="button" className="admin-nav-backdrop" aria-label="Cerrar el menú" tabIndex={-1} onClick={() => setMobileOpen(false)} />}
      <div className="admin-main">
        <header className="admin-topbar">
          <div className="admin-topbar-start">
            <button
              type="button"
              ref={toggle}
              className="icon-button admin-nav-toggle"
              aria-label={toggleLabel}
              aria-controls="admin-nav"
              aria-expanded={isMobile ? mobileOpen : !collapsed}
              onClick={toggleNav}
            >
              <ToggleIcon size={20} />
            </button>
            <div className="admin-context"><strong>Panel administrativo</strong><span>La Rocota · Ibarra</span></div>
          </div>
          <div className="admin-top-actions"><ThemeToggle /><Link href="/">Ver tienda</Link></div>
        </header>
        {children}
      </div>
    </div>
  );
}
