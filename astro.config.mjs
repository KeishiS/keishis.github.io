// @ts-check
import { defineConfig } from "astro/config";
import tailwindcss from "@tailwindcss/vite";
import sitemap from "@astrojs/sitemap";
import { defaultLang } from "./src/i18n/ui.ts";
import { locales } from "./src/i18n/utils.ts";
import { siteUrl } from "./src/lib/site.ts";
import { articleFiles } from "./src/integrations/articleFiles.ts";

export default defineConfig({
    site: siteUrl,
    integrations: [
        articleFiles(),
        sitemap({ filter: (page) => !page.includes("/private/") }),
    ],
    i18n: {
        defaultLocale: defaultLang,
        locales: [...locales],
        routing: { prefixDefaultLocale: false },
    },
    vite: { plugins: [tailwindcss()] },
});
