/**
 * Proves the two ways this database can lose money:
 *   1. a crash mid-save leaves a truncated file,
 *   2. the next load quietly replaces real data with demo seed data.
 *
 * Each case runs in its own process because the module caches one snapshot for
 * its lifetime. Usage: npx tsx scripts/verify-db.ts [seed|corrupt]
 */
import assert from "node:assert";
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

const scriptPath = path.join(__dirname, "verify-db.ts");
const tsxCli = path.join(process.cwd(), "node_modules", "tsx", "dist", "cli.mjs");

async function runSeedCase(): Promise<void> {
  const dir = process.env.AUTTO_DATA_DIR as string;
  const file = path.join(dir, "workshop-db.json");
  const { loadDatabaseState, saveDatabaseState } = await import("../src/lib/db");

  const fresh = loadDatabaseState();
  assert.strictEqual(Object.keys(fresh.vehicles).length, 3);
  assert.ok(fs.existsSync(file), "a fresh load must create the database file");
  assert.ok(
    !fs.existsSync(`${file}.tmp`),
    "the atomic write must not leave a temp file behind"
  );

  const parsed = JSON.parse(fs.readFileSync(file, "utf-8"));
  assert.strictEqual(parsed.workshopId, "WS-AUTOCRAFT-01");
  assert.ok(Array.isArray(parsed.dispatches));

  const saved = saveDatabaseState({ ...fresh, workshopName: "Atomic Test" });
  assert.strictEqual(saved.workshopName, "Atomic Test");
  assert.strictEqual(
    JSON.parse(fs.readFileSync(file, "utf-8")).workshopName,
    "Atomic Test"
  );

  console.log("[PASS] 1. a save writes a valid file and leaves no temp behind");
  console.log("[PASS] 2. a fresh load seeds three vehicles exactly once");
}

async function runCorruptCase(): Promise<void> {
  const dir = process.env.AUTTO_DATA_DIR as string;
  const file = path.join(dir, "workshop-db.json");
  // What a crash or a full disk leaves: half a JSON document.
  fs.writeFileSync(file, '{"workshopId":"WS-AUTOCRAFT-01","vehicles":{', "utf-8");

  const { loadDatabaseState } = await import("../src/lib/db");
  assert.throws(
    () => loadDatabaseState(),
    /unreadable/,
    "a truncated file must raise, not reseed"
  );
  assert.ok(!fs.existsSync(file), "the unreadable file is moved aside");
  const backups = fs
    .readdirSync(dir)
    .filter((name) => name.startsWith("workshop-db.json.corrupt-"));
  assert.strictEqual(backups.length, 1, "exactly one corrupt backup is kept");
  assert.ok(
    fs
      .readFileSync(path.join(dir, backups[0]), "utf-8")
      .startsWith('{"workshopId"'),
    "the backup keeps the unreadable bytes for a human to inspect"
  );

  console.log(
    "[PASS] 3. a truncated file raises and is kept, never replaced with seed data"
  );
}

async function parent(): Promise<void> {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "autto-db-"));

  for (const mode of ["seed", "corrupt"]) {
    execFileSync(process.execPath, [tsxCli, scriptPath, mode], {
      env: { ...process.env, AUTTO_DATA_DIR: dir },
      stdio: "inherit"
    });
  }

  fs.rmSync(dir, { recursive: true, force: true });
  console.log("=== ALL 3 DATABASE INTEGRITY CHECKS PASSED ===");
}

const mode = process.argv[2];
void (async () => {
  if (mode === "seed") {
    await runSeedCase();
  } else if (mode === "corrupt") {
    await runCorruptCase();
  } else {
    await parent();
  }
})();
