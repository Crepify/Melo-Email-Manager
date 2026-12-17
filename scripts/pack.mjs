import { mkdirSync, copyFileSync, rmSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const dist = join(root, "src-tauri", "dist");
rmSync(dist, { recursive: true, force: true });
mkdirSync(dist, { recursive: true });
for (const f of ["index.html", "boot.js", "squircle.js", "data.js", "backend.js", "app.js", "agent.js", "styles.css", "styles-round.css"]) {
  copyFileSync(join(root, f), join(dist, f));
}
console.log("packed runtime ->", dist);
