import type { z } from "astro/zod";

export function validateData<T extends z.ZodTypeAny>(
    filename: string,
    schema: T,
    data: unknown,
): z.infer<T> {
    const result = schema.safeParse(data);
    if (result.success) return result.data;

    const issues = result.error.issues.map((issue) => {
        const path = issue.path.join(".");
        return `- ${path ? path + ": " : ""}${issue.message}`;
    });
    throw new Error(`Config validation failed for ${filename}:\n${issues.join("\n")}`);
}
