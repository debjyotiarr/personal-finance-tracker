import { test } from "node:test";
import assert from "node:assert/strict";
import { readdir, readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.join(path.dirname(path.dirname(fileURLToPath(import.meta.url))), "app");

async function walk(dir, base = "") {
  const entries = await readdir(dir, { withFileTypes: true });
  const files = [];
  for (const e of entries) {
    if (e.name.startsWith(".")) continue;
    const rel = base ? `${base}/${e.name}` : e.name;
    if (e.isDirectory()) files.push(...(await walk(path.join(dir, e.name), rel)));
    else files.push(rel);
  }
  return files;
}

test("service worker FILES list matches every asset in app/", async () => {
  const swSource = await readFile(path.join(root, "sw.js"), "utf8");
  const match = swSource.match(/const FILES = \[([\s\S]*?)\];/);
  assert.ok(match, "FILES array found in app/sw.js");
  const listed = [...match[1].matchAll(/"([^"]+)"/g)].map((m) => m[1]);
  assert.ok(listed.includes("./"), "root './' is precached");

  const swFiles = new Set(listed.filter((f) => f !== "./"));
  const diskFiles = new Set((await walk(root)).filter((f) => f !== "sw.js"));

  const missingFromSw = [...diskFiles].filter((f) => !swFiles.has(f)).sort();
  const missingOnDisk = [...swFiles].filter((f) => !diskFiles.has(f)).sort();

  assert.deepEqual(missingFromSw, [], `Files in app/ missing from app/sw.js FILES: ${missingFromSw.join(", ")}`);
  assert.deepEqual(missingOnDisk, [], `Entries in app/sw.js FILES missing on disk: ${missingOnDisk.join(", ")}`);
});
