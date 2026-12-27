import { AxeBuilder } from "@axe-core/playwright";
import { expect, test } from "@playwright/test";
import { openPage, pages } from "./pages";

for (const [label, url] of pages) {
    for (const colorScheme of ["light", "dark"] as const) {
        test(`${label}（${colorScheme}）のアクセシビリティ`, async ({ page }) => {
            await page.emulateMedia({ colorScheme });
            await openPage(page, url);
            const { violations } = await new AxeBuilder({ page })
                .exclude("astro-dev-toolbar")
                .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"])
                .analyze();
            const issues = violations.flatMap(({ id, nodes }) =>
                nodes.map(({ target, failureSummary }) => ({ id, target, failureSummary })),
            );
            expect(issues).toEqual([]);
        });
    }
}
