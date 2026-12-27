import { expect, type Page } from "@playwright/test";

// 横に長いコード、拡大できるローカル画像、短い最終節のある記事を選ぶ。
export const technicalArticle = "/ja/blog/rust-with-julia-and-python/";

export const pages = [
    ["ホーム", "/"],
    ["記事一覧", "/ja/blog/"],
    ["基本記法", "/ja/blog/test-syntax/"],
    ["数式と定理", "/ja/blog/test-math-theorem/"],
    ["技術記事", technicalArticle],
    ["研究業績", "/publications/"],
    ["制作物", "/portfolio/"],
] as const;

// 折りたたみの中身も検査・撮影する。リンク切れのページは比較画像に残さない。
export async function openPage(page: Page, url: string) {
    const response = await page.goto(url);
    expect(response?.ok(), url).toBe(true);
    await page.evaluate(async () => {
        for (const el of document.querySelectorAll<HTMLDetailsElement>("main details")) el.open = true;
        await document.fonts.ready;
    });
}
