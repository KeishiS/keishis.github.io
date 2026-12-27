import { execFile } from "node:child_process";
import { createRequire } from "node:module";
import path from "node:path";
import { promisify } from "node:util";

const run = promisify(execFile);
const require = createRequire(import.meta.url);
const fonts = path.dirname(require.resolve("@expo-google-fonts/noto-sans-jp/package.json"));

// 開発中はリクエスト時に標準出力から返し、本番は配信先へ直接書き込む。
export async function compileTypst(source: string, output = "-") {
    const { stdout, stderr } = await run("typst", ["compile", "--font-path", fonts, "--format", "pdf", source, output], {
        encoding: "buffer",
        maxBuffer: 64 * 1024 * 1024,
    });
    if (stderr.length) process.stderr.write(stderr);
    return stdout;
}
