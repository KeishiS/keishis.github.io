import { z } from "astro/zod";
import { locales } from "../../i18n/utils.ts";
import { categories } from "../site.ts";

const text = z.string().trim().min(1);
// YYYY-MM-DD はビルド環境のタイムゾーンにかかわらず UTC の同じ日になる。
const date = z.string().date().pipe(z.coerce.date());
const article = z.object({
    lang: z.enum(locales),
    title: text,
    titleId: text,
    description: text,
    bodyHtml: z.string(),
    headings: z.array(z.object({ id: text, level: z.number(), text })),
});

export const blogSchema = article.extend({
    slug: text,
    category: z.enum(categories).default("technical"),
    featured: z.enum(["true", "false"]).optional().transform((value) => value === "true"),
    searchText: z.string(),
    publishedAt: date,
    updatedAt: date,
    author: text,
    tags: z.array(text),
});

export const privateSchema = article.extend({
    hash: text,
    author: text.optional(),
    publishedAt: date.optional(),
});

export const searchIndexSchema = z.array(z.object({
    url: text,
    title: text,
    description: text,
    keywords: z.string(),
    text: z.string(),
}));

export type SearchEntry = z.infer<typeof searchIndexSchema>[number];
