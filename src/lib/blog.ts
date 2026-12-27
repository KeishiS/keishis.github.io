import { getCollection, type CollectionEntry } from "astro:content";
import { locales, type Locale } from "@/i18n/utils";
import { categories } from "./site";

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

function buildNavigation(posts: BlogPost[]) {
    const tags = [...new Set(posts.flatMap(({ data }) => data.tags))].sort();
    const used = new Set(posts.map(({ data }) => data.category));

    // 記事カードの日付と同じ UTC で分類し、記事と同じ新しい順を保つ。
    const byYear = Map.groupBy(posts, ({ data }) => data.publishedAt.toISOString().slice(0, 4));
    const years = Array.from(byYear, ([year, posts]) => {
        const byMonth = Map.groupBy(posts, ({ data }) => data.publishedAt.toISOString().slice(5, 7));
        const months = Array.from(byMonth, ([month, posts]) => ({ month, posts }));
        return { year, posts, months };
    });

    return { tags, categories: categories.filter((category) => used.has(category)), years };
}

export type BlogNavigation = ReturnType<typeof buildNavigation>;

export async function loadBlogByLocale() {
    const allPosts = await loadBlogPosts();
    return locales.map((lang) => {
        const posts = allPosts.filter(({ data }) => data.lang === lang);
        return { lang, posts, navigation: buildNavigation(posts) };
    });
}

export function archiveLabel(lang: Locale, year: string, month?: string) {
    const date = new Date(`${year}-${month ?? "01"}-01T00:00:00Z`);
    return date.toLocaleDateString(lang, {
        year: "numeric",
        month: month ? "long" : undefined,
        timeZone: "UTC",
    });
}

// 同じ言語の記事を新しい順に受け取り、前後へのリンクと重複しない関連記事を選ぶ。
export function postNavigation(posts: BlogPost[], index: number) {
    const current = posts[index].data;
    const tags = new Set(current.tags);
    const related = posts
        .filter((_, i) => Math.abs(i - index) > 1)
        .map((post) => ({
            post,
            sharedTags: post.data.tags.filter((tag) => tags.has(tag)).length,
            sameCategory: post.data.category === current.category,
        }))
        .filter(({ sharedTags, sameCategory }) => sharedTags > 0 || sameCategory)
        // 同点の場合は元の公開日順を維持する。
        .sort((a, b) => b.sharedTags - a.sharedTags || Number(b.sameCategory) - Number(a.sameCategory))
        .slice(0, 3)
        .map(({ post }) => post.data);

    return {
        previous: posts[index + 1]?.data,
        next: posts[index - 1]?.data,
        related,
    };
}
