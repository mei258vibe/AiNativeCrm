import assert from "node:assert/strict";
import { spawn, spawnSync } from "node:child_process";
import { once } from "node:events";
import { test } from "node:test";
import { fileURLToPath } from "node:url";

const script = fileURLToPath(new URL("../scripts/serve-agent-demo.mjs", import.meta.url));

test("a dynamic port serves the workbench and its local engine", { timeout: 10000 }, async (t) => {
  const child = spawn(process.execPath, [script, "0"], { stdio: ["ignore", "pipe", "inherit"] });
  t.after(() => child.kill());
  const [line] = await once(child.stdout, "data", { signal: t.signal });
  const url = new URL(line.toString().trim().replace("Agent demo: ", ""));
  assert.equal(url.hostname, "127.0.0.1");
  assert.ok(Number(url.port) > 0);
  assert.equal(url.hash, "#/app/ai/workbench");

  const home = await fetch(url);
  assert.equal(home.status, 200);
  assert.match(await home.text(), /src="demo-engine\.js"/);
  const engine = await fetch(new URL("demo-engine.js", url));
  assert.match(engine.headers.get("content-type"), /^text\/javascript/);
  assert.match(await engine.text(), /CRM_DEMO_ENGINE/);
  assert.equal((await fetch(new URL("missing.js", url))).status, 404);
});

test("invalid port values fail with a usage hint", () => {
  for (const value of ["-1", "65536", "3008abc"]) {
    const result = spawnSync(process.execPath, [script, value], {
      encoding: "utf8",
      timeout: 5000,
    });
    assert.equal(result.status, 1);
    assert.match(result.stderr, /Usage:/);
  }
});
