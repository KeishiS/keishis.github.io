import { postPath } from "@/lib/site";
import rss from "@astrojs/rss";
import type { APIContext, InferGetStaticPropsType } from "astro";
import { useTranslations } from "@/i18n/utils";
import { loadBlogByLocale } from "@/lib/blog";
import { loadSiteChrome } from "@/lib/siteData";

export async function getStaticPaths() {
    const groups = await loadBlogByLocale();
    return groups.map(({ lang, posts }) => ({
        params: { lang },
        props: { lang, posts },
    }));
}

type Props = InferGetStaticPropsType<typeof getStaticPaths>;

export function GET({ site, props }: APIContext<Props>) {
    if (!site) throw new Error("RSS requires site in astro.config.mjs");
    const { lang, posts } = props;
    const t = useTranslations(lang);

    return rss({
        title: loadSiteChrome(lang).site.title,
        description: t("blog.list_description"),
        site,
        items: posts.map(({ data }) => ({
            title: data.title,
            pubDate: data.publishedAt,
            description: data.description,
            link: postPath(lang, data.slug),
        })),
        customData: `<language>${lang}</language>`,
    });
}
