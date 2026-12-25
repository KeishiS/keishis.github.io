import { ui, defaultLang } from "./ui.ts";

export const locales = ["ja", "en"] as const;
export type Locale = (typeof locales)[number];

export function otherLocale(lang: Locale): Locale {
    return lang === "ja" ? "en" : "ja";
}

export function useTranslations(lang: Locale) {
    return function t(
        key: keyof (typeof ui)[typeof defaultLang],
        params?: Record<string, string>,
    ) {
        let translation: string = ui[lang][key];
        for (const [name, value] of Object.entries(params ?? {})) {
            translation = translation.replace(`#{${name}}`, () => value);
        }
        return translation;
    };
}
