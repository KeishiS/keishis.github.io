import type { APIRoute } from "astro";
import { loadBlogPosts, type BlogPost } from "@/lib/blog";
import { ogImage } from "@/lib/ogImage";

export async function getStaticPaths() {
    const posts = await loadBlogPosts();
    return posts.map(({ data }) => ({
        params: { lang: data.lang, slug: data.slug },
        props: { title: data.title, publishedAt: data.publishedAt, lang: data.lang },
    }));
}

type Props = Pick<BlogPost["data"], "title" | "publishedAt" | "lang">;

export const GET: APIRoute<Props> = ({ props }) => {
    const { title, publishedAt, lang } = props;
    const label = publishedAt.toLocaleDateString(lang, { dateStyle: "long", timeZone: "UTC" });
    return ogImage(title, label);
};
