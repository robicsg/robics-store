"use client";

// Lets the PageBuilder editor select, edit and preview changes in the live preview.
// It only runs inside the editor's preview frame and is not rendered on the published site.
// This file is managed by PageBuilder and is replaced automatically. Do not edit it.
import { useEffect } from "react";
import { usePathname, useRouter } from "next/navigation";


type PreviewGuardWindow = Window & { __pbPreviewGuard?: { ready: () => void } };
if (process.env.NODE_ENV !== "production" && typeof window !== "undefined" && window.parent !== window && !(window as PreviewGuardWindow).__pbPreviewGuard) {
  const sendProblem = (message: Record<string, unknown>) => window.parent.postMessage(message, "*");
  const portalSelector = "nextjs-portal, vite-error-overlay";
  const sheet = document.createElement("style");
  sheet.dataset.pbOverlay = "true";
  sheet.textContent = portalSelector + "{display:none!important}";
  document.head.appendChild(sheet);

  let mounted = false;
  let snapshot: HTMLElement | null = null;
  let snapshotStyles: Element[] = [];
  let scrollX = 0;
  let scrollY = 0;
  let fallback: HTMLElement | null = null;
  let problem = "";
  let problemKind = "page";
  let reported = false;
  let reportTimer = 0;
  let captureTimer = 0;
  let recoverTimer = 0;
  let captureNeeded = true;
  let renderRevision = 0;
  let problemRevision = 0;
  const watched = new WeakSet<ShadowRoot>();
  const copyContent = (source: Element): HTMLElement => {
    // Copy presentation only. Cloning custom elements can run constructors;
    // copied embeds, scripts and event attributes must not run a second app.
    const copy = document.createElementNS(source.namespaceURI, source.localName.includes("-") ? "div" : source.localName) as HTMLElement;
    for (const attr of source.attributes) {
      if (!/^on/i.test(attr.name) && !["autofocus", "autoplay", "data-pb-editing", "data-pb-drag-source"].includes(attr.name)) copy.setAttribute(attr.name, attr.value);
    }
    for (const child of source.childNodes) {
      if (child instanceof Element) {
        if (!child.matches("script, noscript, iframe, object, embed, nextjs-portal, vite-error-overlay, [data-pb-overlay]")) copy.appendChild(copyContent(child));
      } else if (child.nodeType === Node.TEXT_NODE) copy.appendChild(document.createTextNode(child.textContent || ""));
    }
    return copy;
  };
  const isErrorDocument = () => document.documentElement.id === "__next_error__" ||
    !!document.querySelector("#__next_error__") ||
    /^Application error: a (?:client|server)-side exception/i.test(document.body?.innerText?.trim() || "");
  const capture = () => {
    if (!mounted || problem || fallback || !document.body || isErrorDocument()) return;
    // Very large pages use the neutral recovery screen instead of repeatedly
    // duplicating an unbounded DOM while the user edits.
    if (document.body.getElementsByTagName("*").length > 8000) {
      snapshot = null;
      snapshotStyles = [];
      captureNeeded = false;
      return;
    }
    const copy = copyContent(document.body);
    if (!copy.textContent?.trim() && !copy.querySelector("img, canvas, video, svg")) return;
    snapshot = copy;
    snapshotStyles = Array.from(document.head.querySelectorAll('style:not([data-pb-overlay]), link[rel="stylesheet"]')).map((node) => node.cloneNode(true) as Element);
    scrollX = window.scrollX;
    scrollY = window.scrollY;
    captureNeeded = false;
  };
  const showFallback = () => {
    if (fallback?.isConnected) return;
    fallback = document.createElement("div");
    fallback.dataset.pbOverlay = "true";
    fallback.dataset.pbPreviewFallback = "true";
    fallback.style.cssText = "position:fixed!important;inset:0!important;z-index:2147483647!important;background:white!important;overflow:hidden!important;pointer-events:auto!important";
    // A separate, inert tree keeps copied IDs and controls away from the app.
    // The real React DOM is never restored, overwritten or used as a snapshot.
    const shadow = fallback.attachShadow({ mode: "open" });
    const style = document.createElement("style");
    style.textContent = ":host{all:initial} .pb-snapshot{position:absolute;inset:0;overflow:hidden;pointer-events:none} .pb-note{position:absolute;right:16px;bottom:16px;padding:8px 12px;border:1px solid #e7e5e4;border-radius:8px;background:#fff;color:#57534e;font:13px/1.4 system-ui;box-shadow:0 2px 12px #0001}";
    shadow.append(style, ...snapshotStyles.map((node) => node.cloneNode(true)));
    if (snapshot) {
      const holder = document.createElement("div");
      holder.className = "pb-snapshot";
      holder.setAttribute("inert", "");
      const copy = snapshot.cloneNode(true) as HTMLElement;
      copy.style.transform = "translate(" + -scrollX + "px," + -scrollY + "px)";
      holder.appendChild(copy);
      shadow.appendChild(holder);
    }
    const note = document.createElement("div");
    note.className = "pb-note";
    note.role = "status";
    note.textContent = snapshot ? "Updating preview…" : "Preparing your preview…";
    shadow.appendChild(note);
    document.documentElement.appendChild(fallback);
  };
  const clearProblem = () => {
    recoverTimer = 0;
    window.clearTimeout(reportTimer);
    problem = "";
    fallback?.remove();
    fallback = null;
    if (reported) sendProblem({ type: "pagebuilder:app-error-clear" });
    reported = false;
    capture();
  };
  const fail = (message: string, kind: string) => {
    window.clearTimeout(recoverTimer);
    recoverTimer = 0;
    window.clearTimeout(captureTimer);
    showFallback();
    const text = message.replace(/\s+/g, " ").trim().slice(0, 700);
    if (text === problem) return;
    problem = text || "The preview needs another update.";
    problemKind = kind;
    problemRevision = renderRevision;
    window.clearTimeout(reportTimer);
    // Compilation can briefly fail between related file writes. Only lasting
    // problems reach the editor's repair UI; the canvas never shows the panel.
    reportTimer = window.setTimeout(() => {
      reported = true;
      const note = fallback?.shadowRoot?.querySelector(".pb-note");
      if (note) note.textContent = "Preview is waiting for an update";
      sendProblem({ type: "pagebuilder:app-error", kind: problemKind, message: problem, pathname: window.location.pathname });
    }, 3000);
  };
  const check = () => {
    if (typeof document === "undefined" || !document.documentElement) return;
    if (!sheet.isConnected) document.head.appendChild(sheet);
    let panel: Element | null = null;
    for (const portal of document.querySelectorAll(portalSelector)) {
      if (portal.shadowRoot) {
        if (!watched.has(portal.shadowRoot)) {
          watched.add(portal.shadowRoot);
          new MutationObserver(check).observe(portal.shadowRoot, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ["style", "class", "hidden", "aria-hidden"] });
        }
        for (const candidate of portal.shadowRoot.querySelectorAll("[data-nextjs-dialog], [data-nextjs-error-overlay], [role='dialog'], .backdrop")) {
          // Next retains dismissed dialogs in its shadow tree. Hydration issues
          // are recoverable and must not freeze an otherwise working canvas.
          if (candidate.querySelector("[data-nextjs-error-label-group]")?.textContent?.includes("Recoverable Error")) continue;
          let hidden = false;
          for (let node: Element | null = candidate; node; node = node.parentElement) {
            if (node.hasAttribute("hidden") || node.getAttribute("aria-hidden") === "true" || window.getComputedStyle(node).display === "none") hidden = true;
          }
          if (!hidden) panel = candidate;
        }
      }
    }
    if (panel || isErrorDocument()) {
      const content = panel || document.body;
      fail((content as HTMLElement)?.innerText || content?.textContent || "The preview could not be built.", "build");
    } else if (problem) {
      // Wait for a stable rendered document, rather than showing a blank frame
      // between the error panel disappearing and React finishing its refresh.
      if (mounted && (problemKind === "build" || renderRevision !== problemRevision) && document.body?.querySelector("main, h1, h2, form, img, canvas, button, [data-pb-ready]")) {
        if (!recoverTimer) recoverTimer = window.setTimeout(clearProblem, 350);
      }
    } else if (captureNeeded) {
      window.clearTimeout(captureTimer);
      captureTimer = window.setTimeout(capture, 200);
    }
  };
  // The observer runs before paint, including when a portal's shadow tree is
  // created or the React root disappears. The poll covers shadow attachment.
  new MutationObserver((records) => {
    if (typeof document === "undefined" || !document.documentElement) return;
    if (records.every((record) => (record.target instanceof Element ? record.target : record.target.parentElement)?.closest("[data-pb-overlay]"))) return;
    captureNeeded = true;
    if (records.some((record) => document.body?.contains(record.target) &&
      !(record.target instanceof Element ? record.target : record.target.parentElement)?.closest("[data-pb-overlay], nextjs-portal, vite-error-overlay") &&
      (record.type !== "childList" || [...record.addedNodes, ...record.removedNodes].some((node) => !(node instanceof Element) || !node.matches("[data-pb-overlay], nextjs-portal, vite-error-overlay"))))) renderRevision++;
    check();
  }).observe(document.documentElement, { childList: true, subtree: true, characterData: true });
  window.addEventListener("error", (event) => {
    // A failed image, font or third-party script bubbles as an error whose target is that
    // element. The page itself is still there. Covering it shows a blank "Updating preview…"
    // and the canvas cannot be clicked.
    if (event.target instanceof Element) return;
    // A script from another site (an imported page's widgets, a tracking tag) that throws is
    // reported by the browser only as "Script error.", with no details. The page itself still
    // renders, and nothing in the site's own files can fix it, so it is not a preview failure.
    if (!event.error && /^script error\.?$/i.test((event.message || "").trim())) return;
    fail(event.message || "The page stopped with an error.", "page");
  });
  window.addEventListener("unhandledrejection", (event) => {
    const reason: unknown = event.reason;
    fail(reason instanceof Error ? reason.message : typeof reason === "string" ? reason : "Something the page was waiting for failed.", "page");
  });
  window.addEventListener("pagehide", () => sendProblem({ type: "pagebuilder:preview-reloading" }));
  window.addEventListener("pageshow", (event) => {
    if (event.persisted) {
      sendProblem({ type: "pagebuilder:bridge-ready", version: 19 });
      (window as PreviewGuardWindow).__pbPreviewGuard?.ready();
    }
  });
  window.addEventListener("message", (event) => {
    if (event.source === window.parent && event.data?.type === "pagebuilder:busy" && event.data.busy === true) capture();
  });
  window.setInterval(check, 500);
  (window as PreviewGuardWindow).__pbPreviewGuard = { ready: () => {
    mounted = true;
    renderRevision++;
    if (reported && problem) sendProblem({ type: "pagebuilder:app-error", kind: problemKind, message: problem, pathname: window.location.pathname });
    check();
  } };
  check();
}


type Path = number[];
type EditableElement = HTMLElement | SVGElement;

function isEditableElement(node: unknown): node is EditableElement {
  return node instanceof HTMLElement || (node instanceof SVGElement && node.tagName.toLowerCase() === "svg");
}

const STYLE_KEYS = [
  "color", "backgroundColor", "fontSize", "fontWeight", "fontStyle", "textAlign", "lineHeight", "letterSpacing",
  "paddingTop", "paddingRight", "paddingBottom", "paddingLeft",
  "marginTop", "marginRight", "marginBottom", "marginLeft",
  "borderRadius", "borderWidth", "borderColor", "borderStyle", "opacity", "width", "maxWidth",
] as const;

// Copied onto the box used to edit text in place, so it looks like the element it covers.
const TEXT_KEYS = [
  "fontFamily", "fontSize", "fontWeight", "fontStyle", "lineHeight", "letterSpacing", "textAlign", "textTransform",
  "color", "backgroundColor", "backgroundImage", "paddingTop", "paddingRight", "paddingBottom", "paddingLeft",
  "borderRadius", "borderWidth", "borderStyle", "borderColor", "whiteSpace",
] as const;

const SKIP_TAGS = new Set(["SCRIPT", "STYLE", "LINK", "META", "NOSCRIPT", "TEMPLATE", "NEXT-ROUTE-ANNOUNCER"]);
// The same colours, sizes and icons as the Page Builder canvas.
// The canvas opens with AI Select on, as Page Builder's does, so outlines and name tags use its
// purple; the pencil and the grip keep Page Builder's blue.
const SELECT = "#7C3AED";
const HOVER = "rgba(124, 58, 237, 0.72)";
const SECTION_FRAME = "rgba(124, 58, 237, 0.52)";
const ACCENT = "#2563EB";
const ACCENT_HOVER = "#1D4ED8";
const AI_ACTION = "#F59E0B";
const AI_ACTION_HOVER = "#D97706";
const TOP = "2147483647";
const CONTROL_SIZE = 28;
const DELETE_HOLD_MS = 1100;

const SVG_OPEN = '<svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">';
const PENCIL_ICON = SVG_OPEN + '<path d="M17 3a2.85 2.83 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5Z"/><path d="m15 5 4 4"/></svg>';
const CHAT_ICON = SVG_OPEN + '<path d="M21 15a4 4 0 0 1-4 4H8l-5 3V7a4 4 0 0 1 4-4h10a4 4 0 0 1 4 4z"/></svg>';
const ZAP_ICON = SVG_OPEN + '<path d="M4 14a1 1 0 0 1-.78-1.63l9.9-10.2a.5.5 0 0 1 .86.46l-1.92 6.02A1 1 0 0 0 13 10h7a1 1 0 0 1 .78 1.63l-9.9 10.2a.5.5 0 0 1-.86-.46l1.92-6.02A1 1 0 0 0 11 14z"/></svg>';
const TRASH_ICON = SVG_OPEN + '<path d="M3 6h18"/><path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2"/><path d="M19 6l-1 14c-.1 1.1-1 2-2.1 2H8.1C7 22 6.1 21.1 6 20L5 6"/><path d="M10 11v6"/><path d="M14 11v6"/></svg>';
const GRIP_ICON = '<svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="9" cy="6" r="1"/><circle cx="15" cy="6" r="1"/><circle cx="9" cy="12" r="1"/><circle cx="15" cy="12" r="1"/><circle cx="9" cy="18" r="1"/><circle cx="15" cy="18" r="1"/></svg>';

