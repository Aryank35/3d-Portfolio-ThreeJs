import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

// Public URL of the site, used for SEO tags, robots.txt and sitemap.xml.
// Priority: SITE_URL env var > Vercel's production domain > local fallback.
// To pin it, set SITE_URL in Vercel → Project → Settings → Environment Variables
// (e.g. https://your-domain.com), or replace the fallback below.
const SITE_URL = (
  process.env.SITE_URL ||
  (process.env.VERCEL_PROJECT_PRODUCTION_URL &&
    `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`) ||
  "http://localhost:5173"
).replace(/\/+$/, "");

const seo = () => ({
  name: "seo",
  transformIndexHtml: (html) => html.replaceAll("%SITE_URL%", SITE_URL),
  generateBundle() {
    const today = new Date().toISOString().slice(0, 10);
    this.emitFile({
      type: "asset",
      fileName: "robots.txt",
      source: `User-agent: *\nAllow: /\n\nSitemap: ${SITE_URL}/sitemap.xml\n`,
    });
    this.emitFile({
      type: "asset",
      fileName: "sitemap.xml",
      source: `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">
  <url>
    <loc>${SITE_URL}/</loc>
    <lastmod>${today}</lastmod>
    <changefreq>monthly</changefreq>
    <priority>1.0</priority>
    <image:image>
      <image:loc>${SITE_URL}/images/og-image.jpg</image:loc>
      <image:title>Aryan Kumar Mohapatra</image:title>
    </image:image>
  </url>
</urlset>
`,
    });
  },
});

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), tailwindcss(), seo()],
});
