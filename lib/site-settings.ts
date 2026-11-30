// Managed by PageBuilder. Change these values in the editor's Settings, not here:
// this file is rewritten every time the settings are saved.
import type { Metadata } from "next";

interface PageSettings {
  title: string;
  description: string;
  keywords: string;
  ogTitle: string;
  ogDescription: string;
  ogImage: string;
  noIndex: boolean;
}

interface SiteSettings {
  name: string;
  title: string;
  description: string;
  socialImage: string;
  favicon: string;
  noIndex: boolean;
  pages: Record<string, PageSettings>;
}

export const siteSettings: SiteSettings = {
  "name": "Robics",
  "title": "Robics",
  "description": "",
  "socialImage": "",
  "favicon": "",
  "noIndex": false,
  "pages": {
    "/": {
      "title": "ROBICS — Szoftverfejlesztés és 3D méréstechnika",
      "description": "A Robics Studio emberközpontú Android- és webalkalmazásokat fejleszt, ipari pontosságú 3D méréstechnikai szemlélettel.",
      "keywords": "",
      "ogTitle": "",
      "ogDescription": "",
      "ogImage": "",
      "noIndex": false
    },
    "/flowcast": {
      "title": "Flowcast — Mennyi költhető ma biztonságosan? | ROBICS",
      "description": "A Flowcast napi pénzáramlási előrejelzéssel mutatja meg, mennyi költhető el ma biztonságosan a beállított tartalék felett.",
      "keywords": "",
      "ogTitle": "",
      "ogDescription": "",
      "ogImage": "",
      "noIndex": false
    },
    "/flowcast-privacy": {
      "title": "Flowcast — Adatvédelmi tájékoztató | Privacy Policy",
      "description": "A Flowcast semmilyen adatot nem gyűjt és nem továbbít. Minden a te eszközödön marad. Flowcast collects nothing and transmits nothing.",
      "keywords": "",
      "ogTitle": "Flowcast — Adatvédelmi tájékoztató",
      "ogDescription": "A Flowcast semmilyen adatot nem gyűjt és nem továbbít.",
      "ogImage": "",
      "noIndex": false
    },
    "/flowcast-support": {
      "title": "Flowcast — Támogatás | Support",
      "description": "Segítség a Flowcast alkalmazáshoz: gyakori kérdések, hibabejelentés, kapcsolat. Help and FAQ for the Flowcast Android app.",
      "keywords": "",
      "ogTitle": "Flowcast — Támogatás",
      "ogDescription": "Segítség a Flowcast alkalmazáshoz: gyakori kérdések, hibabejelentés, kapcsolat.",
      "ogImage": "",
      "noIndex": false
    },
    "/lockon": {
      "title": "LockOn Stabilizer — Célpont a fókuszban | ROBICS",
      "description": "LockOn Stabilizer: célpontkövetés és helyi videóstabilizálás Androidon. A Robics Studio alkalmazása.",
      "keywords": "",
      "ogTitle": "",
      "ogDescription": "",
      "ogImage": "",
      "noIndex": false
    },
    "/lockon-privacy": {
      "title": "LockOn Stabilizer — Privacy Policy | ROBICS",
      "description": "",
      "keywords": "",
      "ogTitle": "",
      "ogDescription": "",
      "ogImage": "",
      "noIndex": false
    },
    "/lockon-terms": {
      "title": "LockOn Stabilizer — Terms of Use | ROBICS",
      "description": "",
      "keywords": "",
      "ogTitle": "",
      "ogDescription": "",
      "ogImage": "",
      "noIndex": false
    },
    "/project-radar": {
      "title": "Projekt Radar | ROBICS",
      "description": "Helyi projekt- és leadkezelő villanyszerelési, klímatechnikai és napelemes lehetőségekhez.",
      "keywords": "",
      "ogTitle": "",
      "ogDescription": "",
      "ogImage": "",
      "noIndex": false
    },
    "/unstuck": {
      "title": "Unstuck — 2 perc és elindulsz | ROBICS",
      "description": "Az Unstuck segít átlépni a döntés és az elindulás közötti szakadékot: fejürítés, zsugorítás, kétperces indítás és fókusz.",
      "keywords": "",
      "ogTitle": "",
      "ogDescription": "",
      "ogImage": "",
      "noIndex": false
    },
    "/unstuck-privacy": {
      "title": "Unstuck Privacy Policy / Adatvédelmi tájékoztató | ROBICS",
      "description": "Privacy Policy and Adatvédelmi tájékoztató for the Unstuck app.",
      "keywords": "",
      "ogTitle": "",
      "ogDescription": "",
      "ogImage": "",
      "noIndex": false
    },
    "/unstuck-support": {
      "title": "Unstuck támogatás | ROBICS",
      "description": "Hivatalos támogatási oldal az Unstuck alkalmazáshoz.",
      "keywords": "",
      "ogTitle": "",
      "ogDescription": "",
      "ogImage": "",
      "noIndex": false
    }
  }
};

// END SETTINGS

// The whole site's defaults. app/layout.tsx exports this as its metadata.
export const siteMetadata: Metadata = {
  title: { default: siteSettings.title, template: `%s | ${siteSettings.name}` },
  description: siteSettings.description || undefined,
  openGraph: {
    title: siteSettings.title,
    description: siteSettings.description || undefined,
    siteName: siteSettings.name,
    images: siteSettings.socialImage ? [siteSettings.socialImage] : undefined,
  },
  icons: siteSettings.favicon ? { icon: siteSettings.favicon } : undefined,
  robots: siteSettings.noIndex ? { index: false, follow: false } : undefined,
};

// One page's metadata. Each page exports it: export const metadata = pageMetadata("/about", { title: "About" });
// Values set for the page in the editor's Settings win over the fallback written in the page.
export function pageMetadata(route: string, fallback: { title?: string; description?: string } = {}): Metadata {
  const page = siteSettings.pages[route];
  const title = page?.title || fallback.title;
  const description = page?.description || fallback.description;
  const image = page?.ogImage || siteSettings.socialImage;
  return {
    title,
    description,
    keywords: page?.keywords || undefined,
    openGraph: {
      title: page?.ogTitle || title || siteSettings.title,
      description: page?.ogDescription || description || siteSettings.description || undefined,
      siteName: siteSettings.name,
      images: image ? [image] : undefined,
    },
    robots: page?.noIndex || siteSettings.noIndex ? { index: false, follow: false } : undefined,
  };
}
