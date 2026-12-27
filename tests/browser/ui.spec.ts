import { expect, test } from "@playwright/test";
import { technicalArticle } from "./pages";

const mobile = { width: 375, height: 812 };

test("ブログ検索の結果からキーボードで記事を開ける", async ({ page }) => {
    await page.goto("/ja/blog/");
    const title = await page.getByRole("article").first().getByRole("heading").innerText();
    const input = page.getByRole("searchbox", { name: "ブログ全体を検索" });
    await input.fill(title);
    const result = page.getByRole("search").getByRole("link").first();
    await expect(result).toContainText(title);
    await input.press("Enter");
    await expect(result).toBeFocused();
    await page.keyboard.press("Enter");
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(title);
});

for (const action of ["キーボード", "クリック"]) {
    test(`${action}で開いたモバイルメニューを Escape で閉じるとフォーカスが戻る`, async ({ page }) => {
        await page.setViewportSize(mobile);
        await page.goto("/");
        const menu = page.getByRole("button", { name: "メニュー" });
        const nav = page.getByRole("navigation", { name: "メニュー" });
        if (action === "キーボード") {
            await menu.press("Enter");
            await expect(nav.getByRole("link").first()).toBeFocused();
        } else {
            await menu.click();
        }
        await expect(nav).toBeVisible();
        await expect(menu).toHaveAttribute("aria-expanded", "true");
        await page.keyboard.press("Escape");
        await expect(nav).toBeHidden();
        await expect(menu).toHaveAttribute("aria-expanded", "false");
        await expect(menu).toBeFocused();
    });
}

test("スマートフォンでメニューを開かず、切り替え先の言語名を押して日英を往復できる", async ({ page }) => {
    await page.setViewportSize(mobile);
    await page.goto("/");
    for (const [name, lang, url] of [["English", "en", "/en/"], ["日本語", "ja", "/"]]) {
        const link = page.getByRole("banner").getByRole("link", { name, exact: true });
        await expect(link).toHaveText(name);
        await expect(link).toHaveAttribute("lang", lang);
        await expect(link).toHaveAttribute("hreflang", lang);
        await link.click();
        await expect(page).toHaveURL(url);
        await expect(page.locator("html")).toHaveAttribute("lang", lang);
    }
});

test("キーボードで同じ記事の日本語版と英語版を往復できる", async ({ page }) => {
    await page.goto("/ja/blog/test-syntax/");
    const header = page.getByRole("banner");
    await header.getByRole("link", { name: "English", exact: true }).press("Enter");
    await expect(page).toHaveURL("/en/blog/test-syntax/");
    await header.getByRole("link", { name: "日本語", exact: true }).press("Enter");
    await expect(page).toHaveURL("/ja/blog/test-syntax/");
});

test("選んだダークテーマは再読み込み後も維持される", async ({ page }) => {
    await page.emulateMedia({ colorScheme: "light" });
    await page.goto("/");
    const root = page.locator("html");
    await expect(root).not.toHaveCSS("color-scheme", "dark");
    await page.getByRole("button", { name: "テーマを切り替える" }).click();
    await expect(root).toHaveCSS("color-scheme", "dark");
    await page.reload();
    await expect(root).toHaveCSS("color-scheme", "dark");
});

test("目次が表示されても本文幅を保ち、移動した節を目次で示す", async ({ page }) => {
    await page.setViewportSize({ width: 1279, height: 800 });
    await page.goto(technicalArticle);
    const toc = page.getByRole("navigation", { name: "目次" });
    const body = page.locator("#article-body");
    await expect(toc).toBeHidden();
    const width = await body.evaluate((el) => el.clientWidth);

    await page.setViewportSize({ width: 1280, height: 800 });
    await expect(toc).toBeVisible();
    expect(await body.evaluate((el) => el.clientWidth)).toBe(width);
    const link = toc.getByRole("link").nth(1);
    await link.click();
    await expect(link).toHaveAttribute("aria-current", "location");
    await expect(body.locator(":target")).toBeInViewport();
});

test("短い最終節に移動すると目次が末尾を示し、上に戻ると追従を再開する", async ({ page }) => {
    await page.setViewportSize({ width: 1360, height: 900 });
    await page.goto(technicalArticle);
    const toc = page.getByRole("navigation", { name: "目次" });
    const links = toc.getByRole("link");
    const current = toc.locator('[aria-current="location"]');

    await links.last().click();
    await expect(page.locator("#article-body :target")).toBeInViewport();
    await expect(links.last()).toHaveAttribute("aria-current", "location");
    await expect(current).toHaveCount(1);

    await links.first().click();
    await expect(links.first()).toHaveAttribute("aria-current", "location");
    await expect(current).toHaveCount(1);
});

test("狭い画面でも記事が横にはみ出さず、画像全体を表示して本文に戻れる", async ({ page }) => {
    await page.setViewportSize(mobile);
    await page.goto(technicalArticle);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(mobile.width);
    const scrollable = page.locator("pre[tabindex='0']").first();
    await scrollable.press("ArrowRight");
    await expect.poll(() => scrollable.evaluate((el) => el.scrollLeft)).toBeGreaterThan(0);
    const open = page.getByRole("button", { name: /^画像を拡大/ }).first();
    await open.click();
    const dialog = page.getByRole("dialog", { name: "画像を拡大" });
    await dialog.getByRole("button", { name: "全体を表示" }).click();
    await expect(dialog.getByRole("img")).toBeInViewport({ ratio: 1 });
    await page.keyboard.press("Escape");
    await expect(dialog).toBeHidden();
    await expect(open).toBeFocused();
});

test("コードのコピーボタンはタイトルを含めず原文を渡す", async ({ page }) => {
    await page.goto(technicalArticle);
    // 実行者のクリップボードを上書きしない。
    await page.evaluate(() => {
        navigator.clipboard.writeText = async (text) => sessionStorage.setItem("copied", text);
    });
    const figure = page.locator("figure:has(figcaption):has(pre code)").first();
    const source = await figure.locator("pre code").textContent();
    await figure.getByRole("button", { name: "コードをコピー" }).click();
    await expect(page.getByRole("status")).toHaveText("コピーしました");
    expect(await page.evaluate(() => sessionStorage.getItem("copied"))).toBe(source);
});
