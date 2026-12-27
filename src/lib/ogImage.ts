import { createRequire } from "node:module";
import { readFile } from "node:fs/promises";
import { Resvg } from "@resvg/resvg-js";
import satori from "satori";

const require = createRequire(import.meta.url);
const font = readFile(require.resolve(
    "@expo-google-fonts/noto-sans-jp/700Bold/NotoSansJP_700Bold.ttf",
));

export async function ogImage(title: string, label: string) {
    const svg = await satori({
        type: "div",
        key: null,
        props: {
            style: {
                display: "flex", flexDirection: "column", justifyContent: "center",
                width: "100%", height: "100%", padding: 84,
                backgroundColor: "#faf8f3", color: "#222c29", borderLeft: "12px solid #216257",
                fontWeight: 700,
            },
            children: [
                {
                    type: "div",
                    props: {
                        style: { fontSize: 32, color: "#216257", marginBottom: 24 },
                        children: label,
                    },
                },
                {
                    type: "div",
                    props: {
                        style: { fontSize: 51, lineHeight: 1.3, lineClamp: 5 },
                        children: title,
                    },
                },
            ],
        },
    }, {
        width: 1200,
        height: 630,
        fonts: [{ name: "Noto Sans JP", data: await font, weight: 700, style: "normal" }],
    });

    const png = new Resvg(svg).render().asPng();
    return new Response(Uint8Array.from(png), { headers: { "Content-Type": "image/png" } });
}
