import assert from "node:assert/strict";
import { decode, hydrate, rewrite } from "../browser-page.mjs";

/** One page for every interactive figure that has fields before any click. */
const fieldRoutes = [
  "documents/math/coordinates-and-bernstein/coefficient-algebra/", "documents/math/finite-certificates/sparsefullbox-and-fullbox/",
  "documents/math/gridding-and-degree/", "documents/math/primer/",
  "documents/math/sos-certificates/", "documents/reference/pdmat/algebra/", "documents/reference/pdmat/constructor/",
  "documents/reference/pdmat/elevate/", "documents/reference/pdvar/rhodiff/",
];

/** Give every field another value, as a visitor would, one field after the other. */
const editFields = (page) => page.evaluate(async () => {
  const fields = [...document.querySelectorAll("astro-island :is(input, select, textarea)")];
  for (const field of fields) {
    if (!field.isConnected) continue;
    if (field.type === "radio") {
      if (field === fields.findLast((other) => other.name === field.name)) field.click();
    } else if (field.matches("select")) {
      field.selectedIndex = (field.selectedIndex + 1) % field.options.length;
      field.dispatchEvent(new Event("change", { bubbles: true }));
    } else {
      const value = field.type === "range" ? field.min : field.value.replace(/\d(?=\D*$)/, (digit) => (digit === "1" ? "2" : "1"));
      Object.getOwnPropertyDescriptor(Object.getPrototypeOf(field), "value").set.call(field, value);
      field.dispatchEvent(new Event("input", { bubbles: true }));
    }
    await new Promise(requestAnimationFrame);
  }
});

/** What the figures say, with the values that their fields show. */
const readFigures = (page) => page.evaluate(() => [...document.querySelectorAll("astro-island")].map((island) => (
  // The screen-reader copy of a readout follows half a second later.
  [[...island.querySelectorAll(".sr-only[role=status]")].reduce((text, { textContent }) => (textContent ? text.replace(textContent, "") : text), island.textContent).replace(/\s+/g, " "), ...[...island.querySelectorAll("input, select, textarea")].map((field) => (field.type === "radio" ? field.checked : field.value))].join(" | ")
)));

/** Poll until both readings agree, or return the last ones for the message. */
async function settle(read, wanted) {
  for (let turn = 0; ; turn += 1) {
    const got = await read();
    if (turn > 30 || JSON.stringify(got) === JSON.stringify(wanted)) return got;
    await new Promise((done) => setTimeout(done, 50));
  }
}

/** Google Translate and Edge replace each text node, also a new one, by <font> elements. They skip formulas and drawings. */
function translatePage() {
  const wrap = (root) => {
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    const texts = [];
    while (walker.nextNode()) texts.push(walker.currentNode);
    for (const text of texts) {
      if (!text.data.trim() || !text.parentElement || text.parentElement.closest("font, script, style, svg, textarea, .katex")) continue;
      const font = document.createElement("font");
      text.replaceWith(font);
      font.append(text.data);
    }
  };
  wrap(document.body);
  new MutationObserver((changes) => changes.forEach(({ addedNodes }) => addedNodes.forEach((node) => node.parentElement && wrap(node.nodeType === Node.TEXT_NODE ? node.parentElement : node))))
    .observe(document.body, { childList: true, subtree: true });
}

