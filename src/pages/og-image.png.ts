import { ogImage } from "@/lib/ogImage";
import { loadProfile, loadSiteChrome } from "@/lib/siteData";

export function GET() {
    return ogImage(loadProfile("en").name, loadSiteChrome().site.title);
}
