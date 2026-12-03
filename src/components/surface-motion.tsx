"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { usePathname } from "next/navigation";
import { useMotionPreference } from "./motion-preferences";

const targets = 'main section, main article, main [data-slot="card"], main [data-motion-reveal], main .grid > *, main [data-slot="tabs-content"]';

export function SurfaceMotion({ children, className, kind }: { children: ReactNode; className: string; kind: string }) {
  const root = useRef<HTMLDivElement>(null);
  const pathname = usePathname();
  const reduced = useMotionPreference();

  useEffect(() => {
    const surface = root.current;
    if (!surface || reduced || !window.IntersectionObserver || !Element.prototype.animate) return;
    const seen = new WeakSet<Element>();
    const running = new Set<Animation>();
    const observer = new IntersectionObserver(entries => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        observer.unobserve(entry.target);
        const element = entry.target as HTMLElement;
        if (element.closest('[data-state="inactive"], [hidden]')) continue;
        const order = Math.max(0, Array.from(element.parentElement?.children || []).indexOf(element));
        const animation = element.animate([
          { opacity: 0.65, translate: "0 14px" },
          { opacity: 1, translate: "0 0" },
        ], { duration: 420, delay: Math.min(order * 45, 180), easing: "cubic-bezier(.16,1,.3,1)" });
        running.add(animation);
        animation.onfinish = () => running.delete(animation);
        animation.oncancel = () => running.delete(animation);
      }
    }, { threshold: 0, rootMargin: "0px 0px -24px 0px" });
    const scan = () => {
      surface.querySelectorAll<HTMLElement>(targets).forEach(element => {
        if (seen.has(element)) return;
        seen.add(element);
        if (element.closest('[data-motion="off"]') || element.parentElement?.closest('[data-motion-reveal]') || element.matches('[data-slot="tabs-content"]')) return;
        if (element.matches("section") && element.querySelector(targets)) return;
        if (element.parentElement?.closest('[data-slot="card"], article')) return;
        if (element.getBoundingClientRect().top < window.innerHeight) return;
        observer.observe(element);
      });
    };
    scan();
    const mutations = new MutationObserver(scan);
    mutations.observe(surface, { childList: true, subtree: true });
    return () => { mutations.disconnect(); observer.disconnect(); running.forEach(animation => animation.cancel()); };
  }, [pathname, reduced]);

  return <div ref={root} className={className} data-page-surface={kind}>{children}</div>;
}
