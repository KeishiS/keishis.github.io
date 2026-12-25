import { getCollection, type CollectionEntry } from "astro:content";
import { locales } from "@/i18n/utils";

export type BlogPost = CollectionEntry<"blog">;

// 公開日が同じ場合も、ファイルの読み込み順に左右されないようにする。
export async function loadBlogPosts() {
    const posts = await getCollection("blog");
    return posts.sort(
        (a, b) =>
            b.data.publishedAt.getTime() - a.data.publishedAt.getTime() ||
            a.id.localeCompare(b.id, "en"),
    );
}

export async function loadBlogByLocale() {
    const allPosts = await loadBlogPosts();
    return locales.map((lang) => {
        const posts = allPosts.filter(({ data }) => data.lang === lang);
        const tags = [...new Set(posts.flatMap(({ data }) => data.tags))].sort();
        return { lang, posts, tags };
    });
}
