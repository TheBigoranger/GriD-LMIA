// What a visitor can read and reach at each screen width.
import assert from "node:assert/strict";
import { decode, rewrite } from "../browser-page.mjs";

/** Visible texts that end outside their match of `selector` and that no scrolling brings into view. */
const cutText = (page, selector) => page.locator(selector).evaluateAll((frames) => frames.filter((frame) => frame.checkVisibility()).flatMap((frame) => {
  const edge = frame.getBoundingClientRect().right;
  const walker = document.createTreeWalker(frame, NodeFilter.SHOW_TEXT);
  const cut = [];
  while (walker.nextNode()) {
    const text = walker.currentNode;
    let box = text.parentElement;
    if (!text.data.trim() || !box.checkVisibility() || box.closest(".katex-mathml")) continue;
    const range = document.createRange();
    range.selectNodeContents(text);
    if (range.getBoundingClientRect().right <= edge + 1) continue;
    const scrolls = () => /auto|scroll/.test(getComputedStyle(box).overflowX) && box.scrollWidth > box.clientWidth;
    while (box !== frame && !scrolls()) box = box.parentElement;
    if (!scrolls()) cut.push(text.data.trim());
  }
  return cut;
}));

/** Those of `words` that stand on two lines somewhere inside `selector`. */
const splitWords = (page, selector, words) => page.evaluate(([selector, words]) => words.filter((word) =>
  [...document.querySelectorAll(selector)].some((area) => {
    const walker = document.createTreeWalker(area, NodeFilter.SHOW_TEXT);
    while (walker.nextNode()) {
      const text = walker.currentNode;
      const start = text.data.indexOf(word);
      if (start < 0 || !text.parentElement.checkVisibility() || text.parentElement.closest("thead")?.offsetWidth <= 1) continue;
      const range = document.createRange();
      range.setStart(text, start);
      range.setEnd(text, start + word.length);
      const lines = [...range.getClientRects()].filter(({ width }) => width > 0.5);
      if (lines.at(-1).top - lines[0].top > 6) return true;
    }
    return false;
  })), [selector, words]);

/** Entries of the small matrix diagrams whose text another entry or the arrow covers. */
const coveredEntries = (page) => page.evaluate(() => [...document.querySelectorAll(".matrix-glyph")].flatMap((diagram) => {
  const entries = [...diagram.querySelectorAll("span")];
  const others = [...entries, diagram.querySelector("svg path")];
  return entries.filter((entry) => {
    const range = document.createRange();
    range.selectNodeContents(entry);
    const text = range.getBoundingClientRect();
    return others.some((other) => {
      const box = other.getBoundingClientRect();
      return other !== entry && box.left < text.right - 1 && box.right > text.left + 1 && box.top < text.bottom - 1 && box.bottom > text.top + 1;
    });
  }).map((entry) => entry.textContent);
}));

/** Waits until the React figure that matches `selector` answers to input. */
const ready = async (page, selector) => {
  await page.locator(selector).first().scrollIntoViewIfNeeded();
  await page.waitForFunction((selector) => !document.querySelector(selector).closest("astro-island").hasAttribute("ssr"), selector);
};

const constructor = "documents/reference/pdmat/constructor/";
const gridding = "documents/math/gridding-and-degree/";
const phone = { width: 360, height: 780 };

