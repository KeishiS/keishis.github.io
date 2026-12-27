import { copyFileSync, existsSync, mkdirSync, writeFileSync } from "node:fs";
import { test } from "@playwright/test";
import { openPage, pages } from "./pages";

const dir = "test-results/visual";
const screens = {
    PC: { width: 1360, height: 900 },
    スマートフォン: { width: 375, height: 812 },
};

// 画像の一致は合否に使わず、直前の実行結果と並べて確認する。
test("代表ページの表示を比較する", async ({ page }) => {
    test.setTimeout(120_000);
    mkdirSync(dir, { recursive: true });
    const rows: string[] = [];
    for (const [label, url] of pages) {
        for (const [screen, viewport] of Object.entries(screens)) {
            await page.setViewportSize(viewport);
            for (const colorScheme of ["light", "dark"] as const) {
                await page.emulateMedia({ colorScheme });
                await openPage(page, url);
                const image = await page.screenshot({
                    fullPage: true, animations: "disabled", style: "astro-dev-toolbar { display: none }",
                });
                const name = `${url.split("/").filter(Boolean).join("-") || "home"}-${viewport.width}-${colorScheme}.png`;
                const current = `${dir}/${name}`;
                const previous = existsSync(current);
                if (previous) copyFileSync(current, `${dir}/previous-${name}`);
                writeFileSync(current, image);

                rows.push(`<details>
                    <summary>${label} · ${screen}（${viewport.width}px）· ${colorScheme}</summary>
                    <section>
                        <div>前回${previous ? preview("previous-" + name) : "<p>初回のため画像なし</p>"}</div>
                        <div>今回${preview(name)}</div>
                    </section>
                </details>`);
            }
        }
    }
    writeFileSync(`${dir}/index.html`, `<!doctype html><html lang="ja"><meta charset="utf-8">
        <title>表示の比較</title>
        <style>
            body { font: 16px/1.7 system-ui; margin: 2rem; color: #222c29; background: #faf8f3 }
            details { border-top: 1px solid #ccc; padding: .6rem 0 }
            summary { color: #216257; cursor: pointer }
            section { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 1rem; text-align: center }
            img { display: block; max-width: 100%; margin: auto; cursor: zoom-in }
        </style>
        <h1>表示の比較</h1><p>画像をクリックすると原寸で開きます。</p>${rows.join("\n")}</html>`);
    console.log(`${dir}/index.html`);
});

function preview(name: string) {
    return `<a href="${name}"><img src="${name}" loading="lazy" alt="原寸で開く"></a>`;
}
