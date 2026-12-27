import { defineCollection } from "astro:content";
import { asciidocLoader } from "@/lib/content/loader";
import { blogSchema, privateSchema } from "@/lib/content/schema";

export const collections = {
    blog: defineCollection({
        loader: asciidocLoader("blog"),
        schema: blogSchema,
    }),
    private: defineCollection({
        loader: asciidocLoader("private"),
        schema: privateSchema,
    }),
};
