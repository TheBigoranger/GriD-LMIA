// Page helpers that the files in browser-checks share.

/** Scroll past every figure until its script runs. React attaches in tasks after that, so wait for an idle page. */
export async function hydrate(page) {
  await page.waitForFunction(() => {
    const island = document.querySelector("astro-island[ssr]");
    island?.querySelector("figure, div").scrollIntoView({ block: "center", behavior: "instant" });
    return !island;
  });
  await page.evaluate(() => new Promise((done) => requestIdleCallback(done)));
}

/** Red, green, and blue of every pixel of a screenshot, row by row. */
export const decode = (page, image) => page.evaluate(async (data) => {
  const bitmap = await createImageBitmap(await (await fetch(`data:image/png;base64,${data}`)).blob());
  const canvas = new OffscreenCanvas(bitmap.width, bitmap.height).getContext("2d");
  canvas.drawImage(bitmap, 0, 0);
  const bytes = canvas.getImageData(0, 0, bitmap.width, bitmap.height).data;
  return Array.from({ length: bytes.length / 4 }, (_, index) => [...bytes.slice(4 * index, 4 * index + 3)]);
}, image.toString("base64"));

/** Loads pages, styles, and scripts through `edit`, to act as a browser that lacks a feature. */
export const rewrite = (edit) => (page) => page.route(/\/$|\.(css|js)(\?|$)/, async (route) => {
  const response = await route.fetch();
  await route.fulfill({ response, body: edit(await response.text()) });
});
