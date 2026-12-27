import * as v from "valibot";
import { locales } from "../i18n/utils.ts";
import { validateData } from "./validateData.ts";

const AuthorSchema = v.object({
    family: v.string(),
    given: v.string(),
});

const YearMonth = v.strictTuple([
    v.pipe(v.number(), v.integer()),
    v.pipe(v.number(), v.integer(), v.minValue(1), v.maxValue(12)),
]);

const CustomSchema = v.object({
    award: v.optional(v.string()),
});

const PublicationSchema = v.pipe(
    v.object({
        id: v.number(),
        type: v.picklist(["article-journal", "paper-conference", "software", "webpage"]),
        locale: v.picklist(locales),
        title: v.string(),
        author: v.pipe(v.array(AuthorSchema), v.minLength(1)),
        "container-title": v.optional(v.string()),
        "container-title-short": v.optional(v.string()),
        "event-title": v.optional(v.string()),
        issued: v.object({
            "date-parts": v.strictTuple([YearMonth]),
        }),
        URL: v.optional(v.string()),
        DOI: v.optional(v.string()),
        abstract: v.string(),
        custom: v.optional(CustomSchema),
        featured: v.optional(v.boolean()),
    }),
    v.check(
        (paper) => Boolean(
            paper["container-title"]?.trim() ||
            paper["container-title-short"]?.trim() ||
            paper["event-title"]?.trim(),
        ),
        "Specify container-title, container-title-short or event-title.",
    ),
);

const SiteSchema = v.object({
    title_ja: v.string(),
    title_en: v.string(),
    description_ja: v.string(),
    description_en: v.string(),
    copyright: v.string(),
});

const AffiliationSchema = v.object({
    role: v.string(),
    affiliation: v.string(),
    duration: v.string(),
    description_ja: v.optional(v.string()),
    description_en: v.optional(v.string()),
    custom: v.optional(CustomSchema),
});

const CertificationSchema = v.object({
    title: v.string(),
    date: v.string(),
});

export const stackCategories = [
    "algorithm",
    "frontend",
    "backend",
    "infra",
    "observability",
    "communication",
] as const;

const PortfolioSchema = v.object({
    title: v.string(),
    category: v.string(),
    description_ja: v.string(),
    description_en: v.string(),
    url: v.string(),
    tech_stack: v.optional(
        v.object(v.entriesFromList(stackCategories, v.optional(v.array(v.string())))),
    ),
    featured: v.optional(v.boolean()),
});

const ProfileSchema = v.object({
    name_ja: v.string(),
    name_en: v.string(),
    bio_ja: v.string(),
    bio_en: v.string(),
    focus_ja: v.optional(v.string()),
    focus_en: v.optional(v.string()),
    base_ja: v.optional(v.string()),
    base_en: v.optional(v.string()),
    email: v.optional(v.string()),
    avatar: v.string(),
    social: v.object({
        keybase: v.optional(v.string()),
        orcid: v.optional(v.string()),
        github: v.optional(v.string()),
        bluesky: v.optional(v.string()),
        x: v.optional(v.string()),
        youtube: v.optional(v.string()),
    }),
    education: v.array(AffiliationSchema),
    experience: v.array(AffiliationSchema),
    portfolio: v.array(PortfolioSchema),
    certification: v.array(CertificationSchema),
});

// 定義順を業績一覧の表示順として使う。
export const publicationCategories = [
    "journal_paper",
    "refereed_international_conference",
    "international_conference",
    "domestic_workshop",
] as const;

const InfoSchema = v.object({
    ...v.entriesFromList(publicationCategories, v.array(PublicationSchema)),
    profile: ProfileSchema,
    site: SiteSchema,
});

export type PublicationSource = v.InferOutput<typeof PublicationSchema>;
export type Info = v.InferOutput<typeof InfoSchema>;

export function parseInfoJson(data: unknown): Info {
    return validateData("info.json", InfoSchema, data);
}
