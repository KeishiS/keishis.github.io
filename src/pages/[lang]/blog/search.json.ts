import type { APIContext, InferGetStaticPropsType } from "astro";
import { useTranslations } from "@/i18n/utils";
import { loadBlogByLocale } from "@/lib/blog";
import type { SearchEntry } from "@/lib/content/schema";
import { postPath } from "@/lib/site";

export async function getStaticPaths() {
    const groups = await loadBlogByLocale();
    return groups.map(({ lang, posts }) => {
        const t = useTranslations(lang);
        const entries = posts.map(({ data }): SearchEntry => ({
            url: postPath(lang, data.slug),
            title: data.title,
            description: data.description,
            keywords: [data.author, t(`category.${data.category}`), ...data.tags].join(" "),
            text: data.searchText.replace(/\s+/g, " ").trim(),
        }));
        return { params: { lang }, props: { entries } };
    });
}

type Props = InferGetStaticPropsType<typeof getStaticPaths>;

export function GET({ props }: APIContext<Props>) {
    return Response.json(props.entries);
}