export default [
  {
    name: "figures keep their text inside the frame beside the sidebar",
    run: async ({ open }) => {
      for (const [route, figure] of [[constructor, ".cell-basis-expression"], [gridding, ".tensor-traversal"]]) {
        const page = await open(route);
        for (const width of [810, 1160]) {
          await page.setViewportSize({ width, height: 900 });
          assert.deepEqual(await cutText(page, figure), [], `${route} at ${width} px`);
        }
      }
    },
  },
  {
    name: "a larger browser font does not cut the basis explorer",
    run: async ({ base, browser }) => {
      const large = await browser.browserType().launch({ channel: process.env.PLAYWRIGHT_CHANNEL, args: ["--blink-settings=defaultFontSize=24"] });
      try {
        const page = await large.newPage({ viewport: { width: 1280, height: 900 } });
        await page.goto(base + constructor);
        assert.deepEqual(await cutText(page, ".cell-basis-expression"), []);
      } finally {
        await large.close();
      }
    },
  },
  {
    name: "numbers and names in figures stay on one line beside the sidebar",
    run: async ({ open }) => {
      for (const [route, area, words] of [
        ["documents/math/finite-certificates/direct-and-polya/", ".polya-table", ["-0.0233", "Increment", "Degree", "Smallest"]],
        ["documents/reader-aids/", "main figure", ["usePutinar", "useFullBox", "yalmiperror"]],
        ["documents/math/sos-certificates/", "main figure", ["coefficients", "constraints"]],
        ["documents/math/modeling-and-analysis/dpd-lmi-and-lpv-l2-gain/", "main figure", ["certificate", "parameter"]],
        ["documents/", "main table", ["Indexed", "indexed"]],
        ["install/", "main figure", ["resolution", "Incomplete"]],
        ["documents/reference/pdlmi/toyalmip/", "main figure", ["InconclusiveCertificate"]],
      ]) {
        const page = await open(route);
        for (const width of [820, 1160, 1280]) {
          await page.setViewportSize({ width, height: 900 });
          assert.deepEqual(await splitWords(page, area, words), [], `${route} at ${width} px`);
        }
      }
    },
  },
  {
    name: "every entry of the small matrix diagrams is visible",
    run: async ({ open }) => {
      for (const route of ["pdbase/matrix-operations", "pdmat/algebra", "pdmat/indexing-and-inspection", "pdmat/structural-operations", "pdvar/indexing-and-inspection", "pdvar/structural-operations"]) {
        const page = await open(`documents/reference/${route}/`);
        for (const width of [280, 390, 600, 820, 1366]) {
          await page.setViewportSize({ width, height: 900 });
          assert.deepEqual(await coveredEntries(page), [], `${route} at ${width} px`);
          assert.deepEqual(await cutText(page, ".matrix-glyph-diagram"), [], `${route} at ${width} px`);
        }
      }
    },
  },
  {
    name: "a click in a low grid cell selects the cell, and the nodes still drag",
    run: async ({ open }) => {
      const page = await open(gridding, { hasTouch: true });
      const figure = page.locator(".grid-partition-explorer");
      await ready(page, ".grid-partition-explorer");
      await figure.getByRole("tab", { name: "2D" }).click();
      const first = figure.getByLabel("Middle node of axis rho 1");
      const second = figure.getByLabel("Middle node of axis rho 2");
      await second.focus();
      await page.keyboard.press("Home");
      const node = await first.inputValue();
      const cell = figure.getByRole("button", { name: "Cell (2, 1)," });
      await cell.evaluate((element) => element.scrollIntoView({ block: "center", behavior: "instant" }));
      const box = await cell.boundingBox();
      await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
      assert.equal(await first.inputValue(), node, "the click moved a node");
      assert.equal(await cell.getAttribute("aria-pressed"), "true");

      const bottom = box.y + box.height + 1;
      await page.mouse.move(box.x, bottom);
      await page.mouse.down();
      await page.mouse.move(box.x + 60, bottom, { steps: 4 });
      await page.mouse.up();
      const dragged = Number(await first.inputValue());
      assert.ok(dragged > Number(node), "a node does not drag with the mouse");

      const start = (await cell.boundingBox()).x;
      const touch = await page.context().newCDPSession(page);
      const send = (type, x) => touch.send("Input.dispatchTouchEvent", { type, touchPoints: x === undefined ? [] : [{ x, y: bottom }] });
      await send("touchStart", start);
      for (const step of [15, 30, 45, 60]) await send("touchMove", start - step);
      await send("touchEnd");
      assert.ok(Number(await first.inputValue()) < dragged, "a node does not drag with a finger");
    },
  },
  {
    name: "tables and grids in figures are readable on the narrowest screens",
    run: async ({ open }) => {
      for (const [route, figure] of [["documents/math/bernstein-polynomial/", ".bernstein-concept"], [gridding, ".tensor-traversal"]]) {
        const page = await open(route, { viewport: { width: 280, height: 653 } });
        assert.deepEqual(await cutText(page, figure), [], route);
      }
      const page = await open("documents/math/coordinates-and-bernstein/coefficient-algebra/", { viewport: { width: 320, height: 900 } });
      await ready(page, ".plan-explorer");
      const figure = page.locator(".plan-explorer").first();
      await figure.getByLabel("Old degree").fill("2 2");
      await figure.getByLabel("New degree").fill("4 4");
      await figure.getByLabel("Old coefficients").fill("-123456.789 0.000012345 987654.321 -1.5e-7 3333.3333 -777777.77 0.1 55555.555 -9.87654e8");
      assert.deepEqual(await cutText(page, ".plan-explorer"), []);
    },
  },
  {
    name: "no page scrolls sideways, also with every disclosure open",
    run: async ({ open }) => {
      for (const route of ["math/sos-certificates", "reference-index", "getting-started/installation", "reference/pdbase", "reference/pdlmi", "reference/pdmat", "reference/pdvar", "reference/pdvar/algebra"]) {
        const page = await open(`documents/${route}/`);
        await page.evaluate(() => document.querySelectorAll("main details").forEach((details) => { details.open = true; }));
        for (const width of [280, 320, 640, 820, 900]) {
          await page.setViewportSize({ width, height: 700 });
          const extra = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
          assert.ok(extra <= 1, `${route} is ${extra} px wider than a ${width} px screen`);
        }
      }
    },
  },
  {
    name: "iOS Safari does not zoom into a field on touch screens",
    run: async ({ open }) => {
      for (const route of ["math/sos-certificates", "math/coordinates-and-bernstein/coefficient-algebra", "math/finite-certificates/markov-lukacs-and-putinar", "math/finite-certificates/sparseputinar", "math/finite-certificates/sparsefullbox-and-fullbox", "reference/pdlmi", "reference/pdmat/algebra", "reference/pdmat/elevate", "reference/pdvar/rhodiff"]) {
        const page = await open(`documents/${route}/`, { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
        const small = await page.locator("main :is(input:not([type=range], [type=radio], [type=checkbox]), select, textarea)")
          .evaluateAll((fields) => fields.map((field) => parseFloat(getComputedStyle(field).fontSize)).filter((size) => size < 16));
        assert.deepEqual(small, [], `${route} has fields with a smaller font than 16 px`);
      }
    },
  },
  {
    name: "axis labels of the plot figure are at least 9 px high on a phone",
    run: async ({ open }) => {
      const page = await open("documents/reference/pdmat/plot/", { viewport: phone });
      const heights = await page.locator("main figure svg text").evaluateAll((texts) => texts.filter((text) => text.checkVisibility())
        .map((text) => parseFloat(getComputedStyle(text).fontSize) * text.getScreenCTM().a));
      assert.ok(Math.min(...heights) >= 9, `an axis label is ${Math.min(...heights).toFixed(1)} px high`);
    },
  },
  {
    name: "call graph text is at least 9 px high on a phone",
    run: async ({ open }) => {
      const page = await open("documents/reference/pdmat/algebra/", { viewport: phone });
      const images = await page.locator(".call-graph img").evaluateAll((elements) => elements.filter((element) => element.checkVisibility())
        .map((element) => ({ source: element.src, width: element.getBoundingClientRect().width })));
      assert.equal(images.length, 2);
      for (const { source, width } of images) {
        await page.goto(source);
        const height = await page.evaluate((width) => {
          const sizes = [...document.querySelectorAll("text")].filter((text) => text.textContent.trim()).map((text) => parseFloat(getComputedStyle(text).fontSize));
          return Math.min(...sizes) * width / document.documentElement.viewBox.baseVal.width;
        }, width);
        assert.ok(height >= 9, `${source} has ${height.toFixed(1)} px text`);
      }
    },
  },
  {
    name: "a visible arrow marks each closed and open group of the API lookup",
    run: async ({ open }) => {
      const page = await open("documents/reference-index/");
      const summary = page.locator(".reference-index summary").first();
      const arrow = async () => {
        await summary.evaluate((element) => Promise.all(element.getAnimations({ subtree: true }).map((animation) => animation.finished)));
        const row = await summary.boundingBox();
        const text = await summary.locator("strong").boundingBox();
        const image = await page.screenshot({ clip: { x: row.x, y: row.y + 4, width: text.x - row.x - 1, height: row.height - 8 } });
        const colors = await decode(page, image);
        return colors.flatMap(([red], index) => (Math.abs(red - colors[0][0]) > 90 ? [index] : []));
      };
      const closed = await arrow();
      assert.ok(closed.length >= 8, `only ${closed.length} pixels of the arrow are visible`);
      await summary.click();
      await page.mouse.move(0, 0);
      assert.notDeepEqual(await arrow(), closed, "the arrow does not turn");
    },
  },
  {
    // Safari before 16.4 drops media queries written as (width >= 50rem), and before 16.0 also container queries.
    name: "the layout works in Safari 15.4",
    run: async ({ open }) => {
      const old = rewrite((text) => text
        .replace(/@media[^{]*/g, (query) => query.replace(/\(\s*(?:width|height)\s*[<>][^)]*\)/g, "(unknown: 1)"))
        .replaceAll("@container", "@unknown").replaceAll("container-type", "unknown-type"));
      const page = await open(constructor, { viewport: { width: 1280, height: 800 } }, old);
      assert.ok(await page.locator("#starlight__sidebar a").first().isVisible(), "the sidebar is missing at 1280 px");
      for (const route of [constructor, gridding, "documents/reference/pdlmi/", "documents/reference/pdmat/algebra/"]) {
        const phonePage = await open(route, { viewport: { width: 390, height: 800 } }, old);
        assert.deepEqual(await cutText(phonePage, ".diagram-frame"), [], route);
      }
    },
  },
  {
    name: "a larger font on a small phone leaves every matrix entry within reach",
    run: async ({ open }) => {
      const page = await open("documents/reference/pdmat/algebra/", { viewport: { width: 320, height: 700 } });
      await page.addStyleTag({ content: "html { font-size: 150% }" });
      assert.deepEqual(await cutText(page, ".matrix-glyph-diagram"), []);
    },
  },
];
