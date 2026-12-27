import { getCollection, type CollectionEntry } from "astro:content";
import { locales, otherLocale, type Locale } from "@/i18n/utils";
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

// 記事、RSS、検索用データの生成には一覧用の分類は不要。
export async function loadBlogByLocale() {
    const byLang = Map.groupBy(await loadBlogPosts(), ({ data }) => data.lang);
    return locales.map((lang) => ({ lang, posts: byLang.get(lang) ?? [] }));
}

// 生成するページを言語と識別子で照合する。片方にしかないページには切り替え先を付けない。
export function withAlternates<Params extends { lang: Locale }, Props extends object>(
    pages: { params: Params; props: Props }[],
    href: (params: Params) => string,
) {
    const paths = new Set(pages.map(({ params }) => href(params)));
    return pages.map(({ params, props }) => {
        const otherPath = href({ ...params, lang: otherLocale(params.lang) });
        return {
            params,
            props: { ...props, alternatePath: paths.has(otherPath) ? otherPath : undefined },
        };
    });
}

function buildNavigation(posts: BlogPost[]) {
    const tags = [...new Set(posts.flatMap(({ data }) => data.tags))].sort();
    const used = new Set(posts.map(({ data }) => data.category));

    return { tags, categories: categories.filter((category) => used.has(category)) };
}

export type BlogNavigation = ReturnType<typeof buildNavigation>;

export async function loadBlogListings() {
    const groups = await loadBlogByLocale();
    return groups.map(({ lang, posts }) => ({ lang, posts, navigation: buildNavigation(posts) }));
}

export async function loadTopics<T extends string>(
    names: (navigation: BlogNavigation) => readonly T[],
    matches: (data: BlogPost["data"], name: T) => boolean,
) {
    const groups = await loadBlogListings();
    return groups.flatMap(({ lang, posts, navigation }) =>
        names(navigation).map((name) => ({
            lang, name, navigation,
            posts: posts.filter(({ data }) => matches(data, name)),
        })),
    );
}

// 記事は公開日の降順なので、次の要素がひとつ前の記事になる。
export function postNavigation(posts: BlogPost[], index: number) {
    return {
        previous: posts[index + 1]?.data,
        next: posts[index - 1]?.data,
    };
}
