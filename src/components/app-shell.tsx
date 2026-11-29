"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { MORE_NAV, PRIMARY_NAV } from "@/lib/constants";
import { AppRoutePrefetch } from "@/components/app-route-prefetch";
import { NavIcon } from "@/components/nav-icons";
import { usePresence } from "@/hooks/use-presence";

export function AppShell({
  children,
  coupleLabel,
}: {
  children: React.ReactNode;
  coupleLabel: string;
}) {
  const pathname = usePathname();
  const [moreOpen, setMoreOpen] = useState(false);
  const [letterUnread, setLetterUnread] = useState(0);
  const morePresence = usePresence(moreOpen);

  const moreActive = MORE_NAV.some(
    (item) => pathname === item.href || pathname.startsWith(`${item.href}/`),
  );

  useEffect(() => {
    setMoreOpen(false);
  }, [pathname]);

  useEffect(() => {
    let cancelled = false;

    async function loadUnread() {
      try {
        const res = await fetch("/api/letters", { cache: "no-store" });
        if (!res.ok) return;
        const json = await res.json();
        if (!cancelled) setLetterUnread(Number(json.unreadCount) || 0);
      } catch {
        /* ignore */
      }
    }

    void loadUnread();

    const onVisibility = () => {
      if (document.visibilityState === "visible") void loadUnread();
    };
    document.addEventListener("visibilitychange", onVisibility);

    return () => {
      cancelled = true;
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, []);

  useEffect(() => {
    if (!moreOpen && !pathname.startsWith("/letters")) return;
    let cancelled = false;
    void (async () => {
      try {
        const res = await fetch("/api/letters", { cache: "no-store" });
        if (!res.ok || cancelled) return;
        const json = await res.json();
        if (!cancelled) setLetterUnread(Number(json.unreadCount) || 0);
      } catch {
        /* ignore */
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [moreOpen, pathname]);

  useEffect(() => {
    if (!moreOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setMoreOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [moreOpen]);

  const showTopbar = pathname === "/home";
  const onChat = pathname === "/chat" || pathname.startsWith("/chat/");
  const shellClass = [
    "app-shell",
    showTopbar ? "app-shell--home" : "app-shell--no-topbar",
    onChat ? "app-shell--no-bottom-nav" : "",
  ]
    .filter(Boolean)
    .join(" ");

  return (
    <div className={shellClass}>
      <AppRoutePrefetch />
      {showTopbar ? (
        <header className="app-topbar app-topbar--home">
          <p className="brand-mark">{coupleLabel}</p>
        </header>
      ) : null}

      <main className="app-main">{children}</main>

      {onChat ? null : (
        <nav className="bottom-nav" aria-label="Основное меню">
          {PRIMARY_NAV.map((item) => {
            const active = pathname === item.href || pathname.startsWith(`${item.href}/`);
            return (
              <Link
                key={item.href}
                href={item.href}
                prefetch
                scroll={false}
                className={active ? "bottom-nav__item is-active" : "bottom-nav__item"}
              >
                <NavIcon name={item.icon} />
                <span>{item.label}</span>
              </Link>
            );
          })}
          <button
            type="button"
            className={moreActive || moreOpen ? "bottom-nav__item is-active" : "bottom-nav__item"}
            onClick={() => setMoreOpen(true)}
            aria-expanded={moreOpen}
          >
            <NavIcon name="more" />
            <span>Ещё</span>
          </button>
        </nav>
      )}

      {!onChat && morePresence.mounted ? (
        <div
          className={morePresence.visible ? "more-sheet is-open" : "more-sheet"}
          role="dialog"
          aria-modal="true"
          aria-label="Ещё"
        >
          <button
            type="button"
            className="more-sheet__backdrop"
            aria-label="Закрыть"
            onClick={() => setMoreOpen(false)}
          />
          <div className="more-sheet__panel">
            <div className="more-sheet__handle" />
            <h2 className="more-sheet__title">Ещё</h2>
            <div className="more-sheet__grid">
              {MORE_NAV.map((item) => {
                const active = pathname === item.href || pathname.startsWith(`${item.href}/`);
                const showDot = item.href === "/letters" && letterUnread > 0;
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    prefetch={false}
                    scroll={false}
                    className={active ? "more-sheet__link is-active" : "more-sheet__link"}
                    onClick={() => setMoreOpen(false)}
                  >
                    {item.label}
                    {showDot ? <span className="nav-dot" aria-label="Есть непрочитанные письма" /> : null}
                  </Link>
                );
              })}
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
