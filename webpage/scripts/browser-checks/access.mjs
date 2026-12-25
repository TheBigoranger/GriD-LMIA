// Reading and reaching the content: assistive technology, search, printing, contrast and high contrast.
import assert from "node:assert/strict";
import { decode, hydrate, rewrite } from "../browser-page.mjs";

const dpdPage = "documents/math/modeling-and-analysis/dpd-lmi-and-lpv-l2-gain/";

/** What the search index holds of each page that matches the query. */
const search = (page, base, query) => page.evaluate(async ([base, query]) => {
  const pagefind = await import(`${base}pagefind/pagefind.js`);
  const { results } = await pagefind.search(query);
  return Promise.all(results.map(async (result) => {
    const { url, content, excerpt } = await result.data();
    return { url, content, excerpt: excerpt.replace(/<\/?mark>/g, "") };
  }));
}, [base, query]);

/** Colours along a line of pixels, as painted. */
const pixels = async (page, clip) => decode(page, await page.screenshot({ clip, animations: "disabled" }));

/** WCAG contrast ratio of two colours. */
function contrast(...colours) {
  const [dark, light] = colours.map((colour) => colour
    .map((value) => value / 255)
    .map((value) => value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4)
    .reduce((sum, value, index) => sum + value * [0.2126, 0.7152, 0.0722][index], 0)).sort((a, b) => a - b);
  return (light + 0.05) / (dark + 0.05);
}

/** The entries that miss the required contrast. */
const below = (limit, found) => Object.fromEntries(Object.entries(found).filter(([, ratio]) => ratio < limit).map(([name, ratio]) => [name, ratio.toFixed(2)]));

const centre = (locator) => locator.evaluate((element) => element.scrollIntoView({ block: "center", behavior: "instant" }));

/** Contrast of the most visible pixel across the top edge of a box against what surrounds the box. */
async function edgeContrast(page, locator) {
  await centre(locator);
  const { x, y, width } = await locator.boundingBox();
  const line = await pixels(page, { x: Math.round(x + width / 2), y: Math.round(y) - 5, width: 1, height: 12 });
  return Math.max(...line.map((colour) => contrast(colour, line[0])));
}

/** Contrast that keyboard focus adds just outside the left edge of a control. */
async function focusContrast(page, locator) {
  await page.keyboard.press("Tab");
  await centre(locator);
  const { x, y, height } = await locator.boundingBox();
  const beside = { x: Math.round(x) - 9, y: Math.round(y + height / 2), width: 10, height: 1 };
  const before = await pixels(page, beside);
  await locator.focus();
  const after = await pixels(page, beside);
  return Math.max(...after.map((colour, index) => contrast(colour, before[index])));
}

const colour = (locator) => locator.evaluate((element) => getComputedStyle(element).color.match(/\d+/g).slice(0, 3).map(Number));

/** Loads the site as a browser does that lacks a CSS feature. */
const without = (feature, unknown) => rewrite((text) => text.replaceAll(feature, unknown));

