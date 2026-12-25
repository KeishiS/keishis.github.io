import * as v from "valibot";

export function validateData<T extends v.GenericSchema>(
    filename: string,
    schema: T,
    data: unknown,
): v.InferOutput<T> {
    const result = v.safeParse(schema, data);
    if (result.success) return result.output;

    const issues = result.issues.map((issue) => {
        const path = v.getDotPath(issue);
        return `- ${path ? path + ": " : ""}${issue.message}`;
    });
    throw new Error(`Config validation failed for ${filename}:\n${issues.join("\n")}`);
}
