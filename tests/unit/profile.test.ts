import assert from "node:assert/strict";
import test from "node:test";
import { parseInfoJson } from "../../src/lib/infoSchema.ts";
import { formatAuthorName } from "../../src/lib/siteData.ts";
import { info, paper } from "../fixtures/info.ts";

function parsePaper(value: unknown) {
    return parseInfoJson({ ...info, journal_paper: [value] });
}

test("業績の掲載言語に応じた姓名の順序よりも著者の表示名を優先する", () => {
    assert.equal(formatAuthorName({ family: "三戸", given: "圭史" }, "ja"), "三戸圭史");
    assert.equal(formatAuthorName({ family: "Sando", given: "Keishi" }, "en"), "Keishi Sando");
    assert.equal(formatAuthorName({ family: "Le", given: "Tam", display: "Tam Le" }, "ja"), "Tam Le");
    const author = { family: "Le", given: "Tam", display: "  " };
    assert.throws(() => parsePaper({ ...paper, author: [author] }), /author\.0\.display/);
});

test("業績の年月の範囲と要素数の誤りを入力ファイルと項目名付きで報告する", () => {
    for (const date of [[2026, 0], [2026, 13], [2026, 1.5], [2026.5, 2], [2026], [2026, 1, 1]]) {
        assert.throws(
            () => parsePaper({ ...paper, issued: { "date-parts": [date] } }),
            /info\.json:[\s\S]*journal_paper\.0\.issued\.date-parts\.0/,
        );
    }
});

test("業績の掲載先がどの項目にもない場合は、該当する業績と入力候補を示す", () => {
    const invalid = { ...paper, "container-title": " " };
    assert.throws(() => parsePaper(invalid), /journal_paper\.0: .*container-title.*event-title/);
});
