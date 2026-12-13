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
        const hash = createHash("sha256");
        for (const path of paths)
          hash.update(path).update(readFileSync("dist" + path));
        writeFileSync(
          "dist/sw.js",
          `const name="kkc-${hash.digest("hex").slice(0, 16)}"
 self.oninstall=e=>e.waitUntil(caches.open(name).then(c=>c.addAll(${JSON.stringify(paths)})))
 self.onactivate=e=>e.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith("kkc-")&&k!==name).map(k=>caches.delete(k)))).then(()=>clients.claim()))
 self.onfetch=e=>{
 if(e.request.method!=="GET"||new URL(e.request.url).origin!==location.origin)return
 e.respondWith(caches.open(name).then(async cache=>(await cache.match(e.request.mode==="navigate"?"/index.html":e.request,{ignoreSearch:true,ignoreVary:true}))||fetch(e.request)))
 }`,
        );
      },
    },
  ],
});