const ELEMENT_LABELS: Record<string, string> = {
  a: "Link", article: "Article", aside: "Sidebar", button: "Button", div: "Container", footer: "Footer", form: "Form",
  h1: "Heading 1", h2: "Heading 2", h3: "Heading 3", h4: "Heading 4", h5: "Heading 5", h6: "Heading 6", header: "Header",
  img: "Image", input: "Input", li: "List item", main: "Main content", nav: "Navigation", ol: "Numbered list", p: "Paragraph",
  section: "Section", select: "Select", span: "Text", svg: "Icon", textarea: "Text area", ul: "List", video: "Video",
};

function canvasLabel(element: EditableElement): string {
  const type = ELEMENT_LABELS[element.tagName.toLowerCase()] ?? "Element";
  const explicit = (element.getAttribute("aria-label") || element.getAttribute("title") || "").replace(/[-_]+/g, " ").replace(/\s+/g, " ").trim();
  if (!explicit || explicit.toLowerCase() === type.toLowerCase()) return type;
  return type + " · " + explicit.slice(0, 42) + (explicit.length > 42 ? "…" : "");
}

// The section an element belongs to: a <section>, or whatever sits directly inside <main>;
// otherwise the page's own header or footer.
function sectionOf(element: EditableElement | null): HTMLElement | null {
  let node: Element | null = element;
  while (node && node !== document.body) {
    const parent: HTMLElement | null = node.parentElement;
    if (node instanceof HTMLElement && (node.tagName === "SECTION" || parent?.tagName === "MAIN")) return node;
    if (node instanceof HTMLElement && parent === document.body && (node.tagName === "HEADER" || node.tagName === "FOOTER")) return node;
    node = parent;
  }
  return null;
}

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

// Keeps a control on its corner of the selection without letting it leave the page.
function controlPosition(role: "style" | "ai" | "delete", rect: DOMRect): { top: number; left: number } {
  const maxLeft = Math.max(6, window.innerWidth - CONTROL_SIZE - 6);
  const maxTop = Math.max(6, window.innerHeight - CONTROL_SIZE - 38);
  const right = clamp(rect.right - CONTROL_SIZE, 6, maxLeft);
  const left = clamp(rect.left, 6, maxLeft);
  const topOutside = rect.top - CONTROL_SIZE - 8;
  const bottomOutside = rect.bottom + 8;
  const hasTop = topOutside >= 6;
  const hasBottom = bottomOutside <= maxTop;
  if (role === "style") {
    if (hasTop) return { top: topOutside, left: right };
    if (hasBottom) return { top: bottomOutside, left: clamp(right - CONTROL_SIZE - 4, 6, maxLeft) };
    return { top: 6, left: right };
  }
  if (role === "ai") {
    if (hasBottom) return { top: bottomOutside, left };
    if (hasTop) return { top: topOutside, left: clamp(right - (CONTROL_SIZE + 4) * 2, 6, maxLeft) };
    return { top: maxTop, left };
  }
  if (hasBottom) return { top: bottomOutside, left: right };
  if (hasTop) return { top: topOutside, left: clamp(right - CONTROL_SIZE - 4, 6, maxLeft) };
  return { top: maxTop, left: right };
}

function isOverlay(node: Element | null): boolean {
  return !!node && node.closest("[data-pb-overlay]") !== null;
}

// GroovePages paints these over a whole section. They are not drop targets.
// Keep the names in step with server/advanced/decorativeLayer.ts.
const DECORATIVE_LAYER = "[data-section-overlay],[data-gp-component='pattern-background'],[data-gp-component='video-background'],[data-gp-component='video-overlay']";

function isDecorativeLayer(node: Element | null): boolean {
  return !!node && typeof node.closest === "function" && node.closest(DECORATIVE_LAYER) !== null;
}

// GroovePages mobile hamburger and submenu carets: let clicks open and close the menu in the
// editor mobile preview so every nav link can be viewed and edited, while still selecting it.
function grooveMenuControl(node: Element | null): HTMLElement | null {
  if (!node || typeof node.closest !== "function") return null;
  if (!document.querySelector('[data-gp-navmenu-id],[data-gp-component*="navbar"],[data-gp-component="navmenu"],.data-gp-navmenu-container,[data-gp-block],body.gpblsh,script[src*="navmenu-lib"]')) {
    return null;
  }
  const control = node.closest("[data-menu-toggle],[data-dropdown-caret]");
  if (!(control instanceof HTMLElement) || isOverlay(control)) return null;
  if (control.hasAttribute("data-dropdown-caret")) {
    return control.closest(".gp-navmenu-dropdown-parent") ? control : null;
  }
  const nav = control.closest('[data-gp-component*="navbar"],[data-gp-block]');
  if (nav && nav.querySelector("[data-collapse]")) return control;
  const fallback = control.closest('[data-navbar],header,nav,section');
  if (!fallback || !fallback.querySelector("[data-collapse]")) return null;
  return fallback.querySelector('[data-gp-navmenu-id],[data-gp-component*="navbar"],[data-gp-component="navmenu"],.data-gp-navmenu-container,script[src*="navmenu-lib"]')
    ? control
    : null;
}

function pathOf(element: Element): Path {
  const path: Path = [];
  let node: Element | null = element;
  while (node && node !== document.body) {
    const parent: Element | null = node.parentElement;
    if (!parent) break;
    path.unshift(Array.prototype.indexOf.call(parent.children, node));
    node = parent;
  }
  return path;
}

function elementAt(path: Path): EditableElement | null {
  let node: Element | null = document.body;
  for (const index of path) {
    node = node?.children[index] ?? null;
    if (!node) return null;
  }
  return isEditableElement(node) ? node : null;
}

function labelFor(element: Element): string {
  const own = Array.from(element.childNodes)
    .filter((node) => node.nodeType === Node.TEXT_NODE)
    .map((node) => node.textContent ?? "")
    .join(" ")
    .trim();
  const text = own || (element.children.length === 0 ? (element.textContent ?? "").trim() : "");
  return text.replace(/\s+/g, " ").slice(0, 60);
}

// Text as the site's source writes it. innerText follows CSS text-transform, so an uppercase label
// reads "FREE GUIDE" while its source says "Free guide" and a save could not find it. Only the case
// differs: textContent is used just when a transform is set on the element.
function writtenText(element: HTMLElement, transformed: boolean): string {
  return (transformed ? element.textContent : element.innerText) ?? "";
}

function isTransformed(element: HTMLElement): boolean {
  const transform = window.getComputedStyle(element).textTransform;
  return !!transform && transform !== "none";
}

// Text can be typed in place when the element holds only text.
function isTextEditable(element: EditableElement): boolean {
  return element instanceof HTMLElement && element.children.length === 0 && (element.innerText ?? "").trim().length > 0 && !(element instanceof HTMLImageElement);
}

// Words styled on their own inside a line of text, such as a coloured <span> in a headline.
const INLINE_TEXT_TAGS = new Set(["A", "ABBR", "B", "BR", "CODE", "EM", "I", "MARK", "S", "SMALL", "SPAN", "STRONG", "SUB", "SUP", "U"]);

// A line of text with a styled part: it cannot be typed over as one plain box without losing the styling.
function hasStyledParts(element: EditableElement): boolean {
  if (!(element instanceof HTMLElement) || element.children.length === 0 || (element.innerText ?? "").trim().length === 0) return false;
  return Array.from(element.children).every((child) => INLINE_TEXT_TAGS.has(child.tagName));
}

// Timers and frames for the canvas tools, run through bridgeSafe (below).
function safeTimeout(run: () => void, ms?: number): number {
  return window.setTimeout(bridgeSafe(run), ms);
}
function safeInterval(run: () => void, ms?: number): number {
  return window.setInterval(bridgeSafe(run), ms);
}
function safeFrame(run: () => void): number {
  return window.requestAnimationFrame(bridgeSafe(run));
}

// The editor's own canvas tools run inside the owner's page. A fault in them is logged here and
// never thrown into the page, where the preview would report it as a problem with the owner's site.
function bridgeSafe<A extends unknown[]>(run: (...args: A) => void): (...args: A) => void {
  return (...args: A) => {
    try {
      run(...args);
    } catch (error) {
      console.warn("[PageBuilder] The editor's canvas tools hit a problem. The page itself is not affected.", error);
    }
  };
}

// Named form controls can shadow native properties (for example name="id").
// Read attributes through the prototype so even name="getAttribute" is safe.
function attributeOf(element: Element, name: string): string | null {
  return Element.prototype.getAttribute.call(element, name);
}

function describe(element: EditableElement) {
  const computed = window.getComputedStyle(element);
  const styles: Record<string, string> = {};
  for (const key of STYLE_KEYS) styles[key] = computed[key as keyof CSSStyleDeclaration] as string;
  const image = element instanceof HTMLImageElement ? element : null;
  const link = element.closest("a");
  // Every computed property, so the editor's Style Editor reads the same values it would on the page itself.
  const all: Record<string, string> = {};
  for (let index = 0; index < computed.length; index += 1) {
    const name = computed[index];
    if (name.charAt(0) === "-") continue;
    all[name] = computed.getPropertyValue(name);
  }
  return {
    id: attributeOf(element, "id") || null,
    inlineStyle: (element.getAttribute("style") ?? "").slice(0, 4000),
    computed: all,
    tag: element.tagName.toLowerCase(),
    text: element instanceof HTMLElement ? (element.innerText ?? "").trim().slice(0, 400) : "",
    html: element.outerHTML.replace(/ data-pb-[a-z-]+="[^"]*"/g, "").slice(0, 6000),
    className: classOf(element).slice(0, 200),
    pathname: window.location.pathname,
    path: pathOf(element),
    styles,
    src: image ? image.currentSrc || image.src : null,
    alt: image ? image.alt : null,
    href: link ? link.getAttribute("href") : null,
    // Where the element is in the site's source, so a Style Editor change can be written there directly.
    ref: refOf(element),
  };
}

function buildTree(root: Element, budget: { left: number }, depth: number): unknown[] {
  const nodes: unknown[] = [];
  for (const child of Array.from(root.children)) {
    if (budget.left <= 0) break;
    if (SKIP_TAGS.has(child.tagName) || isOverlay(child)) continue;
    budget.left -= 1;
    nodes.push({
      tag: child.tagName.toLowerCase(),
      id: attributeOf(child, "id") || null,
      className: classOf(child).slice(0, 300),
      display: window.getComputedStyle(child).display,
      hidden: child.hasAttribute("hidden"),
      label: labelFor(child),
      path: pathOf(child),
      children: depth < 14 ? buildTree(child, budget, depth + 1) : [],
    });
  }
  return nodes;
}

function treeSnapshot(): { nodes: unknown[]; signature: string } | null {
  try {
    const nodes = buildTree(document.body, { left: 900 }, 0);
    return { nodes, signature: JSON.stringify(nodes) };
  } catch {
    // The optional editor outline must never break the app's own page when its
    // DOM contains an unexpected value or changes during inspection. Try later.
    return null;
  }
}

// Whether the page draws nothing a visitor could see: no text and no picture, video, frame or
// form control. The editor then shows its own "Your page is blank" panel over the canvas.
const VISIBLE_MEDIA = "img, svg, video, canvas, picture, iframe, input, textarea, select, button";

function pageIsBlank(): boolean {
  for (const child of Array.from(document.body.children)) {
    if (SKIP_TAGS.has(child.tagName) || isOverlay(child) || child.tagName === "NEXTJS-PORTAL") continue;
    if (!(child instanceof HTMLElement)) continue;
    if (child.innerText.trim().length > 0) return false;
    const media = child.matches(VISIBLE_MEDIA) ? [child] : Array.from(child.querySelectorAll(VISIBLE_MEDIA));
    if (media.some((element) => {
      const rect = element.getBoundingClientRect();
      return rect.width > 0 && rect.height > 0;
    })) return false;
  }
  return true;
}

// An outline drawn around an element: "gap" is the space between the element and the line.
function createOverlay(color: string, width: number, extra: string): HTMLDivElement {
  const box = document.createElement("div");
  box.dataset.pbOverlay = "true";
  box.style.cssText =
    "position:fixed;pointer-events:none;z-index:2147483646;display:none;box-sizing:border-box;" +
    "border:" + width + "px solid " + color + ";" + extra;
  document.body.appendChild(box);
  return box;
}

function place(box: HTMLDivElement, element: EditableElement | null, gap = 4) {
  if (!element || !element.isConnected) {
    box.style.display = "none";
    return;
  }
  const rect = element.getBoundingClientRect();
  box.style.display = "block";
  box.style.top = rect.top - gap + "px";
  box.style.left = rect.left - gap + "px";
  box.style.width = rect.width + gap * 2 + "px";
  box.style.height = rect.height + gap * 2 + "px";
}

// The small name tag on a hovered or selected element.
function createLabel(color: string): HTMLDivElement {
  const label = document.createElement("div");
  label.dataset.pbOverlay = "true";
  label.setAttribute("aria-hidden", "true");
  label.style.cssText =
    "position:fixed;max-width:180px;height:18px;display:none;align-items:center;padding:0 7px;overflow:hidden;color:white;" +
    "background:" + color + ";border:1px solid rgba(255,255,255,0.9);border-radius:4px;box-shadow:0 2px 7px rgba(15,23,42,0.2);" +
    'font:600 10px/1 -apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif;letter-spacing:0.01em;text-overflow:ellipsis;' +
    "white-space:nowrap;pointer-events:none;user-select:none;z-index:2147483646;box-sizing:border-box;";
  document.body.appendChild(label);
  return label;
}

