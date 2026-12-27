import { ogImage } from "@/lib/ogImage";
import { loadProfile, loadSiteChrome } from "@/lib/siteData";

export function GET() {
    const profile = loadProfile("en");
    return ogImage(profile.name, profile.focus ?? loadSiteChrome().site.description);
}
