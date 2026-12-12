"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState, type CSSProperties } from "react";
import { GearIcon } from "@/components/app/app-frame";
import styles from "./account-shell.module.css";

export type NavApp = { slug: string; name: string; href: string; badge?: string; from: string; to: string; mark: string };
type Labels = {
  myApps: string; space: string; collapse: string; expand: string; settings: string;
  account: string; purchases: string; admin: string; logout: string; browse: string; login: string;
};

const STORAGE_KEY = "tagworks-account-nav";

/**
 * Left side of the signed-in space (/account, /admin): my apps (Labs apps that are live
 * or in beta), a fold/unfold toggle, and Settings (account, purchases, admin, log out).
 * Desktop folds to an icon rail; phones fold to one line. The choice is remembered.
 * Used around every app, so it stays light: no data beyond the app list.
 */
export function AccountNav({ apps, labels, isAdmin, signedIn }: { apps: NavApp[]; labels: Labels; isAdmin: boolean; signedIn: boolean }) {
  const pathname = usePathname() ?? "";
  const [collapsed, setCollapsed] = useState(false);
  const [menuOpen, setMenuOpen] = useState(
    pathname.startsWith("/account/settings") || pathname.startsWith("/account/purchases") || pathname.startsWith("/admin"),
  );
  const menuRef = useRef<HTMLDivElement>(null);

  // Phones start folded; afterwards whatever the person chose last time.
  useEffect(() => {
    let saved: string | null = null;
    try { saved = window.localStorage.getItem(STORAGE_KEY); } catch { /* storage may be blocked */ }
    const folded = saved === "collapsed" || saved === "open" ? saved === "collapsed" : window.matchMedia("(max-width: 800px)").matches;
    setCollapsed(folded);
    // On the folded rail Settings is a floating panel: open it only when asked.
    if (folded) setMenuOpen(false);
  }, []);

  // Folded rail: the Settings panel closes on a click outside it or on Escape.
  useEffect(() => {
    if (!collapsed || !menuOpen) return;
    const onPointer = (event: PointerEvent) => {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) setMenuOpen(false);
    };
    const onKey = (event: KeyboardEvent) => { if (event.key === "Escape") setMenuOpen(false); };
    document.addEventListener("pointerdown", onPointer);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onPointer);
      document.removeEventListener("keydown", onKey);
    };
  }, [collapsed, menuOpen]);

  const toggle = () => {
    setCollapsed((value) => {
      try { window.localStorage.setItem(STORAGE_KEY, value ? "open" : "collapsed"); } catch { /* ignore */ }
      return !value;
    });
    // Folding turns the open list into a floating panel; close it so it does not pop out.
    if (!collapsed) setMenuOpen(false);
  };

  const current = (href: string) => (pathname === href || pathname.startsWith(`${href}/`) ? "page" : undefined);
  const settingsLinks = [
    { href: "/account/settings", label: labels.account },
    { href: "/account/purchases", label: labels.purchases },
    ...(isAdmin ? [{ href: "/admin", label: labels.admin }] : []),
  ];

  return (
    <nav className={styles.nav} data-collapsed={collapsed} aria-label={labels.myApps}>
      <div className={styles.navHead}>
        <Link prefetch={false} href="/account" className={styles.space} aria-current={pathname === "/account" ? "page" : undefined}>
          <span className={styles.spaceIcon} aria-hidden="true">▦</span>
          <span className={styles.text}>{labels.space}</span>
        </Link>
        <button type="button" className={styles.toggle} onClick={toggle} aria-expanded={!collapsed}
          aria-label={collapsed ? labels.expand : labels.collapse} title={collapsed ? labels.expand : labels.collapse}>
          <span aria-hidden="true">{collapsed ? "»" : "«"}</span>
        </button>
      </div>

      <div className={styles.body}>
        <p className={`${styles.groupLabel} ${styles.text}`}>{labels.myApps}</p>
        <ul className={styles.apps}>
          {apps.map((app) => (
            <li key={app.slug}>
              <Link prefetch={false} href={app.href} className={styles.appLink} title={app.name} aria-current={current(app.href)}>
                <span className={styles.appIcon} style={{ "--from": app.from, "--to": app.to } as CSSProperties} aria-hidden="true">{app.mark}</span>
                <span className={styles.text}>{app.name}</span>
                {app.badge ? <span className={`${styles.badge} ${styles.text}`}>{app.badge}</span> : null}
              </Link>
            </li>
          ))}
          <li>
            <Link prefetch={false} href="/labs" className={`${styles.appLink} ${styles.browse}`} title={labels.browse}>
              <span className={styles.appIcon} aria-hidden="true">+</span>
              <span className={styles.text}>{labels.browse}</span>
            </Link>
          </li>
        </ul>

        {signedIn ? (
          <div className={styles.settings} ref={menuRef}>
            {menuOpen ? (
              <ul className={styles.menu} id="account-settings-menu">
                {settingsLinks.map((link) => (
                  <li key={link.href}>
                    <Link prefetch={false} href={link.href} aria-current={current(link.href)} title={link.label}
                      onClick={() => { if (collapsed) setMenuOpen(false); }}>
                      <span className={styles.menuDot} aria-hidden="true" />
                      <span className={styles.text}>{link.label}</span>
                    </Link>
                  </li>
                ))}
                <li>
                  <form action="/auth/signout" method="post">
                    <button title={labels.logout}><span className={styles.menuDot} aria-hidden="true" /><span className={styles.text}>{labels.logout}</span></button>
                  </form>
                </li>
              </ul>
            ) : null}
            <button type="button" className={styles.settingsButton} aria-expanded={menuOpen} aria-controls="account-settings-menu"
              onClick={() => setMenuOpen((value) => !value)} title={labels.settings}>
              <GearIcon />
              <span className={styles.text}>{labels.settings}</span>
            </button>
          </div>
        ) : (
          <div className={styles.settings}>
            <Link prefetch={false} className={styles.settingsButton} title={labels.login}
              href={`/account/login?next=${encodeURIComponent(pathname.startsWith("/notes") ? "/notes" : "/account")}`}>
              <span className={styles.loginIcon} aria-hidden="true">→</span>
              <span className={styles.text}>{labels.login}</span>
            </Link>
          </div>
        )}
      </div>
    </nav>
  );
}