/** Use every control of every figure once and return the text of the figure after each action. */
async function operateFigures() {
  const steps = [];
  for (const island of document.querySelectorAll("astro-island")) {
    const act = async (control, action) => {
      const name = `${island.getAttribute("component-url").match(/(\w+)\.[^/]*$/)[1]} ${control.getAttribute("aria-label") ?? control.textContent.trim().slice(0, 40)}`;
      action();
      await new Promise((done) => requestIdleCallback(done));
      const copy = island.cloneNode(true);
      // The screen-reader copy follows later.
      copy.querySelectorAll(".sr-only").forEach((status) => status.remove());
      steps.push({ action: name, text: copy.textContent.replace(/\s+/g, " ") });
    };
    const enter = (field, value) => () => {
      Object.getOwnPropertyDescriptor(Object.getPrototypeOf(field), "value").set.call(field, value);
      field.dispatchEvent(new Event(field.matches("select") ? "change" : "input", { bubbles: true }));
    };
    const controls = () => [...island.querySelectorAll("button, input, select, textarea, [role=slider], i:not(.is-empty)")];
    for (let index = 0; index < controls().length; index += 1) {
      const control = controls()[index];
      if (control.matches("select")) {
        for (const { value } of [...control.options, control.selectedOptions[0]]) await act(control, enter(control, value));
      } else if (control.type === "range") {
        for (const value of [control.min, control.max, control.value]) await act(control, enter(control, value));
      } else if (control.matches("input:not([type=radio]), textarea")) {
        for (const value of ["1", "x", control.value]) await act(control, enter(control, value));
      } else if (control.matches("svg *")) {
        for (const key of ["Home", "ArrowUp"]) await act(control, () => control.dispatchEvent(new KeyboardEvent("keydown", { key, bubbles: true })));
      } else await act(control, () => control.click());
    }
  }
  return steps;
}

