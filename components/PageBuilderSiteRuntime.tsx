"use client";

// Managed by PageBuilder and replaced automatically. Do not edit it.
// Loads the tracking scripts set in the editor's Settings, shows the site's popups and counts
// page views for the PageBuilder dashboard. It does nothing inside the editor's preview.
import { useEffect, useRef } from "react";
import { usePathname } from "next/navigation";

const RUNTIME_SRC = "https://pagebuilder.gg/api/public/site-builder/runtime/abdd0582-f25b-4b6f-bd2a-c39d604f5cbc.js";

type SiteRuntime = { track: (route: string) => void };

export default function PageBuilderSiteRuntime() {
  const pathname = usePathname();
  const isFirstRun = useRef(true);
  const fromPopState = useRef(false);
  useEffect(() => {
    const onPopState = () => {
      fromPopState.current = window.location.pathname !== pathname;
    };
    window.addEventListener("popstate", onPopState);
    return () => window.removeEventListener("popstate", onPopState);
  }, [pathname]);
  useEffect(() => {
    if (window.parent !== window) return;
    // In-app links scroll to the top. The first paint and back/forward keep the
    // browser's own position, and a hash stays on its anchor.
    const skipScroll = isFirstRun.current || fromPopState.current;
    isFirstRun.current = false;
    fromPopState.current = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    if (!window.location.hash && !skipScroll) {
      timer = setTimeout(() => {
        window.scrollTo({ top: 0, left: 0, behavior: "instant" });
      }, 0);
    }
    const host = window as unknown as { __pbSite?: SiteRuntime };
    if (host.__pbSite) {
      host.__pbSite.track(pathname);
    } else if (!document.querySelector("script[data-pb-site-runtime]")) {
      const script = document.createElement("script");
      script.src = RUNTIME_SRC;
      script.async = true;
      script.dataset.pbSiteRuntime = "true";
      document.head.appendChild(script);
    }
    return () => {
      if (timer !== undefined) clearTimeout(timer);
    };
  }, [pathname]);
  return null;
}
