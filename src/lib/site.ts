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

export const categories = ["technical", "research", "review", "diary", "essay"] as const;
export type Category = (typeof categories)[number];

export function categoryPath(lang: Locale, category: Category) {
    return `${blogPath(lang)}category/${category}/`;
}

export function archivePath(lang: Locale, year?: string, month?: string) {
    return blogPath(lang) + ["archive", year, month].filter(Boolean).join("/") + "/";
}
