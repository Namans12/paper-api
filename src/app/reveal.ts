import { useEffect } from 'react';

/**
 * Scroll-in reveals for any element marked `data-reveal`. Purely presentational: elements are only
 * hidden once this hook has run (it adds `reveal-ready` to <html>), so without JS, or with reduced
 * motion, everything is simply visible. Elements added later (new review cards, a receipt) are
 * picked up by a MutationObserver. The revealed flag is an attribute React never manages, so it
 * survives re-renders that rewrite className. A `--d` custom property on the element staggers its delay.
 */
export function useScrollReveal(): void {
  useEffect(() => {
    if (typeof IntersectionObserver === 'undefined') return;
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;
    const root = document.documentElement;

    const io = new IntersectionObserver((entries) => {
      for (const e of entries) {
        if (!e.isIntersecting) continue;
        e.target.setAttribute('data-revealed', '');
        io.unobserve(e.target);
      }
    }, { rootMargin: '0px 0px -6% 0px', threshold: 0.08 });

    const scan = (node: ParentNode) => {
      node.querySelectorAll?.('[data-reveal]:not([data-revealed])').forEach((el) => io.observe(el));
    };
    scan(document);
    root.classList.add('reveal-ready');

    const mo = new MutationObserver((records) => {
      for (const r of records) {
        r.addedNodes.forEach((n) => {
          if (!(n instanceof Element)) return;
          if (n.matches('[data-reveal]:not([data-revealed])')) io.observe(n);
          scan(n);
        });
      }
    });
    mo.observe(document.body, { childList: true, subtree: true });

    return () => {
      io.disconnect();
      mo.disconnect();
      root.classList.remove('reveal-ready');
    };
  }, []);
}
