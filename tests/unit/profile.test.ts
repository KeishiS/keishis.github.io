import assert from "node:assert/strict";
import test from "node:test";
import source from "../../info.json" with { type: "json" };
import { parseInfoJson, publicationCategories } from "../../src/lib/infoSchema.ts";
import {
    formatAuthorName,
    getFeaturedPublications,
    loadProfile,
    loadSiteChrome,
    publicationGroups,
} from "../../src/lib/siteData.ts";
import { locales, useTranslations } from "../../src/i18n/utils.ts";

test("言語に応じてプロフィール・経歴・ポートフォリオ・サイト名を切り替える", () => {
    for (const locale of locales) {
        const profile = loadProfile(locale);
        assert.equal(profile.name, source.profile[`name_${locale}`]);
        assert.equal(loadSiteChrome(locale).site.title, source.site[`title_${locale}`]);
        for (const key of ["education", "experience", "portfolio"] as const) {
            assert.deepEqual(
                profile[`${key}s`].map((entry) => entry.description),
                source.profile[key].map((entry) => entry[`description_${locale}`]),
            );
        }
    }
});

test("すべての業績分類に翻訳があり、発表年月と掲載先を取得できる", () => {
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
            assert.equal(paper.author.length, raw.author.length);
        }
    }
});

test("業績の掲載言語に応じた姓名の順序よりも著者の表示名を優先する", () => {
    assert.equal(formatAuthorName({ family: "三戸", given: "圭史" }, "ja"), "三戸圭史");
    assert.equal(formatAuthorName({ family: "Sando", given: "Keishi" }, "en"), "Keishi Sando");
    assert.equal(formatAuthorName({ family: "Le", given: "Tam", display: "Tam Le" }, "ja"), "Tam Le");
    const data = parseInfoJson(source);
    data.journal_paper[0].author[0].display = "  ";
    assert.throws(() => parseInfoJson(data), /author\.0\.display/);
});

test("主要業績は分類を横断して新しい年月順に並び、元の順序を保つ", () => {
    const [first, second] = publicationGroups;
    const selected = { ...first.publications[0], featured: true };
    const yearEnd = { ...selected, year: 2024, month: 12 };
    const spring = { ...selected, year: 2025, month: 4 };
    const newYear = { ...selected, year: 2025, month: 1 };
    const unselected = { ...selected, year: 2026, month: 1, featured: undefined };
    const groups = [
        { ...first, publications: [yearEnd, spring] },
        { ...second, publications: [unselected, newYear] },
    ];
    assert.deepEqual(getFeaturedPublications(groups), [spring, newYear, yearEnd]);
    assert.deepEqual(groups[0].publications, [yearEnd, spring]);
});

test("業績の年月の範囲と要素数の誤りを入力ファイルと項目名付きで報告する", () => {
    for (const date of [[2026, 0], [2026, 13], [2026, 1.5], [2026.5, 2], [2026], [2026, 1, 1]]) {
        const paper = { ...source.journal_paper[0], issued: { "date-parts": [date] } };
        assert.throws(
            () => parseInfoJson({ ...source, journal_paper: [paper] }),
            /info\.json:[\s\S]*journal_paper\.0\.issued\.date-parts\.0/,
        );
    }
});

test("業績の掲載先がどの項目にもない場合は、該当する業績と入力候補を示す", () => {
    const data = parseInfoJson(source);
    const paper = data.journal_paper[0];
    paper["container-title"] = " ";
    delete paper["container-title-short"];
    delete paper["event-title"];
    assert.throws(() => parseInfoJson(data), /journal_paper\.0: .*container-title.*event-title/);
});
