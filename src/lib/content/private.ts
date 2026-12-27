import { createHash } from "node:crypto";
import { existsSync } from "node:fs";
import { loadEnvFile } from "node:process";

export function privatePageSalt(): string {
    if (!process.env.PRIVATE_PAGE_SALT && existsSync(".env")) loadEnvFile(".env");
    const salt = process.env.PRIVATE_PAGE_SALT;
    if (!salt) throw new Error("限定公開ページには PRIVATE_PAGE_SALT が必要です。");
    return salt;
}

// 発行済み URL を維持するため、入力順と先頭 20 桁を固定する。
export function privatePageHash(pageId: string, salt: string): string {
    return createHash("sha256").update(pageId + salt).digest("hex").slice(0, 20);
}
