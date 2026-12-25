import { defineCollection, z } from "astro:content";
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
    description: text,
    bodyHtml: z.string(),
});

export const collections = {
    blog: defineCollection({
        loader: asciidocLoader("blog"),
        schema: article.extend({
            slug: text,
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
