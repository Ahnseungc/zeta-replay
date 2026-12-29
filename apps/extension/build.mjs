// src를 묶어 크롬에 바로 불러올 수 있는 dist 폴더를 만듭니다.
import { cp, readFile, rm, writeFile } from "node:fs/promises";
import { context } from "esbuild";

process.chdir(import.meta.dirname);
await rm("dist", { recursive: true, force: true });
await cp("public", "dist", { recursive: true });

// 버전은 package.json 한 곳에서만 관리합니다.
const { version } = JSON.parse(await readFile("package.json", "utf8"));
const manifest = JSON.parse(await readFile("public/manifest.json", "utf8"));
await writeFile("dist/manifest.json", JSON.stringify({ ...manifest, version }, null, 2));

const build = await context({
  entryPoints: ["src/chat.js", "src/page.js", "src/background.js"],
  outdir: "dist",
  bundle: true,
  charset: "utf8",
  target: "chrome120",
  logLevel: "info",
});
await build.rebuild();
if (process.argv.includes("--watch")) await build.watch();
else await build.dispose();
