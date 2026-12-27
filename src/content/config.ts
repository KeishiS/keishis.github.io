import { defineCollection, z } from "astro:content";
import { categories } from "@/lib/site";
import { locales } from "@/i18n/utils";
import { asciidocLoader } from "@/lib/content/loader";

const text = z.string().trim().min(1);
const date = z.union([
    z.string().date(),
    z.string().datetime({ offset: true, local: true }),
]).pipe(z.coerce.date());
const article = z.object({
    lang: z.enum(locales),
    title: text,
    titleId: text,
    description: text,
    bodyHtml: z.string(),
    headings: z.array(z.object({ id: text, level: z.number(), text })),
});

export const collections = {
    blog: defineCollection({
        loader: asciidocLoader("blog"),
        schema: article.extend({
            slug: text,
            category: z.enum(categories).default("technical"),
            featured: z.enum(["true", "false"]).optional().transform((value) => value === "true"),
            readingMinutes: z.number().int().positive(),
            searchText: z.string(),
            publishedAt: date,
            updatedAt: date,
            author: text,
            tags: z.array(text),
        }),
    }),
    private: defineCollection({
        loader: asciidocLoader("private"),
        schema: article.extend({
            hash: text,
            author: text.optional(),
            publishedAt: date.optional(),
        }),
    }),
};
