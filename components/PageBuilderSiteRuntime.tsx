"use client";

// Managed by PageBuilder and replaced automatically. Do not edit it.
// Loads the tracking scripts set in the editor's Settings, shows the site's popups and counts
// page views for the PageBuilder dashboard. It does nothing inside the editor's preview.
import { useEffect, useRef } from "react";
import { usePathname } from "next/navigation";

const RUNTIME_SRC = "https://pagebuilder.gg/api/public/site-builder/runtime/abdd0582-f25b-4b6f-bd2a-c39d604f5cbc.js";

type SiteRuntime = { track: (route: string) => void; reinitEmbeds?: () => void };

type SenderFormsApi = {
  render?: (formId?: string) => void;
  destroy?: (formId?: string) => void;
};

type EmbedHostWindow = Window & {
  __pbSite?: SiteRuntime;
  Sender?: string;
  sender?: ((...args: unknown[]) => void) & { q?: unknown[] };
  senderForms?: SenderFormsApi;
  senderFormsLoaded?: boolean;
  senderObjects?: { forms?: Array<{ id?: string | number; hash_id?: string; embed_hash?: string } | null> };
  [key: string]: unknown;
};

const SENDER_FIELD_SELECTOR = ".sender-form-field";
const SENDER_SCRIPT_SELECTOR = 'script[src*="cdn.sender.net/accounts_resources/universal.js"]';
const senderAttempts = new WeakMap<Element, { count: number; lastAt: number }>();

function isSenderFieldPopulated(el: Element): boolean {
  if (el.children.length > 0) return true;
  return Boolean(el.shadowRoot && el.shadowRoot.childNodes.length > 0);
}

function takeSenderAttempt(el: Element): boolean {
  const now = Date.now();
  const prev = senderAttempts.get(el);
  if (prev) {
    if (prev.count >= 2 || now - prev.lastAt < 400) return false;
    senderAttempts.set(el, { count: prev.count + 1, lastAt: now });
    return true;
  }
  senderAttempts.set(el, { count: 1, lastAt: now });
  return true;
}

// Sender's render/destroy API is keyed by the form's hash_id, but the embed snippet's
// data-sender-form-id carries the form's embed_hash. Map the attribute through
// window.senderObjects so a re-render after soft navigation reaches the right form.
function senderRenderKey(rawId: string): string {
  try {
    const forms = (window as unknown as EmbedHostWindow).senderObjects?.forms;
    if (Array.isArray(forms)) {
      for (const form of forms) {
        if (!form) continue;
        const plainId = form.id !== undefined && form.id !== null ? String(form.id) : "";
        if (form.embed_hash === rawId || form.hash_id === rawId || (plainId !== "" && plainId === rawId)) {
          return form.hash_id || plainId || rawId;
        }
      }
    }
  } catch {}
  return rawId;
}

function reinitSenderFormsInPage(onNeedLoad: () => void): void {
  try {
    const fields = Array.from(document.querySelectorAll(SENDER_FIELD_SELECTOR));
    if (fields.length === 0) return;
    const renderedIds = new Set<string>();
    const emptyFields: Element[] = [];
    for (const field of fields) {
      const formId = (field.getAttribute("data-sender-form-id") ?? "").trim();
      if (isSenderFieldPopulated(field)) {
        if (formId) renderedIds.add(senderRenderKey(formId));
      } else {
        emptyFields.push(field);
      }
    }
    if (emptyFields.length === 0) return;
    const host = window as unknown as EmbedHostWindow;
    const senderForms = host.senderForms;
    const hasRender = typeof senderForms?.render === "function";
    const senderName = typeof host.Sender === "string" && host.Sender ? host.Sender : "sender";
    const candidate = host[senderName] ?? host.sender;
    const senderFn = typeof candidate === "function" ? (candidate as ((...args: unknown[]) => void) & { q?: unknown[] }) : null;
    const hasUniversalScript = document.querySelector(SENDER_SCRIPT_SELECTOR) !== null;
    if (!hasRender && !senderFn && !hasUniversalScript) return;
    if (hasRender && senderForms?.render) {
      const calledIds = new Set<string>();
      let needBareRender = false;
      for (const field of emptyFields) {
        if (!takeSenderAttempt(field)) continue;
        const rawFormId = (field.getAttribute("data-sender-form-id") ?? "").trim();
        const formId = rawFormId ? senderRenderKey(rawFormId) : "";
        if (formId) {
          if (calledIds.has(formId)) continue;
          calledIds.add(formId);
          if (typeof senderForms.destroy === "function" && !renderedIds.has(formId)) {
            try { senderForms.destroy(formId); } catch {}
          }
          try { senderForms.render(formId); } catch {}
        } else {
          needBareRender = true;
        }
      }
      if (needBareRender) {
        try { senderForms.render(); } catch {}
      }
      return;
    }
    const senderReady = Boolean(host.senderFormsLoaded) || (senderFn !== null && !Array.isArray(senderFn.q));
    if (!senderReady) {
      onNeedLoad();
      return;
    }
    let hasEligible = false;
    for (const field of emptyFields) {
      if (takeSenderAttempt(field)) hasEligible = true;
    }
    if (hasEligible && senderFn) {
      try { senderFn("loadForms"); } catch {}
    }
  } catch {}
}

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
  // Reinitializes third-party form embeds (such as Sender.net .sender-form-field) after soft
  // client-side route transitions inside preview iframes or before the published runtime loads.
  useEffect(() => {
    const host = window as unknown as EmbedHostWindow;
    if (window.parent === window && host.__pbSite) return;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let loadWired = false;
    let watchedScript: Element | null = null;
    let observer: MutationObserver | null = null;
    const stop = () => {
      if (timer !== undefined) {
        clearTimeout(timer);
        timer = undefined;
      }
      observer?.disconnect();
      observer = null;
      if (loadWired) {
        window.removeEventListener("onSenderFormsLoaded", onLoaded);
        watchedScript?.removeEventListener("load", onLoaded);
        loadWired = false;
        watchedScript = null;
      }
    };
    const onLoaded = () => {
      if (window.parent === window && host.__pbSite) {
        stop();
        return;
      }
      schedule(0);
    };
    const wireLoad = () => {
      if (loadWired) return;
      loadWired = true;
      window.addEventListener("onSenderFormsLoaded", onLoaded);
      watchedScript = document.querySelector(SENDER_SCRIPT_SELECTOR);
      watchedScript?.addEventListener("load", onLoaded);
    };
    const schedule = (delay: number) => {
      if (window.parent === window && host.__pbSite) {
        stop();
        return;
      }
      if (timer !== undefined) clearTimeout(timer);
      timer = setTimeout(() => {
        timer = undefined;
        if (window.parent === window && host.__pbSite) {
          stop();
          return;
        }
        reinitSenderFormsInPage(wireLoad);
      }, delay);
    };
    schedule(50);
    if (!(window.parent === window && host.__pbSite) && typeof MutationObserver !== "undefined" && document.body) {
      observer = new MutationObserver((records) => {
        if (window.parent === window && host.__pbSite) {
          stop();
          return;
        }
        for (const record of records) {
          for (const node of Array.from(record.addedNodes)) {
            if (node instanceof Element && (node.matches(SENDER_FIELD_SELECTOR) || node.querySelector(SENDER_FIELD_SELECTOR) !== null)) {
              schedule(50);
              return;
            }
          }
        }
      });
      observer.observe(document.body, { childList: true, subtree: true });
    }
    return stop;
  }, [pathname]);
  return null;
}
