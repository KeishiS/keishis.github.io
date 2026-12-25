import { defaultLang } from "../i18n/ui.ts";
import type { Locale } from "../i18n/utils.ts";

export const siteUrl = "https://www.keishis.me";

export function homePath(lang: Locale): string {
    return lang === defaultLang ? "/" : `/${lang}/`;
}

export function blogPath(lang: Locale) {
    return `/${lang}/blog/`;
}

export function postPath(lang: Locale, slug: string) {
    return `${blogPath(lang)}${slug}/`;
}

export function tagPath(lang: Locale, tag: string) {
    return `${blogPath(lang)}tag/${encodeURIComponent(tag)}/`;
}
