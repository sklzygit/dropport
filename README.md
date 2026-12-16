# DropPort

Route file drops to individual elements in Tauri 2 and the browser.
One listener per document picks the deepest enabled zone under the cursor.
Use it for nested import panels, attachment boxes or multiple editor panes.

**[Download v0.1.0](https://github.com/sklzygit/dropport/releases/tag/v0.1.0)** · TypeScript · ESM · Optional React 18+ · MIT

[Download the offline demo](https://github.com/sklzygit/dropport/releases/download/v0.1.0/DropPort.html) and open DropPort.html in your browser. No setup or network connection is required after download.

## Install

```sh
npm install https://github.com/sklzygit/dropport/releases/download/v0.1.0/tauri-dropport-0.1.0.tgz
```

In Tauri, leave native drag and drop enabled and allow event listening and
unlistening for the webview. The demo uses the core event permissions in
[desktop/tauri.conf.json](desktop/tauri.conf.json). No filesystem plugin is
needed to receive paths. Browser builds receive standard File objects.

## React

```tsx
import { useDropZone } from "tauri-dropport/react";

export function Cover() {
  const { ref, isOver, ready } = useDropZone<HTMLDivElement>({
    accept: [".png", ".jpg", ".webp"],
    onDrop(drop) {
      if (drop.source === "tauri") console.log(drop.paths);
      else console.log(drop.files);
    },
    onReject: (rejected) => console.warn("Skipped", rejected),
    onError: (error) => console.error("Cannot listen", error),
  });
  return (
    <div ref={ref} aria-busy={!ready}>
      {isOver ? "Release to import" : "Drop cover art"}
    </div>
  );
}
```

Render one hook per area. Changing options updates the registration.
The hook releases it when the element unmounts. Keep a file picker available
for keyboard and touch users.

## Plain TypeScript

```ts
import { dropZone } from "tauri-dropport";

const target = document.querySelector("#attachments")!;
const options = {
  onDrop: console.log,
  onOverChange: (over: boolean) => target.classList.toggle("over", over),
};
const zone = dropZone(target, options);
await zone.ready;

// Replace options if the UI changes.
zone.update({ ...options, accept: [".pdf", ".tar.gz"] });
// Call zone.destroy() when removing the element.
```

## Routing rules

- The topmost element at the drop point wins. The router walks its parents
  until it finds an enabled zone. Set **disabled** to skip a child and let
  its ancestor handle the drop. Overlays intercept hit testing unless styled
  with **pointer-events: none**.
- Native physical coordinates are divided by the current device pixel ratio.
  Browser events use client coordinates. Hover signals the target, even if
  some files will be rejected.
- **accept** compares filename suffixes case-insensitively. Include the dot.
  Omitting it or passing an empty list accepts everything. Mixed drops call
  **onDrop** for matches and **onReject** for the rest, once per nonempty
  group. Rejected items never bubble to another DropPort zone.
- Each element can register once. **ready** rejects on listener setup failure.
  The last **destroy()** detaches shared listeners. Browser text drags and
  drops outside registered zones retain their default behavior.

## Limits

This library routes events. It does not open files, validate contents, grant
permissions, enumerate directories or make native Tauri paths available to
browser JavaScript outside Tauri. Treat filenames and paths as untrusted.
Validate them in your backend before use. A directory name can match a suffix.
Keep zones in the main document. Shadow roots and cross-frame routing are
outside the current scope. This does not enable simultaneous HTML5 internal
dragging and Tauri native file handling on Windows.

## Try it locally

Use Node 22.12+ and npm. Desktop commands also need Rust and
[Tauri prerequisites](https://v2.tauri.app/start/prerequisites/).

```sh
npm ci
npm run demo
```

Drop a PNG and a TXT together onto Images. Only the PNG should be accepted.
Disable Images and repeat. Inbox should receive both. The sample buttons
simulate inputs without opening files.

| Command | Purpose |
| --- | --- |
| npm run demo:offline | Build demo/dist/DropPort.html |
| npm run desktop | Launch the Tauri app for real OS drops |
| npm test | Compile the library and run Playwright in Edge on Windows or Chromium elsewhere |
| npm run smoke | Run a hidden Tauri webview and inject native events from Rust |
| npm pack | Build the installable package |

Run `npx playwright install chromium` first on Linux or macOS.
The smoke test exercises real Tauri IPC with simulated events. It does not
automate dragging from an OS file manager.
