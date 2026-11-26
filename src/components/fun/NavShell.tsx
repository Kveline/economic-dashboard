"use client";

import { useEffect, useState, type ReactNode } from "react";

/**
 * The page header. It marks itself `data-scrolled` once the page moves, so
 * the open top-of-page bar can turn into the floating glass capsule.
 */
export function NavShell({ children }: { children: ReactNode }) {
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const update = () => setScrolled(window.scrollY > 24);
    update();
    window.addEventListener("scroll", update, { passive: true });
    return () => window.removeEventListener("scroll", update);
  }, []);

  return (
    <header
      id="top"
      data-scrolled={scrolled}
      className="group sticky top-0 z-30 px-3 transition-[padding] duration-500 ease-[cubic-bezier(0.2,0.8,0.2,1)] data-[scrolled=true]:pt-3 sm:px-6 sm:data-[scrolled=true]:pt-4"
    >
      {children}
    </header>
  );
}