function placeLabel(label: HTMLDivElement, element: EditableElement | null) {
  if (!element || !element.isConnected) {
    label.style.display = "none";
    return;
  }
  const rect = element.getBoundingClientRect();
  const text = canvasLabel(element);
  if (label.textContent !== text) label.textContent = text;
  label.style.display = "flex";
  label.style.top = Math.max(4, rect.top >= 26 ? rect.top - 22 : rect.top + 4) + "px";
  label.style.left = Math.max(4, Math.min(rect.left, window.innerWidth - 190)) + "px";
}

function createControl(icon: string, title: string, background: string, radius: string): HTMLButtonElement {
  const button = document.createElement("button");
  button.type = "button";
  button.dataset.pbOverlay = "true";
  button.title = title;
  button.setAttribute("aria-label", title);
  button.innerHTML = icon;
  button.style.cssText =
    "position:fixed;display:none;width:" + CONTROL_SIZE + "px;height:" + CONTROL_SIZE + "px;background:" + background + ";" +
    "border:2px solid white;border-radius:" + radius + ";cursor:pointer;align-items:center;justify-content:center;color:white;" +
    "box-shadow:0 2px 8px rgba(0,0,0,0.3);z-index:" + TOP + ";transition:transform 0.15s ease, background 0.15s ease;" +
    "padding:0;margin:0;box-sizing:border-box;user-select:none;touch-action:none;";
  document.body.appendChild(button);
  return button;
}

// ---- Resizing ------------------------------------------------------------------------------------
// The same plan as planCanvasResize in client/src/lib/canvasResize.ts (Page Builder's canvas);
// keep the two in step. Replaced elements keep a "height", everything else grows with "min-height".
const FIXED_HEIGHT_TAGS = new Set(["IMG", "VIDEO", "IFRAME", "CANVAS", "SVG", "PICTURE", "OBJECT", "EMBED"]);
const RESIZE_MIN = 16;
const RESIZE_FULL_SNAP = 8;

type ResizeEdge = "right" | "bottom";
interface ResizeStart {
  width: number;
  height: number;
  tagName: string;
  inlineHeight: string;
  parentWidth: number;
  widthOffset: number;
  heightOffset: number;
  noMaxWidth: boolean;
}

function canResize(element: EditableElement): boolean {
  const tag = element.tagName.toUpperCase();
  if (tag === "BODY" || tag === "HTML" || isOverlay(element) || sectionOf(element) === element) return false;
  const display = window.getComputedStyle(element).display;
  if (display === "inline" || display === "contents" || display === "none") return FIXED_HEIGHT_TAGS.has(tag);
  return true;
}

function sumPx(...values: string[]): number {
  let total = 0;
  for (const value of values) total += parseFloat(value) || 0;
  return total;
}

function readResizeStart(element: EditableElement): ResizeStart {
  const rect = element.getBoundingClientRect();
  const style = window.getComputedStyle(element);
  const borderBox = style.boxSizing === "border-box";
  const parent = element.parentElement;
  let parentWidth = 0;
  if (parent) {
    const parentStyle = window.getComputedStyle(parent);
    parentWidth = Math.max(0, parent.getBoundingClientRect().width - sumPx(parentStyle.paddingLeft, parentStyle.paddingRight, parentStyle.borderLeftWidth, parentStyle.borderRightWidth));
  }
  return {
    width: rect.width,
    height: rect.height,
    tagName: element.tagName,
    inlineHeight: element.style.height.trim(),
    parentWidth,
    widthOffset: borderBox ? 0 : sumPx(style.paddingLeft, style.paddingRight, style.borderLeftWidth, style.borderRightWidth),
    heightOffset: borderBox ? 0 : sumPx(style.paddingTop, style.paddingBottom, style.borderTopWidth, style.borderBottomWidth),
    noMaxWidth: !element.style.maxWidth && style.maxWidth === "none",
  };
}

function planResize(start: ResizeStart, edge: ResizeEdge, dx: number, dy: number): { styles: Record<string, string>; label: string } {
  const styles: Record<string, string> = {};
  let width = start.width;
  let height = start.height;
  let full = false;
  if (edge === "right") {
    width = Math.max(RESIZE_MIN, Math.round(start.width + dx));
    if (start.parentWidth > 0) {
      width = Math.min(width, Math.round(start.parentWidth));
      if (start.parentWidth - width <= RESIZE_FULL_SNAP) {
        width = Math.round(start.parentWidth);
        full = true;
      }
    }
    styles.width = full ? "100%" : Math.max(0, width - start.widthOffset) + "px";
    if (!full && start.noMaxWidth) styles["max-width"] = "100%";
  } else {
    height = Math.max(RESIZE_MIN, Math.round(start.height + dy));
    const property = FIXED_HEIGHT_TAGS.has(start.tagName.toUpperCase()) || (start.inlineHeight && start.inlineHeight !== "auto") ? "height" : "min-height";
    styles[property] = Math.max(0, height - start.heightOffset) + "px";
  }
  return { styles, label: (full ? "100%" : String(Math.round(width))) + " × " + Math.round(height) };
}

// ---- Drag and drop -----------------------------------------------------------------------------

// How far the pointer travels before a press on an element becomes a drag.
const DRAG_START_PX = 6;
// How long neighbours take to slide aside. While they do, the drag does not look for a new place;
// if the browser has not finished the slide by the second figure, it is cut short.
const GLIDE_MS = 170;
const GLIDE_LIMIT_MS = 420;
// Not counted as page content when the editor is told where an element sits.
const REF_SKIP = new Set(["SCRIPT", "STYLE", "LINK", "META", "NOSCRIPT", "TEMPLATE", "TITLE", "NEXT-ROUTE-ANNOUNCER", "NEXTJS-PORTAL"]);
const REF_ATTRS = ["href", "src", "alt", "type", "name", "placeholder", "aria-label"];
// Elements other things can be dropped into. Text, buttons and images are dropped next to instead.
const CONTAINER_TAGS = new Set(["DIV", "SECTION", "MAIN", "ARTICLE", "ASIDE", "HEADER", "FOOTER", "NAV", "FORM", "UL", "OL", "LI", "FIGURE", "FIELDSET", "DETAILS"]);
// Elements that stay where they are.
const FIXED_TAGS = new Set(["HTML", "BODY", "MAIN", "TR", "TD", "TH", "THEAD", "TBODY", "TFOOT", "OPTION", "OPTGROUP", "COL", "COLGROUP", "CAPTION"]);
// Pieces of a line of text: pressing on one drags the whole line.
const INLINE_TAGS = new Set(["SPAN", "STRONG", "EM", "B", "I", "U", "SMALL", "CODE", "MARK", "SUB", "SUP", "BR"]);
const TEXT_HOLDERS = "a,button,p,h1,h2,h3,h4,h5,h6,label,summary,svg";

function isReal(node: Element): boolean {
  return !REF_SKIP.has(node.tagName.toUpperCase()) && !node.hasAttribute("data-pb-overlay");
}

function realChildren(parent: Element): Element[] {
  return Array.from(parent.children).filter(isReal);
}

function collectText(node: Node, out: string[]) {
  node.childNodes.forEach((child) => {
    if (child.nodeType === Node.TEXT_NODE) out.push(child.textContent ?? "");
    else if (child.nodeType === Node.ELEMENT_NODE && isReal(child as Element)) collectText(child, out);
  });
}

// An element's text as it is written in the source: not what CSS turns it into, and without spacing.
function sourceText(node: Node): string {
  const out: string[] = [];
  collectText(node, out);
  return out.join("").replace(/\s+/g, "");
}

function classOf(element: Element): string {
  return (element.getAttribute("class") ?? "").replace(/\s+/g, " ").trim();
}

function levelOf(element: Element, limit: number) {
  const siblings = element.parentElement ? realChildren(element.parentElement) : [element];
  const text = sourceText(element);
  return {
    tag: element.tagName.toLowerCase(),
    id: attributeOf(element, "id") || null,
    className: classOf(element),
    text: text.slice(0, limit),
    textLength: text.length,
    index: Math.max(0, siblings.indexOf(element)),
    count: siblings.length,
    mark: element.hasAttribute("data-pb-page") ? "page" : null,
  };
}

// Where an element sits and what it looks like, in enough detail to find it in the site's source.
function refOf(element: Element) {
  const level = levelOf(element, 400);
  const ancestors: Array<ReturnType<typeof levelOf>> = [];
  for (let node = element.parentElement; node && node !== document.documentElement && ancestors.length < 48; node = node.parentElement) {
    ancestors.push(levelOf(node, 160));
    if (node === document.body) break;
  }
  const attrs: Record<string, string> = {};
  for (const name of REF_ATTRS) {
    const value = element.getAttribute(name);
    if (value !== null) attrs[name] = value.slice(0, 600);
  }
  const twins = Array.from(document.body.getElementsByTagName(element.tagName)).filter(
    (other) => !isOverlay(other) && classOf(other) === level.className && sourceText(other).slice(0, 400) === level.text,
  );
  return { ...level, attrs, ancestors, same: { index: Math.max(0, twins.indexOf(element)), count: Math.max(1, twins.length) } };
}

function signatureOf(element: Element): string {
  return element.tagName + "|" + classOf(element) + "|" + sourceText(element).slice(0, 300);
}

// The little the editor needs to name an element to the assistant, should a move need its help.
function lite(element: Element) {
  return {
    tag: element.tagName.toLowerCase(),
    text: (element.textContent ?? "").replace(/\s+/g, " ").trim().slice(0, 400),
    html: element.outerHTML.replace(/ data-pb-[a-z-]+="[^"]*"/g, "").slice(0, 6000),
    className: classOf(element).slice(0, 200),
    pathname: window.location.pathname,
    path: [] as Path,
  };
}

function hasBox(element: Element): boolean {
  const rect = element.getBoundingClientRect();
  return rect.width > 0 || rect.height > 0;
}

function canDrag(element: EditableElement): element is HTMLElement {
  if (!(element instanceof HTMLElement)) return false;
  const parent = element.parentElement;
  if (!parent || parent === document.body || parent === document.documentElement) return false;
  return !FIXED_TAGS.has(element.tagName.toUpperCase()) && !element.hasAttribute("data-pb-page") && !isOverlay(element);
}

// Whether "dragged" may become a child of "container".
function canHold(container: Element | null, dragged: HTMLElement | null): container is HTMLElement {
  if (!(container instanceof HTMLElement) || !CONTAINER_TAGS.has(container.tagName) || isOverlay(container) || isDecorativeLayer(container)) return false;
  if (container.closest(TEXT_HOLDERS)) return false;
  const list = container.tagName === "UL" || container.tagName === "OL";
  if (list !== (dragged?.tagName === "LI")) return false;
  return !dragged || !dragged.contains(container);
}

// Whether a container lays its children out side by side.
function isRow(container: HTMLElement, kids: Element[]): boolean {
  for (let index = 1; index < kids.length; index += 1) {
    const a = kids[index - 1].getBoundingClientRect();
    const b = kids[index].getBoundingClientRect();
    if (b.left >= a.right - 1 && Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > Math.min(a.height, b.height) * 0.5) return true;
  }
  if (kids.length >= 2) return false;
  const style = window.getComputedStyle(container);
  if (style.display.indexOf("flex") >= 0) return style.flexDirection.indexOf("column") !== 0;
  if (style.display.indexOf("grid") >= 0) return style.gridTemplateColumns.trim().split(/\s+/).length > 1;
  return kids.length === 1 && window.getComputedStyle(kids[0]).display.indexOf("inline") === 0;
}

// A <base href> aimed at the editor makes every relative request (the page,
// /api/product, images) hit PageBuilder instead of this preview. Drop those.
function dropEditorBase() {
  let parentOrigin = "";
  try {
    parentOrigin = window.parent.location.origin;
  } catch {
    parentOrigin = "";
  }
  const bases = Array.from(document.querySelectorAll("base[href]"));
  for (const base of bases) {
    let href: URL | null = null;
    try {
      href = new URL(base.getAttribute("href") || "", window.location.href);
    } catch {
      href = null;
    }
    if (!href) continue;
    const host = href.hostname.toLowerCase();
    const editorHost = host === "pagebuilder.gg" || host.endsWith(".pagebuilder.gg") || host === "appbuilder.scaleplus.gg" || host.endsWith(".appbuilder.scaleplus.gg");
    if (editorHost || (parentOrigin !== "" && href.origin === parentOrigin)) base.remove();
  }
}

