# Project rules

- This is a Next.js App Router site written in TypeScript. Styling is plain CSS in `app/globals.css`, built on the CSS variables at the top of that file.
- The header and footer are shared: edit `components/Header.tsx` and `components/Footer.tsx`, never copy them into pages.
- Each page is a folder under `app/` with a `page.tsx`. Add a link in `components/Header.tsx` when you add a page.
- When the owner asks for a funnel, a campaign, a webinar or any set of pages that belong together, put them in one folder (for example `app/spring-offer/page.tsx`, `app/spring-offer/checkout/page.tsx`, `app/spring-offer/thank-you/page.tsx`), link each step to the next, and leave them out of the header unless asked.
- Keep `allowedDevOrigins` in `next.config.ts`; the editor's live preview needs it.
- Sites without a backend publish as static exports. Keep internal links clean; preserve legacy `.html` URLs with static page routes, not `next.config` redirects or a `_redirects` file. Never add an `index.html/page.tsx` route beside its parent page: that parent already exports the required `index.html`. Handle unavailable optional external scripts without throwing and retain permanent reliability checks.
- `lib/site-settings.ts` holds the site's title, description, sharing image and icon, and each page's own title and description. The owner edits it in the editor's Settings, so never change that file. Every page must read its settings: `import { pageMetadata } from "@/lib/site-settings"` and `export const metadata = pageMetadata("/route", { title: "Page title", description: "One sentence." })`, with the page's own route. Never write a plain metadata object in a page.
- Keep `components/PageBuilderBridge.tsx` and its line in `app/layout.tsx`. The editor uses it to let the owner click elements in the preview. It does nothing on the published site.
- `app/not-found.tsx` is the page visitors see for an address that does not exist. Edit it when the owner asks to change the 404 page.
- PageBuilder serves `/robots.txt` and `/sitemap.xml` for the published site and lists every page automatically. Only add `app/robots.ts` or `app/sitemap.ts` when the owner asks for something custom. To keep a page out of search engines, set `robots: { index: false }` in that page's metadata.
- The owner's cookie notice and site redirect are switched on in the editor's Settings; do not build them into the site.
- Reuse the existing classes (`container`, `section`, `button`, `card`, `grid`, `eyebrow`, `lead`) and variables before adding new CSS.
- Write real, specific copy for the business. Never leave lorem ipsum.
- After structural changes, check the code with `./node_modules/.bin/tsc --noEmit` and fix every error before finishing. Publishing runs the full build.

## Imported from Page Builder

- This site was imported from a Page Builder project. Each page under `app/` keeps its original markup as a raw HTML string (`PAGE_HTML`) rendered with `dangerouslySetInnerHTML`, its CSS in `<style>` elements and its scripts loaded through `next/script`. That is deliberate: it makes the imported site look the same as before.
- `components/Header.tsx` and `components/Footer.tsx` hold the imported global navigation and footer the same way, and `app/layout.tsx` renders them once for every page.
- When the user asks, convert a page (or the header and footer) into real React components and CSS. Convert one page at a time and keep it looking the same.
- Until a page is converted, edit its HTML string carefully and keep links pointing at the new routes (`/about`, not `about.html`). Links inside raw HTML are plain `<a>` tags, so they do full page loads.
- `app/globals.css` only holds the project's shared CSS. The starter's CSS variables and helper classes (`container`, `section`, `button`, `card`, `grid`...) are not in this project, because they would restyle the imported pages. Do not add element-level rules (`body`, `a`, `h1`, `main`...) or generic class names there while imported pages remain; give new CSS its own prefixed class names.
- `lib/pageBuilderRuntime.ts` supports the scripts of imported pages. Remove it only when no file imports it anymore.
