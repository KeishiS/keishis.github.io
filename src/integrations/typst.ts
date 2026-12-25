import { execFile } from "node:child_process";
import { promisify } from "node:util";

const run = promisify(execFile);

// 開発中はリクエスト時に標準出力から返し、本番は配信先へ直接書き込む。
export async function compileTypst(source: string, output = "-") {
    const { stdout } = await run("typst", ["compile", "--format", "pdf", source, output], {
        encoding: "buffer",
        maxBuffer: 64 * 1024 * 1024,
    });
    return stdout;
}
