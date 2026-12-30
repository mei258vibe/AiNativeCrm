import { build } from "esbuild";
import { mkdir, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
const bundle = await build({
  entryPoints: ["main.jsx"],
  bundle: true,
  write: false,
  outdir: "dist",
  minify: true,
  jsx: "automatic",
  nodePaths: [resolve("node_modules")],
  define: { "process.env.NODE_ENV": '"production"' },
  legalComments: "inline",
});
const asset = (ext) => bundle.outputFiles.find((f) => f.path.endsWith(ext)).text;
await mkdir("dist", { recursive: true });
await writeFile(
  "dist/index.html",
  `<!doctype html><html lang="zh-CN"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>跨境业务台 · Pi Native CRM</title><style>body{margin:0;background:#f4f7fa}main{max-width:1300px;margin:auto}` +
    asset(".css") +
    `</style><main id="root"></main><script>` +
    asset(".js").replace(/<\/script/gi, "<\\/script") +
    `</script></html>`,
);