export default [
  {
    name: "a figure follows the fields that were edited before its script ran",
    run: async ({ open }) => {
      await Promise.all(fieldRoutes.map(async (route) => {
        let release;
        const held = new Promise((done) => { release = done; });
        const [early, late] = await Promise.all([
          open(route, {}, (page) => page.route(/_astro\/client\./, async (request) => { await held; await request.continue(); })),
          open(route),
        ]);
        await editFields(early);
        release();
        await Promise.all([hydrate(early), hydrate(late)]);
        await editFields(late);
        const wanted = await readFigures(late);
        assert.deepEqual(await settle(() => readFigures(early), wanted), wanted, route);
      }));
    },
  },
  {
    name: "after Back a figure is as the visitor left it, or as it starts",
    run: async ({ open, base }) => {
      const visits = [
        ["documents/math/gridding-and-degree/", [["Number of parameters", "1"], ["Nodes per axis, axis 1", "5"], ["Degree per axis, axis 1", "2"]]],
        ["documents/math/finite-certificates/sparseputinar/", [["Certificate", "putinar"]]],
        ["documents/math/sos-certificates/", [["Meaning of E ≥ 0", "elementwise"], ["Parameter rate in E", "yes"]]],
        ["documents/math/coordinates-and-bernstein/coefficient-algebra/", [["New degree", "4"], ["4", true]]],
      ];
      await Promise.all(visits.map(async ([route, choices]) => {
        const page = await open(route);
        await hydrate(page);
        const start = await readFigures(page);
        for (const [label, value] of choices) {
          if (value === true) await page.getByRole("radio", { name: label, exact: true }).first().click();
          else if (label === "New degree") await page.getByRole("textbox", { name: label }).first().fill(value);
          else await page.getByRole("combobox", { name: label }).selectOption(value);
        }
        const left = await readFigures(page);
        await page.goto(`${base}about/`);
        await page.goBack({ waitUntil: "load" });
        await hydrate(page);
        const back = await settle(() => readFigures(page), left);
        if (JSON.stringify(back) !== JSON.stringify(left)) assert.deepEqual(back, start, route);
      }));
    },
  },
  {
    name: "the near corner of a 3D view follows the mouse and the arrow keys",
    run: async ({ open }) => {
      for (const [route, tab, view, across, near] of [
        ["documents/math/gridding-and-degree/", "3D", /^Three-dimensional grid/, "ρ₁", "ρ₃"],
        ["documents/reference/pdmat/evaluate/", "2D", /^Rotatable three-dimensional/, "ρ₁", "ρ₂"],
      ]) {
        const page = await open(route);
        await hydrate(page);
        await page.getByRole("tab", { name: tab }).click();
        const drawing = page.getByRole("group", { name: view });
        await drawing.scrollIntoViewIfNeeded();
        // The corner at the start of one axis and the end of the other faces the viewer in the first view.
        const corner = () => drawing.evaluate((svg, names) => {
          const [first, second] = names.map((name) => {
            const line = [...svg.querySelectorAll("g")].find((group) => group.textContent === name).querySelector("line");
            return ["x", "y"].map((axis) => line[`${axis}2`].baseVal.value - line[`${axis}1`].baseVal.value);
          });
          return [0, 1].map((axis) => second[axis] - first[axis]);
        }, [across, near]);
        for (const [axis, dx, dy] of [[0, 40, 0], [1, 0, 40]]) {
          await page.getByRole("button", { name: "Reset view" }).click();
          const box = await drawing.boundingBox();
          const [x, y] = [box.x + box.width / 2, box.y + box.height / 2];
          const before = (await corner())[axis];
          await page.mouse.move(x, y);
          await page.mouse.down();
          await page.mouse.move(x + dx, y + dy, { steps: 4 });
          await page.mouse.up();
          const moved = (await corner())[axis] - before;
          assert.ok(moved > 5, `${route}: a drag by (${dx}, ${dy}) moves the corner by ${moved.toFixed(1)} px on that axis`);
        }
        for (const [key, axis, sign] of [["ArrowRight", 0, 1], ["ArrowUp", 1, -1]]) {
          await page.getByRole("button", { name: "Reset view" }).click();
          const before = (await corner())[axis];
          await drawing.press(key);
          assert.ok(sign * ((await corner())[axis] - before) > 5, `${route}: ${key} turns the view the other way than the mouse`);
        }
      }
    },
  },
  {
    name: "every label on a tinted square is readable in both themes",
    run: async ({ open }) => {
      await Promise.all(["light", "dark"].flatMap((colorScheme) => [
        "documents/math/finite-certificates/sparsefullbox-and-fullbox/", "documents/math/finite-certificates/sparseputinar/", "documents/math/sos-certificates/",
      ].map(async (route) => {
        const page = await open(route, { colorScheme });
        const worst = await page.evaluate(() => {
          const canvas = new OffscreenCanvas(1, 1).getContext("2d", { willReadFrequently: true });
          // The canvas turns every CSS color, also a color-mix result, into bytes.
          const luminance = (color) => {
            canvas.fillStyle = color;
            canvas.fillRect(0, 0, 1, 1);
            const [red, green, blue] = [...canvas.getImageData(0, 0, 1, 1).data].map((byte) => (byte / 255 <= 0.03928 ? byte / 255 / 12.92 : ((byte / 255 + 0.055) / 1.055) ** 2.4));
            return 0.2126 * red + 0.7152 * green + 0.0722 * blue;
          };
          return [...document.querySelectorAll('astro-island [style*="background"]')].map((square) => {
            const [low, high] = [getComputedStyle(square.querySelector("span") ?? square).color, getComputedStyle(square).backgroundColor].map(luminance).sort((left, right) => left - right);
            return { text: square.textContent, contrast: (high + 0.05) / (low + 0.05) };
          }).sort((left, right) => left.contrast - right.contrast)[0];
        });
        assert.ok(worst.contrast >= 4.5, `${route} ${colorScheme}: "${worst.text}" has contrast ${worst.contrast.toFixed(2)}`);
      })));
    },
  },
  {
    name: "the evaluation maps keep a color scale in a browser without color-mix",
    run: async ({ open }) => {
      // An unknown function name fails to parse in the same way as color-mix in an old engine.
      const page = await open("documents/reference/pdmat/evaluate/", {}, rewrite((text) => text.replaceAll("color-mix(", "no-mix(")));
      await hydrate(page);
      await page.getByRole("tab", { name: "2D" }).click();
      for (const view of [/^Bivariate A/, /^Rotatable three-dimensional/]) {
        const image = await page.getByRole(view.source.includes("Bivariate") ? "img" : "group", { name: view }).screenshot();
        const count = new Map();
        for (const pixel of await decode(page, image)) {
          // Text, axes, and the background are gray or black, so only the scale itself has a hue.
          if (Math.max(...pixel) - Math.min(...pixel) >= 20) count.set(pixel.join(), (count.get(pixel.join()) ?? 0) + 1);
        }
        const colors = [...count.values()].filter((area) => area > 20).length;
        assert.ok(colors > 20, `${view.source} shows ${colors} shades of the result color`);
      }
    },
  },
  {
    name: "a slider that moves through several steps is announced once, after it rests",
    run: async ({ open }) => {
      await Promise.all([
        ["documents/math/gridding-and-degree/", "3D"], ["documents/reference/pdmat/constructor/"], ["documents/math/sos-certificates/"], ["documents/math/primer/"],
      ].map(async ([route, tab]) => {
        const page = await open(route);
        await hydrate(page);
        if (tab) await page.getByRole("tab", { name: tab }).click();
        await page.evaluate(() => {
          window.announced = { count: 0, at: 0, text: "" };
          const live = (node) => {
            const region = (node.nodeType === 1 ? node : node.parentElement)?.closest("[aria-live], [role=status], output");
            return region && region.getAttribute("aria-live") !== "off" && !region.closest("[aria-hidden=true]") ? region : null;
          };
          new MutationObserver((changes) => {
            const region = changes.map(({ target }) => live(target)).find(Boolean);
            if (region) window.announced = { count: window.announced.count + 1, at: performance.now(), text: region.textContent };
          }).observe(document.body, { subtree: true, childList: true, characterData: true });
        });
        for (const slider of await page.locator("astro-island input[type=range]").all()) {
          await slider.focus();
          await page.evaluate(() => { window.announced = { count: 0, at: 0, text: "" }; });
          for (let step = 0; step < 4; step += 1) await page.keyboard.press("ArrowRight");
          // SettledStatus waits for half a second of rest.
          await page.waitForFunction(() => window.announced.count > 0 && performance.now() - window.announced.at > 600);
          const { count, text } = await page.evaluate(() => window.announced);
          assert.equal(count, 1, `${route}: ${count} announcements for 4 steps, the last one is "${text}"`);
          assert.match(text, /\d/, route);
        }
      }));
    },
  },
  ...[...fieldRoutes, "documents/math/bernstein-polynomial/", "documents/reference/pdmat/evaluate/"].map((route) => ({
    name: `the figures work the same on a translated page: ${route}`,
    run: async ({ open }) => {
      const errors = [];
      const [plain, translated] = await Promise.all([false, true].map(async (translate) => {
        const page = await open(route);
        page.on("pageerror", (error) => errors.push(error.message));
        await hydrate(page);
        if (translate) await page.evaluate(translatePage);
        return page.evaluate(operateFigures);
      }));
      plain.forEach((step, index) => assert.equal(translated[index]?.text, step.text, `after ${step.action} ${errors[0] ?? ""}`));
      assert.deepEqual(errors, []);
    },
  })),
  {
    name: "a full-width matrix size gives the same counts as a plain one",
    run: async ({ open }) => {
      const page = await open("documents/reference/pdlmi/");
      await hydrate(page);
      const counts = page.locator(".certificate-shape-readout");
      const size = page.getByRole("textbox", { name: "E is n × n, n" });
      await size.fill("3");
      const wanted = await counts.allInnerTexts();
      assert.match(wanted[0], /Largest PSD block\s+3/);
      await size.fill("３");
      assert.deepEqual(await counts.allInnerTexts(), wanted);
    },
  },
  {
    name: "the caret stays where the visitor types while a figure takes over earlier edits",
    run: async ({ open }) => {
      let release;
      const held = new Promise((done) => { release = done; });
      const page = await open("documents/reference/pdmat/algebra/", {}, (page) => page.route(/_astro\/client\./, async (request) => { await held; await request.continue(); }));
      const [first, second] = [0, 1].map((index) => page.locator("astro-island input").nth(index));
      await first.fill("0, 3, 1");
      await second.press("Home");
      await second.pressSequentially("4");
      const before = await second.inputValue();
      release();
      await page.waitForFunction(() => !document.querySelector("astro-island input").closest("astro-island[ssr]"));
      await page.evaluate(() => new Promise((done) => requestIdleCallback(done)));
      await second.pressSequentially("5");
      assert.equal(await second.inputValue(), before.replace("4", "45"));
    },
  },
];
