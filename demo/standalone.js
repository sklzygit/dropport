import { readFileSync, writeFileSync } from "node:fs";
const read = (path) => readFileSync(path, "utf8");
const html = read("demo/dist/index.html")
  .replace(
    /<script [^>]*src="\.\/([^"]+)"[^>]*><\/script>/,
    (_, path) =>
      '<script type="module">' +
      read("demo/dist/" + path).replace(/<\/script/gi, "<\\/script") +
      "</script>",
  )
  .replace(
    /<link [^>]*href="\.\/([^"]+)"[^>]*>/,
    (_, path) => "<style>" + read("demo/dist/" + path) + "</style>",
  );
if (html.includes("./assets/")) throw Error("Expected a self-contained build");
const notices = [
  "LICENSE",
  "node_modules/react/LICENSE",
  "node_modules/react-dom/LICENSE",
  "node_modules/scheduler/LICENSE",
  "node_modules/@tauri-apps/api/LICENSE-MIT",
]
  .map(read)
  .join("\n")
  .replaceAll("--", "- -");
writeFileSync("demo/dist/DropPort.html", html + "\n<!--\n" + notices + "\n-->");
