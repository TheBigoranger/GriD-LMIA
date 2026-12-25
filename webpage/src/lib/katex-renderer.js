import katex from "katex";
import { katexOptions } from "./katex-options.js";

/** Render one formula to KaTeX HTML and MathML while preserving strict failures. */
export function renderMath(tex, { displayMode = false } = {}) {
  const markup = katex.renderToString(tex, {
    ...katexOptions,
    displayMode,
  });
  // KaTeX writes a formula three times. Search reads the MathML only, as in rehype-katex-strict.js.
  return markup.replace(/<annotation|<span class="katex-html"/g, '$& data-pagefind-ignore=""');
}
