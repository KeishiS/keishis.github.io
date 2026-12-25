import source from "../../CHANGELOG.toml?raw";
import { parseChangelogToml } from "./changelogSchema.ts";

export const changelog = parseChangelogToml(source);
