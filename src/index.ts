import { isTauri } from "@tauri-apps/api/core";
import { getCurrentWebview } from "@tauri-apps/api/webview";

export type Drop =
  { source: "tauri"; paths: string[] } | { source: "browser"; files: File[] };
export interface Options {
  /** Filename suffixes such as .png or .tar.gz. Empty accepts everything. */
  accept?: readonly string[];
  disabled?: boolean;
  onDrop: (drop: Drop) => void;
  onReject?: (drop: Drop) => void;
  onOverChange?: (over: boolean) => void;
  onError?: (error: unknown) => void;
}
export interface Zone {
  /** Resolves once the shared listener has been installed. */
  ready: Promise<void>;
  update(options: Options): void;
  destroy(): void;
}
type Entry = { options: Options };
const hubs = new WeakMap<Document, Hub>();

function deliver(o: Options, d: Drop) {
  const suffixes = o.accept?.map((s) => s.toLowerCase());
  const accepts = (s: string) =>
    !suffixes?.length || suffixes.some((ext) => s.toLowerCase().endsWith(ext));
  if (d.source === "tauri") {
    const paths = d.paths.filter(accepts);
    const rejected = d.paths.filter((p) => !accepts(p));
    if (paths.length) o.onDrop({ source: "tauri", paths });
    if (rejected.length) o.onReject?.({ source: "tauri", paths: rejected });
  } else {
    const files = d.files.filter((f) => accepts(f.name));
    const rejected = d.files.filter((f) => !accepts(f.name));
    if (files.length) o.onDrop({ source: "browser", files });
    if (rejected.length) o.onReject?.({ source: "browser", files: rejected });
  }
}

class Hub {
  zones = new Map<Element, Entry>();
  active?: Entry;
  ready: Promise<void>;
  stop = () => {};
  closed = false;
  constructor(readonly doc: Document) {
    this.ready = this.start();
  }
  hover(next?: Entry) {
    if (next === this.active) return;
    const prev = this.active;
    this.active = next;
    prev?.options.onOverChange?.(false);
    next?.options.onOverChange?.(true);
  }
  hit(x: number, y: number) {
    for (let el = this.doc.elementFromPoint(x, y); el; el = el.parentElement) {
      const entry = this.zones.get(el);
      if (entry && !entry.options.disabled) return entry;
    }
  }
  async start() {
    const win = this.doc.defaultView!;
    const clear = () => this.hover();
    const controller = new win.AbortController();
    const opts = { capture: true, signal: controller.signal };
    this.stop = () => controller.abort();
    win.addEventListener("blur", clear, opts);
    if (isTauri()) {
      const unlisten = await getCurrentWebview().onDragDropEvent(
        ({ payload: p }) => {
          if (this.closed) return;
          if (p.type === "leave") return clear();
          const ratio = win.devicePixelRatio || 1;
          const entry = this.hit(p.position.x / ratio, p.position.y / ratio);
          if (p.type !== "drop") return this.hover(entry);
          clear();
          if (entry)
            deliver(entry.options, { source: "tauri", paths: p.paths });
        },
      );
      if (this.closed) unlisten();
      else
        this.stop = () => {
          controller.abort();
          unlisten();
        };
      return;
    }
    const drag = (e: DragEvent) => {
      const data = e.dataTransfer;
      if (!data?.types.includes("Files")) return;
      const entry = this.hit(e.clientX, e.clientY);
      if (entry) e.preventDefault();
      if (e.type !== "drop") return this.hover(entry);
      clear();
      if (entry)
        deliver(entry.options, {
          source: "browser",
          files: Array.from(data.files),
        });
    };
    for (const name of ["dragenter", "dragover", "drop"] as const)
      this.doc.addEventListener(name, drag, opts);
    this.doc.addEventListener(
      "dragleave",
      (e) => {
        if (!e.relatedTarget) clear();
      },
      opts,
    );
    this.doc.addEventListener("dragend", clear, opts);
  }
}

/** Register an element once. Call destroy on unmount. */
export function dropZone(element: Element, options: Options): Zone {
  const doc = element.ownerDocument;
  const hub = hubs.get(doc) ?? new Hub(doc);
  hubs.set(doc, hub);
  if (hub.zones.has(element))
    throw new Error("DropPort: element already registered");
  const entry = { options };
  hub.zones.set(element, entry);
  let alive = true;
  hub.ready.catch((error) => {
    if (alive) (entry.options.onError ?? console.error)(error);
  });
  return {
    ready: hub.ready,
    update(next) {
      if (!alive) return;
      entry.options = next;
      if (next.disabled && hub.active === entry) hub.hover();
    },
    destroy() {
      if (!alive) return;
      alive = false;
      hub.zones.delete(element);
      if (!hub.zones.size) {
        hubs.delete(doc);
        hub.closed = true;
        hub.stop();
      }
      if (hub.active === entry) hub.hover();
    },
  };
}