export default function PageBuilderBridge() {
  const pathname = usePathname();
  const router = useRouter();

  useEffect(() => {
    if (window.parent === window) return;
    window.parent.postMessage({ type: "pagebuilder:navigated", pathname }, "*");
  }, [pathname]);

  useEffect(() => {
    if (window.parent === window) return;
    dropEditorBase();
    const send = (message: Record<string, unknown>) => window.parent.postMessage(message, "*");
    // If the canvas chrome below throws, the editor would keep the loaded page behind
    // "Updating preview…". Checking in still happens on the next turn.
    let bridgeAnnounced = false;
    const announceBridge = () => {
      if (bridgeAnnounced) return;
      bridgeAnnounced = true;
      send({ type: "pagebuilder:bridge-ready", version: 19 });
    };
    const announceTimer = window.setTimeout(bridgeSafe(announceBridge), 0);

    // In edit mode a click selects instead of following links, pressing buttons or sending forms.
    let editMode = false;
    let busy = false;
    let hovered: EditableElement | null = null;
    let selected: EditableElement | null = null;
    // Remembers the selected element's path and identity so HMR / React DOM replacement can
    // silently rebind to the new live node instead of dropping the selection.
    let selectedTarget: { path: Path; tag: string; id: string | null; scroll: boolean } | null = null;
    let rebindTimer = 0;
    const cancelRebind = () => {
      if (rebindTimer) {
        window.clearTimeout(rebindTimer);
        rebindTimer = 0;
      }
    };
    const clearSelectionState = (notify: boolean) => {
      cancelRebind();
      selected = null;
      selectedTarget = null;
      if (notify) send({ type: "pagebuilder:selection-cleared" });
    };
    // "before" is captured when editing starts: a hidden element reports no text of its own.
    type EditSession = { element: HTMLElement; box: HTMLDivElement; sent: boolean; before: ReturnType<typeof describe>; transformed: boolean };
    let editing: EditSession | null = null;

    // Style previews and editor-only rules live in their own stylesheet, keyed by data attributes,
    // so they never touch the inline styles React manages.
    const previews = new Map<EditableElement, Record<string, string>>();
    const previewSheet = document.createElement("style");
    previewSheet.dataset.pbOverlay = "true";
    document.head.appendChild(previewSheet);
    const editorSheet = document.createElement("style");
    editorSheet.dataset.pbOverlay = "true";
    editorSheet.textContent =
      'html[data-pb-mode="edit"] *{cursor:default !important}' +
      "[data-pb-editing]{visibility:hidden !important}" +
      "@keyframes pb-pulse{50%{opacity:.35}}" +
      "@keyframes pb-spin{to{transform:rotate(360deg)}}" +
      // Dragging: the original is hidden while its stand-in shows where it would land.
      "[data-pb-drag-source]{display:none !important}" +
      "[data-pb-ghost],[data-pb-ghost] *{pointer-events:none !important;animation:none !important}" +
      '[data-pb-ghost="copy"]{opacity:.5 !important;outline:2px solid ' + SELECT + " !important;outline-offset:3px !important}" +
      "html[data-pb-dragging],html[data-pb-dragging] *{cursor:grabbing !important;user-select:none !important}" +
      // The Style Editor's animation presets, so a chosen animation plays in the preview before it is saved.
      "@keyframes fadeIn{from{opacity:0}to{opacity:1}}@keyframes fadeInUp{from{opacity:0;transform:translateY(24px)}to{opacity:1;transform:none}}@keyframes fadeInDown{from{opacity:0;transform:translateY(-24px)}to{opacity:1;transform:none}}@keyframes fadeInLeft{from{opacity:0;transform:translateX(-24px)}to{opacity:1;transform:none}}@keyframes fadeInRight{from{opacity:0;transform:translateX(24px)}to{opacity:1;transform:none}}@keyframes slideInUp{from{transform:translateY(100%)}to{transform:none}}@keyframes slideInDown{from{transform:translateY(-100%)}to{transform:none}}@keyframes slideInLeft{from{transform:translateX(-100%)}to{transform:none}}@keyframes slideInRight{from{transform:translateX(100%)}to{transform:none}}@keyframes zoomIn{from{opacity:0;transform:scale(.6)}to{opacity:1;transform:none}}@keyframes bounce{0%,20%,50%,80%,100%{transform:translateY(0)}40%{transform:translateY(-18px)}60%{transform:translateY(-9px)}}@keyframes pulse{0%,100%{transform:scale(1)}50%{transform:scale(1.05)}}";
    document.head.appendChild(editorSheet);
    let previewCount = 0;
    // Previews for a screen size or a state (hover, focus, active), kept per element.
    const scoped = new Map<EditableElement, Array<{ viewport: string; state: string; declarations: Record<string, string> }>>();
    const writePreviews = () => {
      let css = "";
      for (const [element, rules] of scoped) {
        for (const rule of rules) {
          const declarations = Object.entries(rule.declarations)
            .map(([key, value]) => key.replace(/[^a-z-]/g, "") + ":" + String(value).replace(/[;{}]/g, "") + " !important")
            .join(";");
          const pseudo = rule.state === "hover" || rule.state === "focus" || rule.state === "active" ? ":" + rule.state : "";
          const block = '[data-pb-preview="' + element.dataset.pbPreview + '"]' + pseudo + "{" + declarations + "}";
          css += rule.viewport === "mobile" ? "@media(max-width:767px){" + block + "}"
            : rule.viewport === "tablet" ? "@media(min-width:768px) and (max-width:1023px){" + block + "}"
            : block;
        }
      }
      for (const [element, styles] of previews) {
        const declarations = Object.entries(styles)
          .map(([key, value]) => key.replace(/[A-Z]/g, (letter) => "-" + letter.toLowerCase()) + ":" + value.replace(/[;{}]/g, "") + " !important")
          .join(";");
        const selector = '[data-pb-preview="' + element.dataset.pbPreview + '"]';
        css += selector + "{" + declarations + "}";
        if (element.tagName.toLowerCase() === "svg" && typeof styles.color === "string" && styles.color.trim() !== "") {
          const extras: string[] = [];
          const computed = window.getComputedStyle(element);
          const strokeAttr = (element.getAttribute("stroke") ?? "").trim().toLowerCase();
          const fillAttr = (element.getAttribute("fill") ?? "").trim().toLowerCase();
          const computedStroke = (computed.stroke ?? "").trim().toLowerCase();
          const computedFill = (computed.fill ?? "").trim().toLowerCase();
          if (!("stroke" in styles) && ((strokeAttr && strokeAttr !== "none") || (computedStroke && computedStroke !== "none"))) {
            extras.push("stroke:currentColor !important");
          }
          const pureDefaultFill = !strokeAttr && !fillAttr && (!computedStroke || computedStroke === "none") && !element.querySelector("[stroke],[fill]");
          if (
            !("fill" in styles)
            && fillAttr !== "none"
            && (Boolean(fillAttr) || pureDefaultFill || (computedFill && computedFill !== "none" && computedFill !== "rgb(0, 0, 0)"))
          ) {
            extras.push("fill:currentColor !important");
          }
          if (extras.length > 0) css += selector + "{" + extras.join(";") + "}";
          css += selector + ' [stroke]:not([stroke="none"]){stroke:currentColor !important}';
          css += selector + ' [fill]:not([fill="none"]){fill:currentColor !important}';
          css += selector + ' [style*="stroke"]:not([style*="stroke:none"]):not([style*="stroke: none"]){stroke:currentColor !important}';
          css += selector + ' [style*="fill"]:not([style*="fill:none"]):not([style*="fill: none"]){fill:currentColor !important}';
        }
      }
      previewSheet.textContent = css;
    };

    const transferOverlays = (from: EditableElement | null, to: EditableElement) => {
      if (!from || from === to) return;
      const oldPreview = previews.get(from);
      if (oldPreview) {
        previews.delete(from);
        if (!to.dataset.pbPreview) to.dataset.pbPreview = String(++previewCount);
        previews.set(to, { ...oldPreview, ...previews.get(to) });
      }
      const oldScoped = scoped.get(from);
      if (oldScoped) {
        scoped.delete(from);
        if (!to.dataset.pbPreview) to.dataset.pbPreview = String(++previewCount);
        if (!scoped.has(to)) scoped.set(to, oldScoped);
      }
      if (oldPreview || oldScoped) writePreviews();
    };

    const resolveSelectedTarget = (target: { path: Path; tag: string; id: string | null }): EditableElement | null => {
      const candidate = elementAt(target.path);
      if (!candidate || !candidate.isConnected || isOverlay(candidate)) return null;
      if (candidate.tagName.toUpperCase() !== target.tag.toUpperCase()) return null;
      if (target.id) {
        const candidateId = attributeOf(candidate, "id") || null;
        if (candidateId && candidateId !== target.id) return null;
      }
      return candidate;
    };

    const hoverBox = createOverlay(HOVER, 1, "");
    const selectBox = createOverlay(SELECT, 2, "box-shadow:0 0 0 1px rgba(255,255,255,0.92);");
    const hoverLabel = createLabel(HOVER);
    const selectLabel = createLabel(SELECT);

    // The section under the pointer gets a frame and a tag; the editor draws its toolbar.
    const sectionFrame = createOverlay(SECTION_FRAME, 2, "");
    const sectionLabel = createLabel(SELECT);
    sectionLabel.textContent = "Section";
    let lastSection = "";
    const reportSection = (section: HTMLElement | null) => {
      const rect = section?.getBoundingClientRect();
      const message = section && rect
        ? { active: true, path: pathOf(section), selected: section === selected, rect: { top: rect.top, left: rect.left, width: rect.width, height: rect.height } }
        : { active: false };
      const signature = JSON.stringify(message);
      if (signature === lastSection) return;
      lastSection = signature;
      send({ type: "pagebuilder:section", ...message });
    };

    // While something is dragged, the container it would land in is outlined and named, and a
    // small tag follows the pointer.
    const dropBox = createOverlay(SELECT, 1, "border-style:dashed;border-radius:6px;background:rgba(124,58,237,0.03);");
    const dropLabel = createLabel(SELECT);
    const dragChip = document.createElement("div");
    dragChip.dataset.pbOverlay = "true";
    dragChip.setAttribute("aria-hidden", "true");
    dragChip.style.cssText =
      "position:fixed;top:0;left:0;display:none;align-items:center;max-width:220px;height:26px;padding:0 11px;overflow:hidden;color:white;" +
      "background:" + SELECT + ";border:1px solid rgba(255,255,255,0.9);border-radius:999px;box-shadow:0 6px 18px rgba(76,29,149,0.35);" +
      'font:600 11px/1 -apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif;white-space:nowrap;text-overflow:ellipsis;pointer-events:none;' +
      "user-select:none;z-index:" + TOP + ";will-change:transform;";
    document.body.appendChild(dragChip);
    // Shown when a dropped element is taking a while to save. The page stays usable underneath.
    const savingChip = document.createElement("div");
    savingChip.dataset.pbOverlay = "true";
    savingChip.setAttribute("role", "status");
    savingChip.style.cssText =
      "position:fixed;left:50%;bottom:18px;transform:translateX(-50%);display:none;align-items:center;gap:9px;padding:9px 15px;border-radius:999px;" +
      "background:#ffffff;color:#1f2937;font:500 12.5px/1.2 system-ui,-apple-system,Segoe UI,sans-serif;border:1px solid #e5e7eb;" +
      "box-shadow:0 6px 24px rgba(15,23,42,0.18);pointer-events:none;z-index:" + TOP + ";";
    const savingSpinner = document.createElement("span");
    savingSpinner.style.cssText =
      "width:14px;height:14px;border-radius:50%;border:2px solid #e9d5ff;border-top-color:#9333ea;animation:pb-spin .7s linear infinite;";
    savingChip.appendChild(savingSpinner);
    savingChip.appendChild(document.createTextNode("Saving your change"));
    document.body.appendChild(savingChip);

    // While a move, copy or delete is being saved the canvas is locked, with a spinner, so it is
    // clear something is happening and nothing else can be dragged in the meantime.
    const busyVeil = document.createElement("div");
    busyVeil.dataset.pbOverlay = "true";
    busyVeil.setAttribute("role", "status");
    busyVeil.style.cssText =
      "position:fixed;inset:0;z-index:" + TOP + ";display:none;align-items:center;justify-content:center;" +
      "background:rgba(255,255,255,0.45);cursor:progress;";
    const busyPill = document.createElement("div");
    busyPill.style.cssText =
      "display:flex;align-items:center;gap:10px;padding:10px 16px;border-radius:999px;background:#ffffff;color:#1f2937;" +
      "font:500 13px/1.2 system-ui,-apple-system,Segoe UI,sans-serif;box-shadow:0 6px 24px rgba(15,23,42,0.18);border:1px solid #e5e7eb;";
    const busySpinner = document.createElement("span");
    busySpinner.style.cssText =
      "width:16px;height:16px;border-radius:50%;border:2px solid #e9d5ff;border-top-color:#9333ea;animation:pb-spin .7s linear infinite;";
    busyPill.appendChild(busySpinner);
    busyPill.appendChild(document.createTextNode("Saving your change"));
    busyVeil.appendChild(busyPill);
    document.body.appendChild(busyVeil);
    // ---- Dragging ---------------------------------------------------------------------------------
    // The element being dragged is hidden, and a copy of it (the ghost) sits in the page where it
    // would land, so everything around it makes room exactly as it will after the drop. Nothing
    // React drew is moved or restyled: the ghost is this script's own node, and it is taken out
    // again as soon as the page has been redrawn from the saved source.
    //
    // Where the ghost goes is decided against the page as it is without the ghost. That makes the
    // answer depend only on where the pointer is, so the ghost can never chase its own shadow: a
    // decision cannot move the page in a way that changes the decision.
    type Slot = { parent: HTMLElement; before: Element | null };
    let moving = false;
    let drag: {
      // Null while something from the editor's library is dragged over the page: there is no element yet.
      source: HTMLElement | null;
      ghost: HTMLElement;
      surface: HTMLDivElement | null;
      origin: Slot | null;
      x: number;
      y: number;
      lookedAt: number;
      lookTimer: number;
      scrollTimer: number;
    } | null = null;
    // A drop that has been sent to be saved. The ghost stands in for the element until the page catches up.
    let pending: { id: string; source: HTMLElement; ghost: HTMLElement; signature: string; twin: boolean; path: Path; saved: boolean; timer: number; slow: number } | null = null;
    // Where a library element was dropped, shown until the assistant has added it.
    let placed: { ghost: HTMLElement; parent: Element; count: number; timer: number } | null = null;
    let armed: { element: HTMLElement; x: number; y: number; pointerId: number } | null = null;
    let moveCount = 0;
    const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    const sibling = (node: Element, forward: boolean, skip: Element | null): Element | null => {
      let next = forward ? node.nextElementSibling : node.previousElementSibling;
      while (next && (!isReal(next) || next === skip)) next = forward ? next.nextElementSibling : next.previousElementSibling;
      return next;
    };

    // What an element's children are for the purpose of dropping among them.
    const kidsOf = (container: Element): Element[] =>
      Array.from(container.children).filter((child) => child !== drag?.source && isReal(child) && hasBox(child));

    const clearPlaced = () => {
      if (!placed) return;
      window.clearTimeout(placed.timer);
      placed.ghost.remove();
      placed = null;
    };

    // The stand-in shown in the page: a copy of the element, or a labelled box when the element is
    // too tall to drag around at full size, or when it does not exist yet.
    const makeGhost = (source: HTMLElement | null, box: boolean, label: string): HTMLElement => {
      let ghost: HTMLElement;
      if (source && !box) {
        ghost = source.cloneNode(true) as HTMLElement;
        ghost.removeAttribute("id");
        ghost.querySelectorAll("[id]").forEach((node) => node.removeAttribute("id"));
        // Frames and players would load all over again inside the copy; a box their size stands in.
        const heavy = Array.from(source.querySelectorAll("iframe,video,audio"));
        Array.from(ghost.querySelectorAll("iframe,video,audio")).forEach((node, index) => {
          const size = heavy[index]?.getBoundingClientRect();
          const filler = document.createElement("div");
          filler.style.cssText = "width:" + (size?.width ?? 0) + "px;height:" + (size?.height ?? 0) + "px;background:rgba(124,58,237,0.08);border-radius:8px;";
          node.replaceWith(filler);
        });
        ghost.querySelectorAll("img").forEach((node) => node.setAttribute("loading", "eager"));
        delete ghost.dataset.pbDragSource;
        delete ghost.dataset.pbEditing;
        ghost.dataset.pbGhost = "copy";
      } else {
        ghost = document.createElement("div");
        ghost.dataset.pbGhost = "box";
        ghost.textContent = label;
        ghost.style.cssText =
          "display:flex;align-items:center;justify-content:center;box-sizing:border-box;flex:0 0 auto;align-self:stretch;min-width:120px;min-height:56px;" +
          "margin:6px 0;padding:8px 14px;border:2px dashed " + SELECT + ";border-radius:10px;background:rgba(124,58,237,0.08);color:#6D28D9;" +
          'font:600 12px/1.2 -apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif;text-align:center;';
      }
      ghost.dataset.pbOverlay = "true";
      ghost.setAttribute("aria-hidden", "true");
      return ghost;
    };

    // Lets what is on the page slide to its new place instead of jumping there. While anything is
    // still sliding, where things appear to be is not where they are, so the drag waits for it.
    let gliding: Animation[] = [];
    let glideStarted = 0;
    const stopGliding = () => {
      for (const animation of gliding) animation.cancel();
      gliding = [];
    };
    const stillGliding = (): boolean => {
      if (gliding.length === 0) return false;
      // A browser too busy to draw the slide must not hold the drag up.
      if (performance.now() - glideStarted > GLIDE_LIMIT_MS) stopGliding();
      else gliding = gliding.filter((animation) => animation.playState === "running");
      return gliding.length > 0;
    };
    const glide = (elements: Element[], change: () => void) => {
      stopGliding();
      if (calm) return change();
      const first = elements.map((element) => element.getBoundingClientRect());
      change();
      glideStarted = performance.now();
      elements.forEach((element, index) => {
        if (!element.isConnected) return;
        const last = element.getBoundingClientRect();
        const dx = first[index].left - last.left;
        const dy = first[index].top - last.top;
        if ((Math.abs(dx) < 1 && Math.abs(dy) < 1) || Math.abs(dx) > 900 || Math.abs(dy) > 900) return;
        if (first[index].width === 0 && first[index].height === 0) return;
        try {
          gliding.push(element.animate([{ transform: "translate(" + dx + "px," + dy + "px)" }, { transform: "translate(0px,0px)" }], {
            duration: GLIDE_MS,
            easing: "cubic-bezier(.2,.75,.25,1)",
            composite: "add",
          }));
        } catch {
          // An older browser: it moves without the slide.
        }
      });
      // Once everything has arrived: draw the outlines where things now are, and look again in
      // case the pointer moved on while the page was sliding.
      const started = glideStarted;
      for (const wait of [GLIDE_MS + 30, GLIDE_LIMIT_MS + 20]) {
        safeTimeout(() => {
          if (glideStarted !== started) return;
          if (!stillGliding()) look();
          refresh();
        }, wait);
      }
    };

    // Everything that can shift when the ghost moves between two containers.
    const shifting = (from: Element | null, to: Element): Element[] => {
      const list = new Set<Element>();
      for (const container of [from, to]) {
        if (!container) continue;
        kidsOf(container).forEach((kid) => list.add(kid));
        let node: Element | null = container;
        for (let level = 0; node && node !== document.body && level < 4; level += 1) {
          let next = node.nextElementSibling;
          for (let count = 0; next && count < 6; count += 1, next = next.nextElementSibling) if (isReal(next)) list.add(next);
          node = node.parentElement;
        }
      }
      return Array.from(list).slice(0, 80);
    };

    const setSlot = (slot: Slot) => {
      if (!drag) return;
      const ghost = drag.ghost;
      const watched = shifting(ghost.parentElement, slot.parent);
      if (ghost.isConnected) watched.push(ghost);
      glide(watched, () => slot.parent.insertBefore(ghost, slot.before && slot.before.parentElement === slot.parent ? slot.before : null));
      refresh();
    };

    // Before or after "node" among its parent's children. Right at the halfway line the answer
    // stays what it was, so a pointer resting there does not flip it back and forth.
    const beside = (parent: HTMLElement, node: Element, row: boolean, x: number, y: number, current: Slot | null): Slot => {
      const rect = node.getBoundingClientRect();
      const offset = row ? x - (rect.left + rect.width / 2) : y - (rect.top + rect.height / 2);
      const source = drag?.source ?? null;
      const lead: Slot = { parent, before: node };
      const trail: Slot = { parent, before: sibling(node, true, source) };
      if (Math.abs(offset) < 5 && current && current.parent === parent) {
        if (current.before === lead.before) return lead;
        if (current.before === trail.before) return trail;
      }
      return offset < 0 ? lead : trail;
    };

    // The place among a container's children nearest the pointer.
    const slotInside = (container: HTMLElement, x: number, y: number, depth: number, current: Slot | null): Slot => {
      const kids = kidsOf(container).filter((kid) => !isDecorativeLayer(kid));
      if (kids.length === 0) return { parent: container, before: null };
      // A wrapper around a single inner container: the drop is meant for the inner one.
      if (kids.length === 1 && depth < 6 && canHold(kids[0], drag?.source ?? null)) {
        const inner = kids[0].getBoundingClientRect();
        return slotInside(kids[0], clamp(x, inner.left + 1, inner.right - 1), clamp(y, inner.top + 1, inner.bottom - 1), depth + 1, current);
      }
      let nearest = kids[0];
      let distance = Number.POSITIVE_INFINITY;
      for (const kid of kids) {
        const rect = kid.getBoundingClientRect();
        const dx = Math.max(rect.left - x, 0, x - rect.right);
        const dy = Math.max(rect.top - y, 0, y - rect.bottom);
        const away = Math.hypot(dx, dy);
        if (away < distance) { distance = away; nearest = kid; }
      }
      return beside(container, nearest, isRow(container, kids), x, y, current);
    };

    // Two elements of the same kind: the same tag with the same leading class name.
    const alike = (node: Element, source: Element): boolean => {
      if (node === source || node.tagName !== source.tagName || !canHold(source, null)) return false;
      const mine = classOf(source).split(" ")[0];
      return mine ? classOf(node).split(" ")[0] === mine : node.parentElement === source.parentElement;
    };

    // Whether a drop at the edge of "container" may land next to it, as its sibling in "parent".
    const besideAllowed = (container: HTMLElement, parent: HTMLElement, source: HTMLElement | null): boolean => {
      // A wrapper that fills its parent alone has nothing beside it worth aiming for.
      if (kidsOf(parent).length < 2) return false;
      // Between whole sections is a place for sections, not for a button that strayed to the edge.
      if (sectionOf(container) === container) return !!source && (source.parentElement === parent || sectionOf(source) === source);
      return true;
    };

    // Where the dragged element would go for a pointer position, or null to leave it where it is.
    // Always asked with the ghost out of the page.
    const resolve = (x: number, y: number, current: Slot | null): Slot | null => {
      const source = drag?.source ?? null;
      const stack = document.elementsFromPoint(x, y);
      let hit = stack.find((item) => item instanceof HTMLElement && !isOverlay(item) && !isDecorativeLayer(item) && item !== document.documentElement) as HTMLElement | undefined;
      if (!hit) return null;
      if (hit === document.body) {
        const main = document.querySelector("main");
        if (!canHold(main, source)) return null;
        hit = main;
      }
      // Over something of the same kind as what is dragged (a card over a card, a column over a
      // column) the drop goes next to it: that is a reorder, not one put inside the other.
      if (source) {
        for (let node: HTMLElement | null = hit; node && node !== document.body; node = node.parentElement) {
          const parent: HTMLElement | null = node.parentElement;
          if (alike(node, source) && canHold(parent, source)) return beside(parent, node, isRow(parent, kidsOf(parent)), x, y, current);
        }
      }
      if (canHold(hit, source)) {
        const parent = hit.parentElement;
        // On the padding at the edge of a container the drop goes beside it; anywhere else, inside.
        if (canHold(parent, source) && besideAllowed(hit, parent, source)) {
          const rect = hit.getBoundingClientRect();
          const style = window.getComputedStyle(hit);
          const row = isRow(parent, kidsOf(parent));
          const size = row ? rect.width : rect.height;
          const offset = row ? x - rect.left : y - rect.top;
          const lead = Math.min(16, parseFloat(row ? style.paddingLeft : style.paddingTop) || 0, size * 0.25);
          const trail = Math.min(16, parseFloat(row ? style.paddingRight : style.paddingBottom) || 0, size * 0.25);
          if (lead >= 6 && offset < lead) return { parent, before: hit };
          if (trail >= 6 && size - offset < trail) return { parent, before: sibling(hit, true, source) };
        }
        return slotInside(hit, x, y, 0, current);
      }
      // A line of text, a button, an image and so on: the drop goes before or after it.
      let node: HTMLElement = hit;
      while (node.parentElement && !canHold(node.parentElement, source)) {
        if (node.parentElement === document.body) return null;
        node = node.parentElement;
      }
      const parent = node.parentElement;
      if (!canHold(parent, source)) return null;
      return beside(parent, node, isRow(parent, kidsOf(parent)), x, y, current);
    };

    const placeChip = () => {
      if (!drag || !drag.source) return;
      dragChip.style.transform = "translate3d(" + clamp(drag.x + 14, 4, window.innerWidth - 228) + "px," + clamp(drag.y + 16, 4, window.innerHeight - 30) + "px,0)";
    };

    // Decides where the ghost belongs for the pointer's current position, and moves it there.
    function look() {
      if (!drag || stillGliding()) return;
      window.clearTimeout(drag.lookTimer);
      drag.lookedAt = performance.now();
      const { ghost, source, x, y } = drag;
      const parent = ghost.parentElement;
      if (parent) {
        // Over the ghost itself: it is already where the pointer wants it.
        const rect = ghost.getBoundingClientRect();
        if (x >= rect.left && x <= rect.right && y >= rect.top && y <= rect.bottom) return;
      }
      const current: Slot | null = parent ? { parent, before: sibling(ghost, true, source) } : null;
      const next = ghost.nextSibling;
      // The question is asked of the page without the ghost; it goes straight back before anything is drawn.
      if (parent) ghost.remove();
      const slot = resolve(x, y, current);
      if (parent) parent.insertBefore(ghost, next);
      if (!slot || (current && current.parent === slot.parent && current.before === slot.before)) return;
      setSlot(slot);
    }

    // Pointer moves arrive faster than the page can usefully be asked; a look every few milliseconds is plenty.
    const track = (x: number, y: number) => {
      if (!drag) return;
      drag.x = x;
      drag.y = y;
      placeChip();
      const waited = performance.now() - drag.lookedAt;
      if (waited >= 12) return look();
      window.clearTimeout(drag.lookTimer);
      drag.lookTimer = safeTimeout(look, 14 - waited);
    };

    // Scrolls the page while something is dragged near its top or bottom edge.
    const autoScroll = () => {
      if (!drag) return;
      const edge = 72;
      let step = 0;
      if (drag.y < edge) step = -Math.ceil((Math.min(edge, edge - drag.y) / edge) * 18);
      else if (drag.y > window.innerHeight - edge) step = Math.ceil((Math.min(edge, drag.y - (window.innerHeight - edge)) / edge) * 18);
      if (step === 0) return;
      const before = window.scrollY;
      window.scrollBy(0, step);
      if (window.scrollY !== before) look();
    };

    const endDragState = () => {
      if (!drag) return;
      stopGliding();
      window.clearInterval(drag.scrollTimer);
      window.clearTimeout(drag.lookTimer);
      drag.surface?.remove();
      drag = null;
      moving = false;
      delete document.documentElement.dataset.pbDragging;
      dragChip.style.display = "none";
    };

    // The path the dropped element will have once the page is redrawn: the ghost's place, with the
    // hidden original left out of the count.
    const landingPath = (ghost: Element, source: Element): Path => {
      const path: Path = [];
      let node: Element | null = ghost;
      while (node && node !== document.body) {
        const parent: Element | null = node.parentElement;
        if (!parent) break;
        const here = node;
        path.unshift(Array.from(parent.children).filter((child) => child !== source && (child === here || child !== ghost)).indexOf(here));
        node = parent;
      }
      return path;
    };

    // Ends a pending drop: the ghost goes, and whatever the page now holds is shown.
    const settle = (keep: boolean) => {
      const current = pending;
      if (!current) return;
      pending = null;
      window.clearTimeout(current.timer);
      window.clearTimeout(current.slow);
      savingChip.style.display = "none";
      current.ghost.remove();
      delete current.source.dataset.pbDragSource;
      const landed = keep ? elementAt(current.path) : current.source.isConnected ? current.source : null;
      clearSelectionState(false);
      if (landed && (!keep || signatureOf(landed) === current.signature)) select(landed);
      else refresh();
      if (treeWanted) sendTree(true);
    };

    // Called whenever the page changes: has it been redrawn with the element in its new place?
    const checkPending = () => {
      const current = pending;
      if (!current) return;
      const { ghost, source } = current;
      if (!ghost.isConnected || !source.isConnected) return settle(true);
      const near = [sibling(ghost, false, null), sibling(ghost, true, null)];
      if (near.includes(source)) return settle(true);
      // An identical neighbour was already there, so only the save itself says when it is done.
      if (current.twin ? current.saved : near.some((node) => node !== null && signatureOf(node) === current.signature)) settle(true);
    };

    const beginDrag = (source: HTMLElement, pointerId: number, x: number, y: number) => {
      if (drag || pending || busy || editing || !editMode || !canDrag(source)) return;
      clearPlaced();
      if (selected !== source) select(source);
      const parent = source.parentElement as HTMLElement;
      const rect = source.getBoundingClientRect();
      const origin: Slot = { parent, before: sibling(source, true, null) };
      const ghost = makeGhost(source, rect.height > Math.min(380, window.innerHeight * 0.5), canvasLabel(source));
      parent.insertBefore(ghost, source);
      source.dataset.pbDragSource = "true";
      // A cover over the page takes the pointer for the length of the drag, wherever it goes.
      const surface = document.createElement("div");
      surface.dataset.pbOverlay = "true";
      surface.style.cssText = "position:fixed;inset:0;z-index:" + TOP + ";cursor:grabbing;touch-action:none;";
      document.body.appendChild(surface);
      try {
        surface.setPointerCapture(pointerId);
      } catch {
        // Not a live pointer; the cover still receives its events while it is over the page.
      }
      surface.addEventListener("pointermove", bridgeSafe((event: PointerEvent) => track(event.clientX, event.clientY)));
      surface.addEventListener("pointerup", bridgeSafe((event: PointerEvent) => {
        if (drag) {
          drag.x = event.clientX;
          drag.y = event.clientY;
        }
        finishDrag(true);
      }));
      surface.addEventListener("pointercancel", bridgeSafe(() => finishDrag(false)));
      document.documentElement.dataset.pbDragging = "true";
      drag = { source, ghost, surface, origin, x, y, lookedAt: 0, lookTimer: 0, scrollTimer: safeInterval(autoScroll, 16) };
      moving = true;
      const words = labelFor(source);
      dragChip.textContent = canvasLabel(source) + (words ? " · " + words.slice(0, 26) + (words.length > 26 ? "…" : "") : "");
      dragChip.style.display = "flex";
      placeChip();
      refresh();
    };

    const finishDrag = (commit: boolean) => {
      if (!drag) return;
      if (commit) {
        // The element lands where the pointer is at the moment of release, not where the page had got to.
        stopGliding();
        look();
      }
      const current = drag;
      endDragState();
      const { source, ghost, origin } = current;
      if (!source || !origin) {
        ghost.remove();
        return refresh();
      }
      const parent = ghost.parentElement;
      const before = sibling(ghost, true, source);
      if (!commit || !parent || (parent === origin.parent && before === origin.before)) {
        ghost.remove();
        delete source.dataset.pbDragSource;
        return refresh();
      }
      const after = sibling(ghost, false, source);
      // Described as the page stands in the source: the original still in its old place, the ghost not counted.
      const move = {
        pathname: window.location.pathname,
        element: refOf(source),
        parent: refOf(parent),
        before: before ? refOf(before) : null,
        after: after ? refOf(after) : null,
      };
      const anchor = before ?? after ?? parent;
      // A boxed stand-in gives way to a full copy, so the page already looks the way it will.
      let shown = ghost;
      if (ghost.dataset.pbGhost === "box") {
        shown = makeGhost(source, false, "");
        parent.insertBefore(shown, ghost);
        ghost.remove();
      }
      shown.dataset.pbGhost = "placed";
      const id = "m" + (moveCount += 1);
      const signature = signatureOf(source);
      const twin = [sibling(shown, false, source), sibling(shown, true, source)].some((node) => node !== null && signatureOf(node) === signature);
      pending = {
        id,
        source,
        ghost: shown,
        signature,
        twin,
        path: landingPath(shown, source),
        saved: false,
        // Safety nets only: the editor reports the outcome, and the page redraw ends the wait.
        timer: safeTimeout(() => settle(false), 120000),
        slow: safeTimeout(() => { savingChip.style.display = "flex"; }, 1500),
      };
      clearSelectionState(true);
      send({ type: "pagebuilder:action", action: "move-near", moveId: id, move, position: before ? "before" : after ? "after" : "inside", target: lite(anchor), ...lite(source) });
      refresh();
    };

    // What a press on the page would drag: the selected element when the press is inside it,
    // otherwise the thing pressed (a whole button or line of text, never a fragment of one).
    const dragCandidate = (target: EditableElement): HTMLElement | null => {
      let element: EditableElement = selected && selected.contains(target) ? selected : target;
      if (element !== selected) {
        const control = element.closest("a,button");
        if (control instanceof HTMLElement && !isOverlay(control)) element = control;
        while (element.parentElement && INLINE_TAGS.has(element.tagName.toUpperCase()) && element.parentElement.matches(TEXT_HOLDERS)) element = element.parentElement;
        // A whole section, or the one container that fills it, is moved by its grip once it is
        // selected, never by a stray press on its background.
        if (sectionOf(element) === element) return null;
        if (element.parentElement && realChildren(element.parentElement).length === 1 && canHold(element, null)) return null;
      }
      return canDrag(element) ? element : null;
    };

    // A drag from the editor's library: the page only hears where the pointer is.
    const trackLibrary = (x: number, y: number) => {
      if (pending || busy || editing || !editMode) return;
      if (drag && drag.source) return;
      if (!drag) {
        clearPlaced();
        drag = { source: null, ghost: makeGhost(null, true, "Drop here"), surface: null, origin: null, x, y, lookedAt: 0, lookTimer: 0, scrollTimer: safeInterval(autoScroll, 16) };
        moving = true;
      }
      track(x, y);
    };
    const leaveLibrary = () => {
      if (!drag || drag.source) return;
      const ghost = drag.ghost;
      endDragState();
      ghost.remove();
      refresh();
    };
    const dropLibrary = (requestId: unknown) => {
      if (drag && !drag.source) {
        stopGliding();
        look();
      }
      const current = drag && !drag.source ? drag : null;
      const ghost = current?.ghost ?? null;
      const parent = ghost?.parentElement ?? null;
      const before = ghost ? sibling(ghost, true, null) : null;
      const after = ghost ? sibling(ghost, false, null) : null;
      const anchor = [before, after, parent].find((item): item is HTMLElement => item instanceof HTMLElement) ?? null;
      if (current) endDragState();
      if (!ghost || !parent || !anchor) {
        ghost?.remove();
        send({ type: "pagebuilder:drop-complete", requestId, found: false });
        return refresh();
      }
      send({ type: "pagebuilder:drop-complete", requestId, found: true, position: anchor === before ? "before" : anchor === after ? "after" : "inside", ...describe(anchor) });
      // The box stays where the new element will appear until the assistant has added it.
      ghost.textContent = "Adding it here";
      ghost.style.animation = "pb-pulse 1.4s ease-in-out infinite";
      placed = { ghost, parent, count: realChildren(parent).length, timer: safeTimeout(clearPlaced, 150000) };
      refresh();
    };

    // The editor mirrors the page's structure for its Page Structure panel.
    let treeWanted = false;
    let lastTree = "";
    let treeTimer = 0;
    const sendTree = (force: boolean) => {
      const snapshot = treeSnapshot();
      if (!snapshot) return;
      const { nodes, signature } = snapshot;
      if (!force && signature === lastTree) return;
      try {
        send({ type: "pagebuilder:tree", pathname: window.location.pathname, nodes });
        lastTree = signature;
      } catch { /* A detached preview frame must not crash the app. */ }
    };

    // The controls on the selected element: open the Style Editor, ask the assistant, drag to
    // move, and press-and-hold to delete.
    const styleButton = createControl(PENCIL_ICON, "Open the Style Editor", ACCENT, "6px");
    const aiButton = createControl(ZAP_ICON, "Ask the assistant about this", AI_ACTION, "6px");
    const deleteButton = createControl(
      '<svg data-ring width="36" height="36" viewBox="0 0 36 36" style="position:absolute;inset:-4px;overflow:visible;pointer-events:none;transform:rotate(-90deg)">' +
        '<circle cx="18" cy="18" r="16" fill="none" stroke="#ef4444" stroke-width="2.5" opacity="0"/>' +
        '<circle cx="18" cy="18" r="13" fill="none" stroke="rgba(255,255,255,0.28)" stroke-width="2.5" opacity="0"/>' +
        '<circle cx="18" cy="18" r="13" fill="none" stroke="#ffffff" stroke-width="2.5" stroke-linecap="round" stroke-dasharray="81.68" stroke-dashoffset="81.68"/></svg>' +
        '<span style="position:relative;display:flex;align-items:center;justify-content:center;z-index:1">' + TRASH_ICON + "</span>",
      "Press and hold to delete",
      "rgba(71, 85, 105, 0.92)",
      "7px",
    );
    const gripButton = createControl(GRIP_ICON, "Drag to move", ACCENT, "999px");
    gripButton.style.width = "38px";
    gripButton.style.height = "24px";
    gripButton.style.cursor = "grab";
    gripButton.style.boxShadow = "0 3px 10px rgba(76, 29, 149, 0.32)";

    const lift = (button: HTMLButtonElement, normal: string, hover: string) => {
      button.addEventListener("mouseenter", bridgeSafe(() => {
        button.style.transform = "scale(1.1)";
        button.style.background = hover;
      }));
      button.addEventListener("mouseleave", bridgeSafe(() => {
        button.style.transform = "scale(1)";
        button.style.background = normal;
      }));
    };
    lift(styleButton, ACCENT, ACCENT_HOVER);
    lift(aiButton, AI_ACTION, AI_ACTION_HOVER);
    const press = (button: HTMLButtonElement, action: string) =>
      button.addEventListener("click", bridgeSafe((event: MouseEvent) => {
        event.preventDefault();
        event.stopPropagation();
        act(action);
      }));
    let styleOpen = false;
    styleButton.addEventListener("click", bridgeSafe((event: MouseEvent) => {
      event.preventDefault();
      event.stopPropagation();
      act(styleOpen ? "ask" : "style");
    }));
    press(aiButton, "ask");

    // Press and hold to delete, with the same ring that fills while held.
    const rings = deleteButton.querySelectorAll("circle");
    let holdTimer = 0;
    const resetHold = () => {
      window.clearTimeout(holdTimer);
      holdTimer = 0;
      rings[0].style.opacity = "0";
      rings[1].style.opacity = "0";
      rings[2].style.transition = "none";
      rings[2].style.strokeDashoffset = "81.68";
      deleteButton.style.background = "rgba(71, 85, 105, 0.92)";
      deleteButton.style.transform = "scale(1)";
      deleteButton.style.boxShadow = "0 3px 10px rgba(15, 23, 42, 0.3)";
    };
    deleteButton.addEventListener("pointerdown", bridgeSafe((event) => {
      if (event.button !== 0 || holdTimer) return;
      event.preventDefault();
      event.stopPropagation();
      deleteButton.style.background = "#dc2626";
      deleteButton.style.transform = "scale(0.96)";
      deleteButton.style.boxShadow = "0 0 0 5px rgba(239, 68, 68, 0.2), 0 4px 14px rgba(127, 29, 29, 0.38)";
      rings[0].style.opacity = "1";
      rings[1].style.opacity = "1";
      void rings[2].getBoundingClientRect();
      rings[2].style.transition = "stroke-dashoffset " + DELETE_HOLD_MS + "ms linear";
      safeFrame(() => { rings[2].style.strokeDashoffset = "0"; });
      holdTimer = window.setTimeout(bridgeSafe(() => {
        resetHold();
        act("delete");
      }), DELETE_HOLD_MS);
    }));
    for (const type of ["pointerup", "pointerleave", "pointercancel"]) deleteButton.addEventListener(type, bridgeSafe(resetHold));
    deleteButton.addEventListener("click", bridgeSafe((event) => {
      event.preventDefault();
      event.stopPropagation();
    }));

    // The grip starts a drag at once; a press on the element itself becomes one after a few pixels.
    gripButton.addEventListener("pointerdown", bridgeSafe((event: PointerEvent) => {
      if (event.button !== 0 || !(selected instanceof HTMLElement)) return;
      event.preventDefault();
      event.stopPropagation();
      beginDrag(selected, event.pointerId, event.clientX, event.clientY);
    }));
    gripButton.addEventListener("click", bridgeSafe((event) => {
      event.preventDefault();
      event.stopPropagation();
    }));

    // Grab handles on the right and bottom edges resize the selected element. The new size shows
    // through the bridge's own preview stylesheet while dragging; on release the editor saves it
    // like a Style Editor change. A double-click on a handle removes the size it set.
    const sizeBadge = document.createElement("div");
    sizeBadge.dataset.pbOverlay = "true";
    sizeBadge.style.cssText =
      "position:fixed;display:none;padding:2px 6px;margin:0;font:600 11px/16px ui-sans-serif,system-ui,sans-serif;" +
      "color:white;background:" + SELECT + ";border-radius:4px;pointer-events:none;white-space:nowrap;z-index:" + TOP + ";";
    document.body.appendChild(sizeBadge);
    let resizing: { edge: ResizeEdge; element: EditableElement; x: number; y: number; pointerId: number; moved: boolean; start: ResizeStart; base: Record<string, string>; styles: Record<string, string> } | null = null;
    const createResizeHandle = (edge: ResizeEdge): HTMLButtonElement => {
      const what = edge === "right" ? "width" : "height";
      const handle = createControl("", "Drag to change the " + what + ". Double-click to reset.", "white", "999px");
      const across = edge === "bottom";
      handle.style.width = (across ? 24 : 8) + "px";
      handle.style.height = (across ? 8 : 24) + "px";
      handle.style.border = "2px solid " + SELECT;
      handle.style.boxShadow = "0 1px 4px rgba(76, 29, 149, 0.35)";
      handle.style.cursor = edge === "right" ? "ew-resize" : "ns-resize";
      handle.addEventListener("pointerdown", bridgeSafe((event: PointerEvent) => {
        if (event.button !== 0 || !selected) return;
        event.preventDefault();
        event.stopPropagation();
        handle.setPointerCapture(event.pointerId);
        resizing = { edge, element: selected, x: event.clientX, y: event.clientY, pointerId: event.pointerId, moved: false, start: readResizeStart(selected), base: { ...(previews.get(selected) ?? {}) }, styles: {} };
      }));
      handle.addEventListener("pointermove", bridgeSafe((event: PointerEvent) => {
        const current = resizing;
        if (!current || current.pointerId !== event.pointerId || current.edge !== edge) return;
        const dx = event.clientX - current.x;
        const dy = event.clientY - current.y;
        if (!current.moved && Math.abs(edge === "right" ? dx : dy) < 2) return;
        current.moved = true;
        const plan = planResize(current.start, edge, dx, dy);
        current.styles = plan.styles;
        if (!current.element.dataset.pbPreview) current.element.dataset.pbPreview = String(++previewCount);
        previews.set(current.element, { ...current.base, ...plan.styles });
        writePreviews();
        sizeBadge.textContent = plan.label;
        sizeBadge.style.display = "block";
        sizeBadge.style.top = event.clientY + 14 + "px";
        sizeBadge.style.left = Math.min(event.clientX + 14, window.innerWidth - 90) + "px";
        refresh();
      }));
      const end = bridgeSafe((event: PointerEvent) => {
        const current = resizing;
        if (!current || current.pointerId !== event.pointerId || current.edge !== edge) return;
        resizing = null;
        sizeBadge.style.display = "none";
        if (current.moved && current.element.isConnected) {
          send({ type: "pagebuilder:element-resized", path: pathOf(current.element), styles: current.styles, remove: [] });
        }
        refresh();
      });
      handle.addEventListener("pointerup", end);
      handle.addEventListener("pointercancel", end);
      handle.addEventListener("click", bridgeSafe((event) => {
        event.preventDefault();
        event.stopPropagation();
      }));
      handle.addEventListener("dblclick", bridgeSafe((event) => {
        event.preventDefault();
        event.stopPropagation();
        if (!selected) return;
        send({ type: "pagebuilder:element-resized", path: pathOf(selected), styles: {}, remove: edge === "right" ? ["width"] : ["height", "min-height"] });
      }));
      return handle;
    };
    const resizeRight = createResizeHandle("right");
    const resizeBottom = createResizeHandle("bottom");
    const placeResizeHandles = (rect: DOMRect | null) => {
      if (!rect || !selected || !canResize(selected)) {
        resizeRight.style.display = "none";
        resizeBottom.style.display = "none";
        return;
      }
      resizeRight.style.display = "flex";
      resizeRight.style.top = rect.top + rect.height / 2 - 12 + "px";
      resizeRight.style.left = rect.right - 4 + "px";
      resizeBottom.style.display = "flex";
      resizeBottom.style.top = rect.bottom - 4 + "px";
      resizeBottom.style.left = rect.left + rect.width / 2 - 12 + "px";
    };

    const controls = [styleButton, aiButton, deleteButton, gripButton];
    const placeToolbar = () => {
      if (!selected || !selected.isConnected || !editMode || busy || editing || drag || pending) {
        for (const control of controls) control.style.display = "none";
        placeResizeHandles(null);
        sizeBadge.style.display = "none";
        return;
      }
      const rect = selected.getBoundingClientRect();
      placeResizeHandles(rect);
      const put = (button: HTMLButtonElement, position: { top: number; left: number }) => {
        button.style.display = "flex";
        button.style.top = position.top + "px";
        button.style.left = position.left + "px";
      };
      put(styleButton, controlPosition("style", rect));
      put(aiButton, controlPosition("ai", rect));
      put(deleteButton, controlPosition("delete", rect));
      if (canDrag(selected)) {
        put(gripButton, {
          top: Math.max(4, rect.top >= 32 ? rect.top - 29 : rect.top + 5),
          left: Math.max(4, Math.min(rect.left + rect.width / 2 - 19, window.innerWidth - 42)),
        });
      } else gripButton.style.display = "none";
    };

    const placeEditing = () => {
      if (!editing) return;
      const rect = editing.element.getBoundingClientRect();
      editing.box.style.top = rect.top + "px";
      editing.box.style.left = rect.left + "px";
      editing.box.style.width = rect.width + "px";
      editing.box.style.minHeight = rect.height + "px";
    };

    const refresh = () => {
      if (selected && selected.isConnected) {
        cancelRebind();
        selectedTarget = {
          path: pathOf(selected),
          tag: selected.tagName,
          id: attributeOf(selected, "id") || null,
          scroll: false,
        };
      } else if (selectedTarget && (!selected || !selected.isConnected)) {
        const replacement = resolveSelectedTarget(selectedTarget);
        if (replacement) {
          const previous = selected;
          const shouldScroll = selectedTarget.scroll;
          cancelRebind();
          transferOverlays(previous, replacement);
          selected = replacement;
          selectedTarget = {
            path: pathOf(replacement),
            tag: replacement.tagName,
            id: attributeOf(replacement, "id") || null,
            scroll: false,
          };
          if (shouldScroll) replacement.scrollIntoView({ block: "center", behavior: "smooth" });
          if (replacement !== previous) {
            send({ type: "pagebuilder:element-selected", ...describe(replacement) });
          }
        } else if (!rebindTimer) {
          // The DOM may be mid-swap during HMR / Fast Refresh. Allow a brief frame/timer
          // retry before emitting selection-cleared.
          safeFrame(() => {
            if (selectedTarget && (!selected || !selected.isConnected)) refresh();
          });
          rebindTimer = safeTimeout(() => {
            rebindTimer = 0;
            if (!selectedTarget || (selected && selected.isConnected)) return;
            if (resolveSelectedTarget(selectedTarget)) {
              refresh();
            } else {
              clearSelectionState(true);
              refresh();
            }
          }, 180);
        }
      }
      if (hovered && !hovered.isConnected) hovered = null;
      const activeSelected = selected && selected.isConnected ? selected : null;
      // A hovered section shows its frame instead of the element outline.
      const hoverTarget = editMode && !editing && !moving && hovered !== activeSelected && sectionOf(hovered) !== hovered ? hovered : null;
      place(hoverBox, hoverTarget, 2);
      placeLabel(hoverLabel, hoverTarget);
      // A selected section is framed on its own edge, like the section under the pointer.
      const selectedSection = activeSelected && sectionOf(activeSelected) === activeSelected ? activeSelected : null;
      // As in Page Builder, a section owns only its own exposed surface (its padding and background).
      // Pointing at something inside it is about that thing, not the section.
      const hoveredSection = hovered && sectionOf(hovered) === hovered ? hovered : null;
      const section = !editMode || editing || moving ? null : hoveredSection ?? selectedSection;
      place(sectionFrame, section && section !== activeSelected ? section : null, 0);
      if (section && section.isConnected) {
        const rect = section.getBoundingClientRect();
        sectionLabel.style.display = "flex";
        sectionLabel.style.top = Math.max(4, rect.top + 4) + "px";
        sectionLabel.style.left = Math.max(4, Math.min(rect.left + 4, window.innerWidth - 190)) + "px";
      } else sectionLabel.style.display = "none";
      reportSection(section);
      const held = drag || pending;
      place(selectBox, !editMode || editing || held ? null : activeSelected, selectedSection ? 0 : 4);
      placeLabel(selectLabel, !editMode || editing || selectedSection || held ? null : activeSelected);
      // The container the dragged element would land in.
      const landing = drag && drag.ghost.parentElement instanceof HTMLElement && drag.ghost.parentElement !== document.body ? drag.ghost.parentElement : null;
      place(dropBox, landing, 3);
      placeLabel(dropLabel, landing);
      // A dropped element already shows in its new place, so the page is not covered while it saves.
      busyVeil.style.display = busy && editMode && !editing && !pending ? "flex" : "none";
      selectBox.style.borderStyle = busy ? "dashed" : "solid";
      selectBox.style.animation = busy ? "pb-pulse 1s ease-in-out infinite" : "none";
      placeToolbar();
      placeEditing();
    };

    const select = (element: EditableElement | null) => {
      cancelRebind();
      selected = element;
      selectedTarget = element
        ? { path: pathOf(element), tag: element.tagName, id: attributeOf(element, "id") || null, scroll: false }
        : null;
      refresh();
      if (element) send({ type: "pagebuilder:element-selected", ...describe(element) });
    };

    // Closes one edit. The session is cleared before its box is taken out: removing the focused box
    // fires blur, and that blur must find nothing left to save or close (Escape never saves).
    // A timer from an earlier edit passes its own session, so it cannot close a later edit.
    const finishEditing = (session: EditSession | null = editing) => {
      if (!session || session !== editing) return;
      editing = null;
      delete session.element.dataset.pbEditing;
      if (session.box.isConnected) session.box.remove();
      refresh();
    };

    const commitEditing = () => {
      const session = editing;
      if (!session || session.sent) return;
      const next = writtenText(session.box, session.transformed).replace(/\s+/g, " ").trim();
      if (!next || next === session.before.text.replace(/\s+/g, " ").trim()) return finishEditing(session);
      session.sent = true;
      session.box.contentEditable = "false";
      session.box.style.animation = "pb-pulse 1s ease-in-out infinite";
      send({ type: "pagebuilder:text-edited", newText: next, ...session.before });
      // The editor reports when the change is saved; this is only a safety net.
      window.setTimeout(bridgeSafe(() => finishEditing(session)), 25000);
    };

    // Edit mode is turned off or the bridge is replaced while text is being typed: changed text is
    // sent now (as the old bridge's removal blur did), then the edit closes at once. Only Escape
    // discards. Text typed while the whole preview reloads is not saved: a message sent as the
    // document unloads reaches the editor without a source, and the editor rightly drops it.
    const flushEditing = () => {
      const session = editing;
      if (!session) return;
      if (!session.sent) {
        const next = writtenText(session.box, session.transformed).replace(/\s+/g, " ").trim();
        if (next && next !== session.before.text.replace(/\s+/g, " ").trim()) {
          session.sent = true;
          send({ type: "pagebuilder:text-edited", newText: next, ...session.before });
        }
      }
      finishEditing(session);
    };

    const startEditing = (element: HTMLElement) => {
      if (editing || busy || !element.isConnected) return;
      if (!isTextEditable(element)) {
        // Say why, rather than doing nothing: the styled part can be edited on its own.
        if (hasStyledParts(element)) send({ type: "pagebuilder:text-edit-unavailable", reason: "mixed", ...describe(element) });
        return;
      }
      const computed = window.getComputedStyle(element);
      // The box keeps the element's text-transform, so it looks the same, but holds the words as written.
      const transformed = isTransformed(element);
      const written = writtenText(element, transformed);
      const before = { ...describe(element), text: written.replace(/\s+/g, " ").trim().slice(0, 400) };
      const box = document.createElement("div");
      box.dataset.pbOverlay = "true";
      try {
        box.contentEditable = "plaintext-only";
      } catch {
        box.contentEditable = "true";
      }
      box.spellcheck = false;
      box.textContent = transformed ? written.replace(/\s+/g, " ").trim() : element.innerText;
      for (const key of TEXT_KEYS) (box.style as unknown as Record<string, string>)[key] = computed[key as keyof CSSStyleDeclaration] as string;
      box.style.position = "fixed";
      box.style.zIndex = TOP;
      box.style.margin = "0";
      box.style.boxSizing = "border-box";
      box.style.outline = "2px solid " + SELECT;
      box.style.outlineOffset = "2px";
      box.style.cursor = "text";
      box.addEventListener("keydown", bridgeSafe((event: KeyboardEvent) => {
        event.stopPropagation();
        if (event.key === "Enter" && !event.shiftKey) {
          event.preventDefault();
          commitEditing();
        } else if (event.key === "Escape") {
          event.preventDefault();
          finishEditing();
        }
      }));
      box.addEventListener("blur", bridgeSafe(commitEditing));
      document.body.appendChild(box);
      element.dataset.pbEditing = "true";
      editing = { element, box, sent: false, before, transformed };
      cancelRebind();
      selected = element;
      selectedTarget = { path: pathOf(element), tag: element.tagName, id: attributeOf(element, "id") || null, scroll: false };
      refresh();
      box.focus();
      const range = document.createRange();
      range.selectNodeContents(box);
      const picked = window.getSelection();
      picked?.removeAllRanges();
      picked?.addRange(range);
    };

    function act(action: string) {
      if (!selected || !selected.isConnected || busy) return;
      if (action === "text") {
        if (selected instanceof HTMLElement) startEditing(selected);
      } else send({ type: "pagebuilder:action", action, ...describe(selected) });
    }

    const targetOf = (event: Event): EditableElement | null => {
      let node: Element | null =
        event.target instanceof Element
          ? event.target
          : event.target instanceof Node
            ? event.target.parentElement
            : null;
      while (node && !isEditableElement(node)) node = node.parentElement;
      if (!isEditableElement(node) || isOverlay(node)) return null;
      return node === document.body || node === document.documentElement ? null : node;
    };

    const onMove = (event: MouseEvent) => {
      if (!editMode) return;
      const target = targetOf(event);
      if (!target || target === hovered) return;
      hovered = target;
      refresh();
    };
    // The pointer has left the page (for the editor's own toolbar, say): nothing is hovered now.
    const onLeave = () => {
      if (!hovered) return;
      hovered = null;
      refresh();
    };
    // Stops the page reacting in edit mode. Overlay controls (toolbar, text box) keep working.
    const block = (event: Event) => {
      if (!editMode || (event.target instanceof Element && isOverlay(event.target))) return false;
      event.preventDefault();
      event.stopPropagation();
      return true;
    };
    const onClick = (event: MouseEvent) => {
      const menuControl = editMode && !editing && event.target instanceof Element ? grooveMenuControl(event.target) : null;
      if (menuControl) {
        event.preventDefault();
        select(menuControl);
        safeFrame(refresh);
        return;
      }
      if (!block(event)) return;
      const target = targetOf(event);
      if (target && !editing) select(target);
    };
    const onDoubleClick = (event: MouseEvent) => {
      if (!block(event)) return;
      const target = targetOf(event);
      if (target instanceof HTMLElement) startEditing(target);
    };
    const onPress = (event: Event) => {
      if (editMode && !editing && event.target instanceof Element && grooveMenuControl(event.target)) return;
      if (!block(event)) return;
      if (editing) commitEditing();
    };
    const onSubmit = (event: Event) => { block(event); };
    // A press on the page arms a drag; it starts once the pointer has travelled a little.
    const onArm = (event: PointerEvent) => {
      armed = null;
      if (!editMode || busy || editing || drag || pending || event.button !== 0 || event.pointerType === "touch") return;
      if (event.target instanceof Element && grooveMenuControl(event.target)) return;
      const target = targetOf(event);
      const element = target ? dragCandidate(target) : null;
      if (element) armed = { element, x: event.clientX, y: event.clientY, pointerId: event.pointerId };
    };
    const onArmedMove = (event: PointerEvent) => {
      if (!armed || event.pointerId !== armed.pointerId) return;
      if (Math.hypot(event.clientX - armed.x, event.clientY - armed.y) < DRAG_START_PX) return;
      const start = armed;
      armed = null;
      beginDrag(start.element, start.pointerId, event.clientX, event.clientY);
    };
    const onDisarm = () => { armed = null; };
    const onKey = (event: KeyboardEvent) => {
      if (!editMode || event.key !== "Escape" || editing) return;
      // Escape puts a dragged element back where it was.
      if (drag) {
        event.preventDefault();
        if (drag.source) finishDrag(false);
        else leaveLibrary();
        return;
      }
      clearSelectionState(true);
      refresh();
    };

    const onMessage = (event: MessageEvent) => {
      if (event.source !== window.parent) return;
      const data = event.data as { type?: string; [key: string]: unknown } | null;
      if (!data || typeof data.type !== "string") return;

      if (data.type === "pagebuilder:select-mode") {
        editMode = Boolean(data.enabled);
        if (editMode) document.documentElement.dataset.pbMode = "edit";
        else {
          delete document.documentElement.dataset.pbMode;
          hovered = null;
          armed = null;
          flushEditing();
          if (drag?.source) finishDrag(false);
          else leaveLibrary();
        }
        refresh();
      } else if (data.type === "pagebuilder:busy") {
        busy = Boolean(data.busy);
        // Leave the typed text showing for a moment so the saved text can replace it without a flash.
        const saved = editing;
        if (!busy && saved?.sent) window.setTimeout(bridgeSafe(() => finishEditing(saved)), 700);
        refresh();
      } else if (data.type === "pagebuilder:clear-selection") {
        clearSelectionState(false);
        refresh();
      } else if (data.type === "pagebuilder:select-path" && Array.isArray(data.path)) {
        const path = data.path as Path;
        const expectedTag = typeof data.expectedTag === "string" ? data.expectedTag.toUpperCase() : null;
        const element = elementAt(path);
        if (element && (!expectedTag || element.tagName.toUpperCase() === expectedTag)) {
          if (data.scroll !== false) element.scrollIntoView({ block: "center", behavior: "smooth" });
          select(element);
        } else if (data.clearIfMissing === true && expectedTag) {
          cancelRebind();
          selected = null;
          selectedTarget = { path, tag: expectedTag, id: null, scroll: data.scroll !== false };
          refresh();
        }
      } else if (data.type === "pagebuilder:highlight-path") {
        hovered = Array.isArray(data.path) ? elementAt(data.path as Path) : null;
        place(hoverBox, hovered, 2);
        placeLabel(hoverLabel, hovered);
      } else if (data.type === "pagebuilder:apply-style" && Array.isArray(data.path)) {
        const element = elementAt(data.path as Path);
        const styles = data.styles as Record<string, string> | undefined;
        if (element && styles) {
          if (!element.dataset.pbPreview) element.dataset.pbPreview = String(++previewCount);
          previews.set(element, { ...previews.get(element), ...styles });
          writePreviews();
          refresh();
        }
      } else if (data.type === "pagebuilder:set-style" && Array.isArray(data.path)) {
        // Replaces the element's preview styles outright; an empty set removes them.
        const element = elementAt(data.path as Path);
        const styles = (data.styles ?? {}) as Record<string, string>;
        if (element) {
          if (Object.keys(styles).length === 0) {
            previews.delete(element);
            if (!scoped.has(element)) delete element.dataset.pbPreview;
          } else {
            if (!element.dataset.pbPreview) element.dataset.pbPreview = String(++previewCount);
            previews.set(element, styles);
          }
          writePreviews();
          refresh();
        }
      } else if (data.type === "pagebuilder:set-scoped" && Array.isArray(data.path)) {
        const element = elementAt(data.path as Path);
        const rules = Array.isArray(data.rules) ? (data.rules as Array<{ viewport: string; state: string; declarations: Record<string, string> }>) : [];
        if (element) {
          if (rules.length === 0) scoped.delete(element);
          else {
            if (!element.dataset.pbPreview) element.dataset.pbPreview = String(++previewCount);
            scoped.set(element, rules);
          }
          writePreviews();
          refresh();
        }
      } else if (data.type === "pagebuilder:style-open") {
        // With the Style Editor open, the corner button leads back to the assistant, as in Page Builder.
        styleOpen = data.open === true;
        styleButton.innerHTML = styleOpen ? CHAT_ICON : PENCIL_ICON;
        styleButton.title = styleOpen ? "Ask the assistant about this" : "Open the Style Editor";
        styleButton.setAttribute("aria-label", styleButton.title);
      } else if (data.type === "pagebuilder:describe-path" && Array.isArray(data.path)) {
        const element = elementAt(data.path as Path);
        send({ type: "pagebuilder:described", requestId: data.requestId, found: !!element, ...(element ? describe(element) : {}) });
      } else if (data.type === "pagebuilder:drag-coords" && typeof data.x === "number" && typeof data.y === "number") {
        trackLibrary(data.x, data.y);
      } else if (data.type === "pagebuilder:drag-leave") {
        leaveLibrary();
      } else if (data.type === "pagebuilder:do-drop") {
        dropLibrary(data.requestId);
      } else if (data.type === "pagebuilder:drop-clear") {
        clearPlaced();
      } else if (data.type === "pagebuilder:move-result") {
        // The editor reports whether a dropped element was saved. The page redraw usually gets here first.
        if (pending && data.moveId === pending.id) {
          if (data.ok !== true) settle(false);
          else {
            pending.saved = true;
            checkPending();
            const waiting = pending as typeof pending | null;
            if (waiting) {
              window.clearTimeout(waiting.timer);
              waiting.timer = safeTimeout(() => settle(true), waiting.twin ? 1500 : 6000);
            }
          }
        }
      } else if (data.type === "pagebuilder:reset-styles") {
        for (const element of previews.keys()) delete element.dataset.pbPreview;
        previews.clear();
        writePreviews();
        refresh();
      } else if (data.type === "pagebuilder:request-tree") {
        treeWanted = true;
        sendTree(true);
      } else if (data.type === "pagebuilder:navigate" && typeof data.pathname === "string") {
        router.push(data.pathname);
      } else if (data.type === "pagebuilder:members-view-as") {
        // "View as" for Members: a signed pretend member (or none) the site's lib/members.ts and
        // lib/members-client.ts read in the preview only. The page reloads when it changes.
        // Same rule as membersPreviewShouldReload in shared/members.ts: a browser that drops the
        // cookie must not reload, or every bridge check-in reloads and the editor stays on
        // "Updating preview…".
        const token = typeof data.token === "string" && /^v1.[A-Za-z0-9_-]+.[A-Za-z0-9_-]+$/.test(data.token) ? data.token : null;
        const prefix = "pb_members_preview=";
        const readCookie = () => {
          const found = document.cookie.split("; ").find((part) => part.startsWith(prefix));
          return found ? found.slice(prefix.length) : null;
        };
        const before = readCookie();
        if ((before || null) === token) return;
        const attributes = "; Path=/; SameSite=None; Secure; Partitioned";
        document.cookie = token ? prefix + token + attributes + "; Max-Age=43200" : prefix + attributes + "; Max-Age=0";
        if ((readCookie() || null) === (before || null)) return;
        window.location.reload();
      }
    };

    // Tells the editor whether the page is blank, and again whenever that or the route changes.
    let lastContent = "";
    let contentTimer = 0;
    const sendContent = () => {
      try {
        const blank = pageIsBlank();
        const key = window.location.pathname + "|" + String(blank);
        if (key === lastContent) return;
        lastContent = key;
        send({ type: "pagebuilder:content", pathname: window.location.pathname, blank });
      } catch { /* The editor's blank-page panel must never break the page. */ }
    };

    // Keeps the outlines on their elements while the page re-renders after a saved change.
    let queued = false;
    const observer = new MutationObserver(bridgeSafe(() => {
      // Checked at once, before the next paint, so a dropped element never shows twice or blinks.
      checkPending();
      if (placed && (!placed.ghost.isConnected || realChildren(placed.parent).length > placed.count)) clearPlaced();
      if (queued) return;
      queued = true;
      safeFrame(() => {
        queued = false;
        refresh();
      });
      if (treeWanted) {
        window.clearTimeout(treeTimer);
        treeTimer = safeTimeout(() => sendTree(false), 350);
      }
      window.clearTimeout(contentTimer);
      contentTimer = safeTimeout(sendContent, 250);
    }));
    observer.observe(document.body, { childList: true, subtree: true, characterData: true });

    // Every page-wide handler runs through bridgeSafe (see there). The same wrapped function is
    // used to add and remove each one.
    const safe = {
      onMessage: bridgeSafe(onMessage),
      refresh: bridgeSafe(refresh),
      onMove: bridgeSafe(onMove),
      onLeave: bridgeSafe(onLeave),
      onClick: bridgeSafe(onClick),
      onDoubleClick: bridgeSafe(onDoubleClick),
      onSubmit: bridgeSafe(onSubmit),
      onPress: bridgeSafe(onPress),
      onArm: bridgeSafe(onArm),
      onArmedMove: bridgeSafe(onArmedMove),
      onDisarm: bridgeSafe(onDisarm),
      onKey: bridgeSafe(onKey),
    };
    window.addEventListener("message", safe.onMessage);
    window.addEventListener("scroll", safe.refresh, true);
    window.addEventListener("resize", safe.refresh);
    document.addEventListener("mousemove", safe.onMove, true);
    document.documentElement.addEventListener("mouseleave", safe.onLeave);
    document.addEventListener("click", safe.onClick, true);
    document.addEventListener("dblclick", safe.onDoubleClick, true);
    document.addEventListener("auxclick", safe.onSubmit, true);
    document.addEventListener("mousedown", safe.onPress, true);
    document.addEventListener("pointerdown", safe.onPress, true);
    document.addEventListener("pointerdown", safe.onArm, true);
    document.addEventListener("pointermove", safe.onArmedMove, true);
    document.addEventListener("pointerup", safe.onDisarm, true);
    document.addEventListener("pointercancel", safe.onDisarm, true);
    document.addEventListener("submit", safe.onSubmit, true);
    document.addEventListener("keydown", safe.onKey, true);
    announceBridge();
    sendContent();
    (window as PreviewGuardWindow).__pbPreviewGuard?.ready();
    return () => {
      window.clearTimeout(announceTimer);
      observer.disconnect();
      window.removeEventListener("message", safe.onMessage);
      window.removeEventListener("scroll", safe.refresh, true);
      window.removeEventListener("resize", safe.refresh);
      document.removeEventListener("mousemove", safe.onMove, true);
      document.documentElement.removeEventListener("mouseleave", safe.onLeave);
      sectionFrame.remove();
      sectionLabel.remove();
      document.removeEventListener("click", safe.onClick, true);
      document.removeEventListener("dblclick", safe.onDoubleClick, true);
      document.removeEventListener("auxclick", safe.onSubmit, true);
      document.removeEventListener("mousedown", safe.onPress, true);
      document.removeEventListener("pointerdown", safe.onPress, true);
      document.removeEventListener("pointerdown", safe.onArm, true);
      document.removeEventListener("pointermove", safe.onArmedMove, true);
      document.removeEventListener("pointerup", safe.onDisarm, true);
      document.removeEventListener("pointercancel", safe.onDisarm, true);
      document.removeEventListener("submit", safe.onSubmit, true);
      document.removeEventListener("keydown", safe.onKey, true);
      try {
        flushEditing();
      } catch {
        // Teardown goes on whatever the edit box does.
      }
      for (const element of previews.keys()) delete element.dataset.pbPreview;
      delete document.documentElement.dataset.pbMode;
      window.clearTimeout(treeTimer);
      window.clearTimeout(contentTimer);
      cancelRebind();
      if (drag) {
        const ghost = drag.ghost;
        const source = drag.source;
        endDragState();
        ghost.remove();
        if (source) delete source.dataset.pbDragSource;
      }
      if (pending) {
        window.clearTimeout(pending.timer);
        window.clearTimeout(pending.slow);
        pending.ghost.remove();
        delete pending.source.dataset.pbDragSource;
      }
      clearPlaced();
      dropBox.remove();
      dropLabel.remove();
      dragChip.remove();
      savingChip.remove();
      busyVeil.remove();
      hoverBox.remove();
      selectBox.remove();
      window.clearTimeout(holdTimer);
      for (const control of controls) control.remove();
      hoverLabel.remove();
      selectLabel.remove();
      previewSheet.remove();
      editorSheet.remove();
    };
  }, [router]);

  return null;
}
