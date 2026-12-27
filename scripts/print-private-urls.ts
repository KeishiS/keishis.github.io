import { siteUrl } from "../src/lib/site.ts";
import { listArticles } from "../src/lib/content/articles.ts";

const site = process.env.SITE_URL ?? siteUrl;
const mask = process.argv.includes("--mask");
process.env.INCLUDE_PRIVATE = "true";

for (const article of await listArticles("private")) {
    if (mask) console.log(`::add-mask::${article.routeSlug}`);
    else console.log(`${article.id}  ${new URL(article.url, site)}`);
}
