import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwind from "@tailwindcss/vite";
import { readdirSync, writeFileSync, readFileSync } from "node:fs";
import { createHash } from "node:crypto";

export default defineConfig({
  plugins: [
    react(),
    tailwind(),
    {
      name: "offline-cache",
      apply: "build",
      closeBundle() {
        const paths = readdirSync("dist", {
          recursive: true,
          withFileTypes: true,
        })
          .filter((f) => f.isFile() && f.name !== "sw.js")
          .map((f) =>
            (f.parentPath + "/" + f.name).replaceAll("\\", "/").slice(4),
          );
        const worker = readFileSync("scripts/offline-worker.js", "utf8");
        const hash = createHash("sha256").update(worker);
        const integrity = {};
        for (const path of paths.sort()) {
          const bytes = readFileSync("dist" + path);
          hash.update(path).update(bytes);
          integrity[path] =
            "sha256-" + createHash("sha256").update(bytes).digest("base64");
        }
        const cacheName = "kkc-" + hash.digest("hex").slice(0, 16);
        writeFileSync(
          "dist/sw.js",
          "const cacheName=" +
            JSON.stringify(cacheName) +
            ", integrity=" +
            JSON.stringify(integrity) +
            ";\n" +
            worker,
        );
      },
    },
  ],
});