export default [
  {
    name: "certificate cards are links in a list, and search keeps their words apart",
    run: async ({ open, base }) => {
      const page = await open("documents/math/finite-certificates/sparseputinar/");
      const cards = page.getByRole("figure", { name: "Six certificates" });
      assert.equal(await cards.getByRole("listitem").getByRole("link").count(), 6);
      const found = (await search(page, base, "putinar")).find(({ url }) => url.endsWith("/sparseputinar/"));
      assert.match(found.content, /Direct signs of the coefficients\W+Pólya Direct at a higher degree\W+Putinar one weight per parameter/);
    },
  },
  {
    name: "no link sits inside visually hidden text",
    run: async ({ open }) => {
      const page = await open(dpdPage);
      const hidden = await page.locator("main a[href]").evaluateAll((links) => links.filter((link) => {
        for (let box = link.parentElement; box; box = box.parentElement) {
          if (box.offsetWidth === 1 && box.offsetHeight === 1 && getComputedStyle(box).overflow === "hidden") return true;
        }
        return false;
      }).map((link) => link.textContent));
      assert.deepEqual(hidden, []);
    },
  },
  {
    name: "a call graph names its steps and branches for a screen reader",
    run: async ({ open }) => {
      const page = await open("documents/reference/pdmat/algebra/");
      const [alignment, product] = await page.locator("figure.call-graph").getByRole("img").evaluateAll((images) => images.map((image) => image.alt));
      assert.match(alignment ?? "", /^algebra or concatenation, then mergeGrid .*, then cell-row assembly\.$/);
      assert.match(product, /operand kind, then shared alignment \(parameter-dependent or numeric\) or affine product bridge \(bare affine sdpvar with pdmat\)\./);
      assert.match(product, /numeric convolution, then coefficient product result\./);
    },
  },
  {
    name: "the search result count is announced",
    run: async ({ open }) => {
      const page = await open("install/");
      await page.locator("site-search input").waitFor({ state: "attached" });
      await page.keyboard.press("Control+k");
      await page.locator("site-search input").fill("bernstein");
      const status = page.getByRole("dialog").getByRole("status").filter({ hasText: /^\d+ results for bernstein$/ });
      await status.waitFor({ state: "attached", timeout: 4000 }).catch(() => {});
      assert.equal(await status.count(), 1);
    },
  },
  {
    name: "search shows each formula once and without TeX",
    run: async ({ open, base }) => {
      const page = await open("install/");
      const results = [...await search(page, base, "putinar"), ...await search(page, base, "bernstein")];
      const holds = (route, text) => assert.ok(results.some(({ url, content }) => url.endsWith(route) && content.includes(text)), `${route} lacks "${text}"`);
      assert.deepEqual(results.filter(({ content }) => /\\(vect|frac|le|in|sum|mathcal)\b/.test(content)).map(({ url }) => url), []);
      // A Markdown formula, a formula of a component, and numbers that were tripled.
      holds("/math/primer/", "On each cell, S is now a polynomial in α∈[0,1], and we");
      holds("/GriD-LMIA/", "∀(ρ,ρ˙)∈P×R. Here");
      holds("/sparseputinar/", "9, 6, 6");
    },
  },
  {
    name: "the theme follows the system and the menu when storage is blocked",
    run: async ({ open }) => {
      const page = await open("install/", { colorScheme: "light" }, (page) => page.addInitScript(() => {
        Object.defineProperty(window, "localStorage", { configurable: true, get() { throw new DOMException("Access is denied for this document.", "SecurityError"); } });
      }));
      const background = () => page.evaluate(() => getComputedStyle(document.body).backgroundColor);
      const light = await background();
      assert.equal(light, "rgb(255, 255, 255)");
      const menu = page.getByLabel("Select theme").first();
      await menu.selectOption("dark");
      assert.notEqual(await background(), light);
      await menu.selectOption("light");
      assert.equal(await background(), light);
    },
  },
  {
    name: "text on the portfolio button and on teal is readable",
    run: async ({ open }) => {
      const about = await open("about/", { colorScheme: "dark" });
      const button = about.getByRole("link", { name: /portfolio/ }).last();
      await centre(button);
      const box = await button.boundingBox();
      const [fill] = await pixels(about, { x: Math.round(box.x + 9), y: Math.round(box.y + box.height / 2), width: 1, height: 1 });
      const found = { portfolio: contrast(await colour(button), fill) };

      const home = await open("");
      const label = home.getByRole("link", { name: "Reference" }).first().locator("span");
      const end = await label.boundingBox();
      const [teal] = await pixels(home, { x: Math.round(end.x + end.width) + 1, y: Math.round(end.y + end.height / 2), width: 1, height: 1 });
      found.reference = contrast(await colour(label), teal);
      const link = home.getByRole("link", { name: "Full version history" });
      await link.hover();
      found.hoveredLink = contrast(await colour(link), [255, 255, 255]);
      assert.deepEqual(below(4.5, found), {});
    },
  },
  {
    name: "keyboard focus and text fields stand out from their surroundings",
    run: async ({ open }) => {
      const found = {};
      const home = await open("");
      for (const name of ["Learn", "Partition the parameter box", "Full version history"]) {
        found[name] = await focusContrast(home, home.locator("main").getByRole("link", { name }).first());
      }
      const primer = await open("documents/math/primer/");
      found["figure button"] = await focusContrast(primer, primer.locator(".interactive-figure button:enabled").first());
      for (const colorScheme of ["light", "dark"]) {
        for (const [route, field] of [["documents/reference/pdmat/algebra/", "input"], ["documents/reference/pdvar/rhodiff/", "input"], ["documents/math/gridding-and-degree/", "select"]]) {
          const page = await open(route, { colorScheme });
          found[`${colorScheme} ${route}`] = await edgeContrast(page, page.locator(`.interactive-figure ${field}:not([type=range], [type=radio])`).first());
        }
      }
      assert.deepEqual(below(3, found), {});
    },
  },
  {
    name: "high contrast shows what is selected and how long a bar is",
    run: async ({ open }) => {
      const look = async (page, control) => {
        await centre(control);
        const { x, y } = await control.boundingBox();
        return (await pixels(page, { x: Math.round(x) + 6, y: Math.round(y) + 6, width: 1, height: 1 }))[0];
      };
      const found = {};
      for (const route of ["documents/math/gridding-and-degree/", "documents/reference/pdlmi/", "documents/reference/pdmat/constructor/", "documents/reference/pdmat/elevate/"]) {
        const page = await open(route, { forcedColors: "active", colorScheme: "dark" });
        const [on, off] = ["true", "false"].map((state) => page.locator(`.interactive-figure button:is([aria-selected=${state}], [aria-pressed=${state}])`).first());
        found[route] = contrast(await look(page, on), await look(page, off));
      }
      const primer = await open("documents/math/primer/", { forcedColors: "active", colorScheme: "dark" });
      const bar = primer.locator(".primer-bars__track").first();
      await centre(bar);
      const { x, y, width, height } = await bar.boundingBox();
      const line = await pixels(primer, { x: Math.round(x), y: Math.round(y + height / 2), width: Math.round(width), height: 1 });
      found["weight bar"] = contrast(line[5], line.at(-5));
      assert.deepEqual(below(3, found), {});
      // The caption says that the colour of an entry names its coefficient.
      const gram = await open("documents/math/sos-certificates/", { forcedColors: "active", colorScheme: "dark" });
      const entries = await gram.locator(".gram-example .gram-matrix > i[style]").evaluateAll((items) => items.map((item) => getComputedStyle(item).backgroundColor));
      assert.ok(new Set(entries).size > 1, `the Gram entries have the colours ${entries}`);
    },
  },
  {
    name: "paper shows whole lines and whole formulas",
    run: async ({ open }) => {
      const cut = [];
      for (const route of ["", "install/", "documents/reference/pdmat/algebra/", "documents/reference/pdvar/berntable/", "examples/"]) {
        // A4 with margins of 1 cm.
        const page = await open(route, { viewport: { width: 718, height: 1000 } }, (page) => page.emulateMedia({ media: "print" }));
        await page.waitForFunction(() => document.querySelector("[data-formula-fitted]") || !document.querySelector("[data-formula-fit]"));
        cut.push(...await page.locator("main :is(pre, table, .formula-display)").evaluateAll((boxes) => boxes
          .filter((box) => box.scrollWidth > box.clientWidth + 1 || box.scrollHeight > box.clientHeight + 1)
          .map((box) => `${box.scrollWidth} px in ${box.clientWidth} px: ${box.textContent.trim().slice(0, 30)}`)));
      }
      // The screen was wider than the paper when the formula was fitted.
      const wide = await open(dpdPage, {}, (page) => page.emulateMedia({ media: "print" }));
      await wide.waitForFunction(() => document.querySelector("main [data-formula-fitted]"));
      cut.push(...await wide.locator("main [data-formula-fitted]").evaluateAll((formulas) => formulas.flatMap((formula) => {
        formula.parentElement.style.width = "200px";
        return formula.scrollWidth > formula.clientWidth + 1 ? [`formula of ${formula.scrollWidth} px in ${formula.clientWidth} px`] : [];
      })));
      // The page ends in the middle of the formula. A formula that is not split pushes the rest to a third page.
      const page = await open(dpdPage);
      await page.waitForFunction(() => document.querySelector("main [data-formula-fitted]"));
      await page.locator("main .formula-display").first().evaluate((formula) => {
        const block = (height) => Object.assign(document.createElement("div"), { style: `height: ${height}px` });
        const { offsetHeight } = formula;
        document.body.replaceChildren(block(1000 - offsetHeight / 2), formula, block(1000 - offsetHeight * 0.75));
      });
      const pdf = await page.pdf({ width: "718px", height: "1000px" });
      const pages = pdf.toString("latin1").match(/\/Type \/Page\b/g).length;
      assert.deepEqual([cut, pages], [[], 3]);
    },
  },
  {
    name: "Safari does not select page text while a figure is dragged",
    run: async ({ open }) => {
      const page = await open("documents/math/gridding-and-degree/", {}, rewrite((text) => text.replace(/(?<!-)user-select:/g, "unknown-select:")));
      await hydrate(page);
      const tab = page.getByRole("tab", { name: "3D" });
      await tab.click();
      const cube = page.locator(".partition-cube");
      await centre(cube);
      const { x, y, width, height } = await cube.boundingBox();
      await page.mouse.move(x + width * 0.3, y + height * 0.3);
      await page.mouse.down();
      await page.mouse.move(x + width * 0.75, y + height + 60, { steps: 8 });
      assert.equal(await page.evaluate(() => getSelection().toString()), "");
    },
  },
  {
    name: "the label picker shows its choice and its focus without :has",
    run: async ({ open }) => {
      const page = await open("documents/math/coordinates-and-bernstein/coefficient-algebra/", {}, without(":has(", ":unknown("));
      const picker = page.locator(".label-picker").first();
      const chosen = picker.locator("label", { has: page.locator(":checked") });
      const other = picker.locator("label", { has: page.locator(":not(:checked)") }).first();
      const [on, off] = [await edgeContrast(page, chosen), await edgeContrast(page, other)];
      assert.ok(on > 2 * off, `edge of the chosen label ${on.toFixed(2)}, of another ${off.toFixed(2)}`);
      const { x, y, height } = await chosen.boundingBox();
      const beside = { x: Math.round(x) - 6, y: Math.round(y + height / 2), width: 6, height: 1 };
      await page.keyboard.press("Tab");
      const before = await pixels(page, beside);
      await picker.getByRole("radio", { checked: true }).focus();
      const after = await pixels(page, beside);
      assert.ok(Math.max(...after.map((colour, index) => contrast(colour, before[index]))) >= 3, "focus");
    },
  },
  {
    name: "figures keep their frames without color-mix",
    run: async ({ open }) => {
      const page = await open("documents/reference/pdmat/evaluate/", {}, without("color-mix(", "unknown-mix("));
      const edge = await edgeContrast(page, page.locator(".interactive-figure [role=tab][aria-selected=false]").first());
      assert.ok(edge >= 1.5, `edge of a tab ${edge.toFixed(2)}`);
    },
  },
  {
    name: "drawings show no black areas without color-mix",
    run: async ({ open }) => {
      for (const [route, shape] of [["documents/math/coordinates-and-bernstein/coefficient-algebra/", ".rate-panels .rate-box"], ["documents/math/finite-certificates/sparsefullbox-and-fullbox/", ".window"]]) {
        const page = await open(route, {}, without("color-mix(", "no-mix("));
        const area = page.locator(shape).first();
        await centre(area);
        const { x, y, width, height } = await area.boundingBox();
        const inside = (await pixels(page, { x: Math.round(x + width * 0.3), y: Math.round(y + height * 0.3), width: 1, height: 1 }))[0];
        assert.ok(contrast(inside, [0, 0, 0]) > 10, `${route} paints rgb(${inside})`);
      }
    },
  },
];
