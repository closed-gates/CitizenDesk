"use client";
// VIEW: categorized dropdown navigation for signed-in roles.
import Link from "next/link";
import { useEffect, useRef, useState } from "react";

export type NavItem = { href: string; label: string };
export type NavGroup = {
  id: string;
  label: string;
  items: readonly NavItem[];
};

export function NavMenu({
  groups,
  current,
}: {
  groups: readonly NavGroup[];
  current?: string;
}) {
  const [openId, setOpenId] = useState<string | null>(null);
  const navRef = useRef<HTMLElement>(null);

  useEffect(() => {
    function handlePointerDown(event: PointerEvent) {
      if (navRef.current && !navRef.current.contains(event.target as Node)) {
        setOpenId(null);
      }
    }
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") setOpenId(null);
    }
    document.addEventListener("pointerdown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("pointerdown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, []);

  return (
    <nav
      ref={navRef}
      aria-label="Main"
      className="order-last -mx-4 flex min-w-0 basis-[calc(100%+2rem)] flex-wrap items-center gap-1 border-t border-line-header px-3 pt-2 text-sm lg:order-none lg:mx-0 lg:basis-auto lg:flex-1 lg:justify-center lg:border-0 lg:px-0 lg:pt-0"
    >
      <Link
        href="/dashboard"
        aria-current={current === "/dashboard" ? "page" : undefined}
        onClick={() => setOpenId(null)}
        className="rounded-md border-b-2 border-transparent px-3 py-2 whitespace-nowrap text-nav transition-colors duration-150 hover:bg-hover hover:text-ink aria-[current=page]:border-primary aria-[current=page]:font-semibold aria-[current=page]:text-heading"
      >
        Dashboard
      </Link>

      {groups.map((group) => {
        const isOpen = openId === group.id;
        const isGroupActive = group.items.some((item) => item.href === current);

        return (
          <div key={group.id} className="relative">
            <button
              type="button"
              aria-expanded={isOpen}
              aria-haspopup="menu"
              onClick={() => setOpenId(isOpen ? null : group.id)}
              className={`inline-flex items-center gap-1.5 rounded-md border-b-2 px-3 py-2 whitespace-nowrap transition-colors duration-150 hover:bg-hover hover:text-ink ${
                isGroupActive
                  ? "border-primary font-semibold text-heading"
                  : "border-transparent text-nav"
              }`}
            >
              <span>{group.label}</span>
              <svg
                width="14"
                height="14"
                viewBox="0 0 16 16"
                fill="none"
                aria-hidden="true"
                className={`transition-transform duration-150 ${isOpen ? "rotate-180" : ""}`}
              >
                <path
                  d="M4 6l4 4 4-4"
                  stroke="currentColor"
                  strokeWidth="1.6"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
            </button>

            {isOpen && (
              <div
                role="menu"
                className="absolute left-0 top-full z-50 mt-1.5 min-w-52 rounded-2xl border border-line bg-frame p-1.5 shadow-card"
              >
                {group.items.map((item) => {
                  const isActive = item.href === current;
                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      role="menuitem"
                      aria-current={isActive ? "page" : undefined}
                      onClick={() => setOpenId(null)}
                      className={`block rounded-xl px-3 py-2 text-sm transition-colors duration-150 ${
                        isActive
                          ? "bg-selected-surface font-semibold text-heading"
                          : "text-ink hover:bg-hover"
                      }`}
                    >
                      {item.label}
                    </Link>
                  );
                })}
              </div>
            )}
          </div>
        );
      })}
    </nav>
  );
}
