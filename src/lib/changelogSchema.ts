import * as toml from "@iarna/toml";
import * as v from "valibot";
import { validateData } from "./validateData.ts";

const VersionSchema = v.object({
    version: v.string(),
    date: v.pipe(
        v.string(),
        v.isoDate(),
        v.check((value) => {
            const date = new Date(value);
            return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value;
        }, "Expected a valid calendar date."),
    ),
    summary: v.string(),
    added: v.optional(v.array(v.string())),
    changed: v.optional(v.array(v.string())),
    fixed: v.optional(v.array(v.string())),
});

const ChangelogSchema = v.object({
    versions: v.array(VersionSchema),
});

export type ChangelogEntry = v.InferOutput<typeof VersionSchema>;

export function parseChangelogToml(source: string): ChangelogEntry[] {
    let data: unknown;
    try {
        data = toml.parse(source);
    } catch (cause) {
        throw new Error(`TOML parse error in CHANGELOG.toml: ${cause}`, { cause });
    }
    return validateData("CHANGELOG.toml", ChangelogSchema, data).versions;
}
