import React, { useState, useEffect, useRef } from "react";
import { createRoot } from "react-dom/client";
import { isTauri, invoke } from "@tauri-apps/api/core";
import { useDropZone } from "../src/react.ts";
import "./style.css";
const native = isTauri();
function App() {
  const [log, setLog] = useState([]);
  const [enabled, toggle] = useState(true);
  const sent = useRef(false);
  function record(zone, accepted, d) {
    const names = d.source === "tauri" ? d.paths : d.files.map((f) => f.name);
    setLog((prev) => [{ zone, accepted, names }, ...prev].slice(0, 8));
  }
  const handlers = (zone) => ({
    onDrop: (d) => record(zone, true, d),
    onReject: (d) => record(zone, false, d),
  });
  const inbox = useDropZone(handlers("Inbox"));
  const photos = useDropZone({
    ...handlers("Images"),
    accept: [".png", ".jpg", ".jpeg", ".webp"],
    disabled: !enabled,
  });
  const docs = useDropZone({
    ...handlers("Documents"),
    accept: [".pdf", ".md", ".txt"],
  });
  const ready = inbox.ready && photos.ready && docs.ready;
  useEffect(() => {
    if (!native || !location.search.includes("smoke") || !ready) return;
    if (!sent.current) {
      sent.current = true;
      const r = document.querySelector("#photos").getBoundingClientRect();
      invoke("probe", {
        x: (r.left + r.width / 2) * devicePixelRatio,
        y: (r.top + r.height / 2) * devicePixelRatio,
      });
    }
    if (
      log.length === 2 &&
      log.every((e) => e.zone === "Images") &&
      log.some((e) => e.accepted && e.names.join() === "/demo/example.png") &&
      log.some((e) => !e.accepted && e.names.join() === "/demo/skip.txt")
    )
      invoke("passed");
  }, [ready, log]);
  return (
    <main>
      <header>
        <b>
          <span className="mark">&#8600;</span> DropPort
        </b>
        <code data-ready={ready}>
          {ready ? "●" : "○"} {native ? "TAURI" : "BROWSER"} / 0.1.0
        </code>
      </header>
      <h1>One drop, one destination.</h1>
      <p>
        Drag files into a zone or try a sample. Nothing is uploaded or opened.
      </p>
      <div className="grid">
        <section id="inbox" ref={inbox.ref} data-over={inbox.isOver}>
          <small>01 / ANY FILE</small>
          <h2>Inbox</h2>
          <button
            onClick={() =>
              record("Inbox", true, {
                source: "browser",
                files: [new File([], "brief.zip")],
              })
            }
          >
            Try brief.zip
          </button>
          <section
            id="photos"
            ref={photos.ref}
            data-over={photos.isOver}
            aria-disabled={!enabled}
          >
            <small>02 / PNG, JPG, WEBP</small>
            <h2>{enabled ? "Images" : "Routes to inbox"}</h2>
            <button
              disabled={!enabled}
              onClick={() => sample("photos", "dawn.png")}
            >
              Try dawn.png
            </button>
          </section>
        </section>
        <section id="docs" ref={docs.ref} data-over={docs.isOver}>
          <small>03 / PDF, MD, TXT</small>
          <h2>Documents</h2>
          <button onClick={() => sample("docs", "notes.md")}>
            Try notes.md
          </button>
          <div className="paper" aria-hidden="true">
            <div></div>
          </div>
        </section>
      </div>
      <footer>
        <label>
          <input
            type="checkbox"
            checked={enabled}
            onChange={() => toggle(!enabled)}
          />{" "}
          Enable nested image zone
        </label>
        <button onClick={() => setLog([])}>Clear log</button>
      </footer>
      <aside aria-live="polite">
        {!log.length ? (
          <code>Waiting for a drop...</code>
        ) : (
          log.map((e, i) => (
            <div key={i}>
              <code>
                {e.zone} / {e.accepted ? "accepted" : "rejected"}
              </code>{" "}
              {e.names.join(", ")}
            </div>
          ))
        )}
      </aside>
    </main>
  );
  function sample(id, name) {
    const el = document.getElementById(id),
      r = el.getBoundingClientRect();
    const data = new DataTransfer();
    data.items.add(new File([], name));
    if (native) {
      record(id === "photos" ? "Images" : "Documents", true, {
        source: "browser",
        files: data.files,
      });
      return;
    }
    el.dispatchEvent(
      new DragEvent("drop", {
        bubbles: true,
        cancelable: true,
        clientX: r.left + 30,
        clientY: r.top + 30,
        dataTransfer: data,
      }),
    );
  }
}
createRoot(document.getElementById("root")).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
);
