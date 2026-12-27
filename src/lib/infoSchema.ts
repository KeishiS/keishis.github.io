import { z } from "astro/zod";
import { locales } from "../i18n/utils.ts";
import { validateData } from "./validateData.ts";

const AuthorSchema = z.object({
    family: z.string(),
    given: z.string(),
    display: z.string().trim().min(1).optional(),
});

const YearMonth = z.tuple([
    z.number().int(),
    z.number().int().min(1).max(12),
]);

const CustomSchema = z.object({
    award: z.string().optional(),
});

const PublicationSchema = z.object({
    id: z.number(),
    type: z.enum(["article-journal", "paper-conference", "software", "webpage"]),
    locale: z.enum(locales),
    title: z.string(),
    author: z.array(AuthorSchema).min(1),
    "container-title": z.string().optional(),
    "container-title-short": z.string().optional(),
    "event-title": z.string().optional(),
    issued: z.object({
        "date-parts": z.tuple([YearMonth]),
    }),
    URL: z.string().optional(),
    DOI: z.string().optional(),
    abstract: z.string(),
    custom: CustomSchema.optional(),
    featured: z.boolean().optional(),
}).refine(
    (paper) => Boolean(
        paper["container-title"]?.trim() ||
        paper["container-title-short"]?.trim() ||
        paper["event-title"]?.trim(),
    ),
    "Specify container-title, container-title-short or event-title.",
);

const SiteSchema = z.object({
    title_ja: z.string(),
    title_en: z.string(),
    description_ja: z.string(),
    description_en: z.string(),
    copyright: z.string(),
});

const AffiliationSchema = z.object({
    role: z.string(),
    affiliation: z.string(),
    duration: z.string(),
    description_ja: z.string().optional(),
    description_en: z.string().optional(),
    custom: CustomSchema.optional(),
});

const CertificationSchema = z.object({
    title: z.string(),
    title_en: z.string().optional(),
    date: z.string(),
});

const stackItems = z.array(z.string()).optional();
const TechStackSchema = z.object({
    algorithm: stackItems,
    frontend: stackItems,
    backend: stackItems,
    infra: stackItems,
    observability: stackItems,
    communication: stackItems,
});

export const stackCategories = TechStackSchema.keyof().options;

const PortfolioSchema = z.object({
    title: z.string(),
    category: z.string(),
    description_ja: z.string(),
    description_en: z.string(),
    url: z.string(),
    tech_stack: TechStackSchema.optional(),
    featured: z.boolean().optional(),
});

const ProfileSchema = z.object({
    name_ja: z.string(),
    name_en: z.string(),
    bio_ja: z.string(),
    bio_en: z.string(),
    focus_ja: z.string().optional(),
    focus_en: z.string().optional(),
    base_ja: z.string().optional(),
    base_en: z.string().optional(),
    email: z.string().optional(),
    social: z.object({
        keybase: z.string().optional(),
        orcid: z.string().optional(),
        github: z.string().optional(),
        bluesky: z.string().optional(),
        x: z.string().optional(),
        youtube: z.string().optional(),
    }),
    education: z.array(AffiliationSchema),
    experience: z.array(AffiliationSchema),
    portfolio: z.array(PortfolioSchema),
    certification: z.array(CertificationSchema),
});

// 定義順を業績一覧の表示順として使う。
const publications = z.array(PublicationSchema);
const PublicationGroupsSchema = z.object({
    journal_paper: publications,
    refereed_international_conference: publications,
    international_conference: publications,
    domestic_workshop: publications,
});

export const publicationCategories = PublicationGroupsSchema.keyof().options;

const InfoSchema = PublicationGroupsSchema.extend({
    profile: ProfileSchema,
    site: SiteSchema,
});

export type PublicationSource = z.infer<typeof PublicationSchema>;
export type Info = z.infer<typeof InfoSchema>;

export function parseInfoJson(data: unknown): Info {
    return validateData("info.json", InfoSchema, data);
}
