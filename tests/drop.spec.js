import { test, expect } from "@playwright/test";

async function drag(page, id, event, names) {
  return page.locator(id).evaluate(
    (el, { event, names }) => {
      const data = new DataTransfer();
      if (names) for (const n of names) data.items.add(new File(["hello"], n));
      else data.setData("text/plain", "demo");
      const r = el.getBoundingClientRect();
      return el.dispatchEvent(
        new DragEvent(event, {
          bubbles: true,
          cancelable: true,
          clientX: r.left + 10,
          clientY: r.top + 10,
          dataTransfer: data,
        }),
      );
    },
    { event, names },
  );
}
async function open(page) {
  await page.goto("/");
  await expect(page.locator("header code")).toHaveAttribute(
    "data-ready",
    "true",
  );
}
test("deepest active zone handles mixed files once", async ({ page }) => {
  await open(page);
  const files = ["A.PNG", "B.pdf"];
  await drag(page, "#photos", "dragenter", files);
  await expect(page.locator("#photos")).toHaveAttribute("data-over", "true");
  await expect(page.locator("#inbox")).toHaveAttribute("data-over", "false");
  expect(await drag(page, "#photos", "drop", files)).toBe(false);
  await expect(page.locator("#photos")).toHaveAttribute("data-over", "false");
  await expect(page.locator("aside div")).toHaveText([
    "Images / rejected B.pdf",
    "Images / accepted A.PNG",
  ]);
});
test("disabled nested zone yields to parent and leaves text alone", async ({
  page,
}) => {
  await open(page);
  await page.getByRole("checkbox").uncheck();
  await drag(page, "#photos", "drop", ["file.bin"]);
  expect(await drag(page, "#docs", "drop", null)).toBe(true);
  await expect(page.locator("aside div")).toHaveText([
    "Inbox / accepted file.bin",
  ]);
});
test("switch targets, clear on leave, respect covering elements", async ({
  page,
}) => {
  await open(page);
  for (const id of ["#photos", "#docs"])
    await drag(page, id, "dragover", ["test.txt"]);
  await expect(page.locator("#photos")).toHaveAttribute("data-over", "false");
  await expect(page.locator("#docs")).toHaveAttribute("data-over", "true");
  await drag(page, "#docs", "dragleave", ["test.txt"]);
  await expect(page.locator("#docs")).toHaveAttribute("data-over", "false");
  await page.evaluate(() =>
    document.body.insertAdjacentHTML(
      "beforeend",
      '<div style="position:fixed;inset:0;z-index:10"></div>',
    ),
  );
  expect(await drag(page, "#docs", "drop", ["a.txt"])).toBe(true);
  await expect(page.locator("aside div")).toHaveCount(0);
});
test("core updates and releases listeners without React", async ({ page }) => {
  await open(page);
  await page.evaluate(
    async (sourcePath) => {
      const { dropZone } = await import("/@fs/" + sourcePath);
      window.z = dropZone(document.querySelector("header"), {
        onDrop: () => (window.bad = true),
      });
      window.z.update({ onDrop: (d) => (window.f = d.files[0]) });
    },
    process.cwd().replaceAll("\\", "/") + "/dist/index.js",
  );
  await drag(page, "header", "drop", ["demo"]);
  expect(await page.evaluate(() => window.f.text())).toBe("hello");
  await page.evaluate(() => {
    window.z.destroy();
    window.z.destroy();
  });
  expect(await drag(page, "header", "drop", ["demo"])).toBe(true);
});
test.describe("native", () => {
  test.use({ deviceScaleFactor: 2 });
  test("physical positions route to CSS pixels and StrictMode cleans up", async ({
    page,
  }) => {
    await page.addInitScript(() => {
      window.isTauri = true;
      const callbacks = new Map();
      let id = 0;
      window.listeners = new Map();
      window.__TAURI_EVENT_PLUGIN_INTERNALS__ = {
        unregisterListener: () => {},
      };
      window.__TAURI_INTERNALS__ = {
        metadata: {
          currentWindow: { label: "main" },
          currentWebview: { label: "main" },
        },
        transformCallback(cb) {
          callbacks.set(++id, cb);
          return id;
        },
        unregisterCallback(i) {
          callbacks.delete(i);
        },
        async invoke(cmd, args) {
          if (cmd === "plugin:event|listen") {
            window.listeners.set(args.handler, [
              args.event,
              callbacks.get(args.handler),
            ]);
            return args.handler;
          }
          if (cmd === "plugin:event|unlisten")
            window.listeners.delete(args.eventId);
        },
      };
    });
    await open(page);
    await expect.poll(() => page.evaluate(() => window.listeners.size)).toBe(4);
    await page.evaluate(() => {
      const r = document.querySelector("#docs").getBoundingClientRect();
      for (const [event, cb] of window.listeners.values())
        if (event === "tauri://drag-drop")
          cb({
            payload: {
              paths: ["C:/My notes.TXT"],
              position: { x: 2 * (r.left + 10), y: 2 * (r.top + 10) },
            },
          });
    });
    await expect(page.locator("aside div")).toHaveText([
      "Documents / accepted C:/My notes.TXT",
    ]);
  });
});
