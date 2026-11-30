import Script from "next/script";
import type { ReactNode } from "react";

import Footer from "@/components/Footer";
import Header from "@/components/Header";
import PageBuilderBridge from "@/components/PageBuilderBridge";
import PageBuilderSiteRuntime from "@/components/PageBuilderSiteRuntime";
import { siteMetadata } from "@/lib/site-settings";
import { PAGE_BUILDER_RUNTIME } from "@/lib/pageBuilderRuntime";

import "./globals.css";

// The Page Builder project's shared JavaScript, run on every page.
const SHARED_SCRIPT = "window.__pbRunAfter(null, \"(function() {\\n  if (window.__grooveJsInitialized) return;\\n  window.__grooveJsInitialized = true;\\n/* /scripts/main.js */\\ndocument.querySelectorAll('[data-year]').forEach(e => e.textContent = new Date().getFullYear());\\r\\n\\r\\n\\n})();\");";

// The title, description, sharing image and icon come from the editor's Settings.
export const metadata = siteMetadata;

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang={"hu"}>
      <body>
        <Header />
        {children}
        <Footer />
        <PageBuilderSiteRuntime />
        {process.env.NODE_ENV === "development" && <PageBuilderBridge />}
        <Script id="pb-import-runtime" strategy="beforeInteractive" dangerouslySetInnerHTML={{ __html: PAGE_BUILDER_RUNTIME }} />
        <Script id="pb-shared-script" strategy="afterInteractive" dangerouslySetInnerHTML={{ __html: SHARED_SCRIPT }} />
      </body>
    </html>
  );
}
