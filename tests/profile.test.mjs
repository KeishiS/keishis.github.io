import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import source from "../info.json" with { type: "json" };
import { parseChangelogToml } from "../src/lib/changelogSchema.ts";
import { parseInfoJson, publicationCategories } from "../src/lib/infoSchema.ts";
import {
    getFeaturedPublications,
    loadProfile,
    loadSiteChrome,
    publicationGroups,
} from "../src/lib/siteData.ts";
import { locales, useTranslations } from "../src/i18n/utils.ts";

test("言語に応じてプロフィール・経歴・ポートフォリオ・サイト名を切り替える", () => {
    for (const locale of locales) {
        const profile = loadProfile(locale);
        assert.equal(profile.name, source.profile[`name_${locale}`]);
        assert.equal(loadSiteChrome(locale).site.title, source.site[`title_${locale}`]);
        for (const key of ["education", "experience", "portfolio"]) {
            assert.deepEqual(
                profile[`${key}s`].map((entry) => entry.description),
                source.profile[key].map((entry) => entry[`description_${locale}`]),
            );
        }
    }
});

test("すべての業績分類に翻訳があり、日付と著者名を各言語の規則で表示できる", () => {
    assert.deepEqual(publicationGroups.map((group) => group.category), publicationCategories);
    for (const { category, publications } of publicationGroups) {
        for (const locale of locales) {
            assert.ok(useTranslations(locale)(`publications.category.${category}`));
        }
        assert.equal(publications.length, source[category].length);
        for (const [index, paper] of publications.entries()) {
            const raw = source[category][index];
            assert.deepEqual([paper.year, paper.month], raw.issued["date-parts"][0]);
            assert.ok(paper.container);
            assert.deepEqual(paper.author, raw.author.map(({ given, family }) =>
                raw.locale === "ja" ? family + given : `${given} ${family}`,
            ));
        }
    }
});

test("主要業績は分類を横断して新しい年月順に並び、元の順序を保つ", () => {
    const yearEnd = { year: 2024, month: 12, featured: true };
    const spring = { year: 2025, month: 4, featured: true };
    const newYear = { year: 2025, month: 1, featured: true };
    const groups = [
        { publications: [yearEnd, spring] },
        { publications: [{ year: 2026, month: 1 }, newYear] },
    ];
    assert.deepEqual(getFeaturedPublications(groups), [spring, newYear, yearEnd]);
    assert.deepEqual(groups[0].publications, [yearEnd, spring]);
});

test("業績の年月の範囲と要素数の誤りを入力ファイルと項目名付きで報告する", () => {
    const data = structuredClone(source);
    const paper = data.journal_paper[0];
    for (const date of [[2026, 0], [2026, 13], [2026, 1.5], [2026.5, 2], [2026], [2026, 1, 1]]) {
        paper.issued["date-parts"] = [date];
        assert.throws(
            () => parseInfoJson(data),
            /info\.json:[\s\S]*journal_paper\.0\.issued\.date-parts\.0/,
        );
    }
});

test("更新履歴の実データを解析し、構文エラーと無効な日付を区別する", async () => {
    const toml = await readFile(new URL("../CHANGELOG.toml", import.meta.url), "utf8");
    assert.ok(parseChangelogToml(toml).length > 0);
    assert.throws(() => parseChangelogToml("[["), /TOML parse error in CHANGELOG\.toml/);
    for (const date of ["2026-02-29", "2026-03-01xyz"]) {
        const entry = `[[versions]]\nversion = "1"\ndate = "${date}"\nsummary = "update"`;
        assert.throws(
            () => parseChangelogToml(entry),
            /CHANGELOG\.toml:[\s\S]*versions\.0\.date/,
        );
    }
});
