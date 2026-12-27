import { renderToString } from "katex";

// HTML と読み上げ用 MathML を一緒に出力する。未対応の式はビルド時に検出する。
export function renderMath(tex: string, displayMode = false): string {
    return renderToString(tex.trim(), { displayMode, throwOnError: true, trust: false });
}
