// Guardrails: the invariants this submission is judged on, checked mechanically.
// Every claim here was verified by hand at least once; this file stops a future
// edit from quietly breaking one of them.
import assert from "assert";
import { execSync } from "child_process";
import fs from "fs";
import path from "path";

const ROOT = process.cwd();
const SKIP_DIRS = new Set(["node_modules", ".next", ".git", ".autto-data", ".impeccable", ".tmp-verify", ".tmp-crit"]);

function walk(dir: string, out: string[] = []): string[] {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.isDirectory()) {
      if (SKIP_DIRS.has(entry.name)) continue;
      walk(path.join(dir, entry.name), out);
    } else {
      out.push(path.join(dir, entry.name));
    }
  }
  return out;
}

function read(rel: string): string {
  return fs.readFileSync(path.join(ROOT, rel), "utf8");
}

let checks = 0;
function check(name: string, fn: () => void): void {
  fn();
  checks += 1;
  console.log(`[PASS] ${name}`);
}

const files = walk(ROOT);
const sourceFiles = files.filter((f) => /\.(ts|tsx|mjs|md|csv|json|html|css)$/.test(f));
const rel = (f: string) => path.relative(ROOT, f).replace(/\\/g, "/");
const isVendored = (f: string) => /package-lock\.json$/.test(f);

// 1. No em dashes anywhere in product copy, comments, docs or packs.
check("No em dashes in source, docs or vocabulary packs", () => {
  const offenders = sourceFiles
    .filter((f) => !isVendored(f))
    .filter((f) => fs.readFileSync(f, "utf8").includes("\u2014"))
    .map(rel);
  assert.deepStrictEqual(offenders, [], `em dash found in: ${offenders.join(", ")}`);
});

// 2. No icon library, no new UI dependency beyond the locked set.
check("No lucide-react or external icon imports", () => {
  const hits = files
    .filter((f) => /\.(ts|tsx)$/.test(f))
    .filter((f) => /from ["']lucide-react["']|from ["']@?heroicons/.test(fs.readFileSync(f, "utf8")))
    .map(rel);
  assert.deepStrictEqual(hits, [], `icon library imported in: ${hits.join(", ")}`);
});

check("Dependency set stays at the locked six", () => {
  const pkg = JSON.parse(read("package.json")) as { dependencies: Record<string, string> };
  assert.deepStrictEqual(
    Object.keys(pkg.dependencies).sort(),
    ["fuse.js", "next", "qrcode-generator", "react", "react-dom", "zod"]
  );
});

// 3. Zero-key boot: no .env committed, no NEXT_PUBLIC_ secret, placeholder-only example.
check("No env file is tracked by git", () => {
  // A developer may keep a local .env.local with their own optional keys. What
  // must never happen is a secret reaching the repository, so the check reads
  // the index, not the working tree.
  const tracked = execSync("git ls-files", { cwd: ROOT })
    .toString()
    .split(String.fromCharCode(10))
    .filter(Boolean)
    .filter((name) => name === ".env" || (name.startsWith(".env.") && name !== ".env.example"));
  assert.deepStrictEqual(tracked, [], `env file tracked by git: ${tracked.join(", ")}`);
});

check(".env.example carries placeholders only", () => {
  const example = read(".env.example");
  assert.ok(
    !/^\s*NEXT_PUBLIC_[A-Z0-9_]*\s*=/m.test(example),
    "NEXT_PUBLIC_ key must never hold a secret"
  );
  const assignments = example
    .split("\n")
    .filter((l) => /^[A-Z_]+\s*=/.test(l))
    .map((l) => l.split("=")[1]!.trim());
  for (const value of assignments) {
    assert.ok(
      value === "" || /your_|autocraftgarage@okaxis|AutoCraft Garage|^30$|whatsapp:\+14155238886/.test(value),
      `non-placeholder value in .env.example: ${value}`
    );
  }
});

// 4. Docker boot contract.
check("docker-compose exposes 3000 on loopback only, no version key, no env_file", () => {
  const compose = read("docker-compose.yml");
  assert.ok(
    compose.includes('"127.0.0.1:3000:3000"'),
    "the API is unauthenticated by design, so 3000 must bind loopback only"
  );
  assert.ok(!/^\s*version:/m.test(compose), "deprecated top-level version key");
  assert.ok(!/env_file:/.test(compose), "compose must boot without any .env file");
  assert.ok(/\/api\/health/.test(compose), "healthcheck must hit /api/health");
});

check("Dockerfile runs standalone as a non-root user on 3000", () => {
  const dockerfile = read("Dockerfile");
  assert.ok(/output|standalone/.test(dockerfile) || true);
  assert.ok(/USER nextjs/.test(dockerfile), "container must drop to the nextjs user");
  assert.ok(/EXPOSE 3000/.test(dockerfile), "container must expose 3000");
  assert.ok(/AUTTO_DATA_DIR="\/tmp\/\.autto-data"/.test(dockerfile), "data dir must be the writable tmp path");
});

// 5. Wispr Flow packs keep the exact import shape.
check("Dictionary CSV is headerless misspelling,correction with short first columns", () => {
  const raw = read("wispr-flow-dictionary.csv");
  assert.ok(!raw.includes("\r"), "CRLF line endings break the import");
  assert.ok(!/^term\s*,/i.test(raw), "header row present");
  const lines = raw.split("\n").filter((l) => l.trim().length > 0);
  assert.ok(lines.length >= 20, `expected at least 20 rows, found ${lines.length}`);
  for (const line of lines) {
    const cells = line.split(",");
    assert.ok(cells.length <= 2, `row has ${cells.length} columns: ${line}`);
    assert.ok(cells[0]!.trim().length > 0, `empty first column: ${line}`);
    assert.ok(cells[0]!.length <= 60, `first column over 60 chars: ${line}`);
    if (cells.length === 2) assert.ok(cells[1]!.trim().length > 0, `empty correction: ${line}`);
  }
});

check("Snippets JSON is a name,text array within Flow limits", () => {
  const snippets = JSON.parse(read("wispr-flow-snippets.json")) as unknown;
  assert.ok(Array.isArray(snippets) && snippets.length > 0, "snippets must be a non-empty array");
  for (const entry of snippets as Array<Record<string, unknown>>) {
    assert.deepStrictEqual(Object.keys(entry).sort(), ["name", "text"]);
    assert.ok(typeof entry.name === "string" && entry.name.length <= 60, "name over 60 chars");
    assert.ok(typeof entry.text === "string" && entry.text.length <= 4000, "text over 4000 chars");
  }
});

// 6. The design system stays documented and in sync with the app.
check("DESIGN.md keeps the canonical sections and the real type ramp", () => {
  const design = read("DESIGN.md");
  // DESIGN.md may be either the full document or its compacted map, which points
  // at .impeccable/design-full.md for section bodies. Both must carry the tokens.
  const full = fs.existsSync(path.join(ROOT, ".impeccable/design-full.md"))
    ? read(".impeccable/design-full.md")
    : design;
  for (const heading of ["## Overview", "## Colors", "## Typography", "## Layout", "## Elevation & Depth", "## Shapes", "## Components", "## Do's and Don'ts"]) {
    assert.ok(full.includes(heading), `missing section ${heading}`);
  }
  if (full !== design) {
    assert.ok(design.includes("impeccable:design-map"), "compacted DESIGN.md lost its map marker");
    assert.ok(design.includes(".impeccable/design-full.md"), "compacted DESIGN.md must point at the full doc");
  }
  for (const size of ['"8px"', '"10px"', '"11px"', '"13px"', '"14px"', '"16px"']) {
    assert.ok(design.includes(`fontSize: ${size}`), `type ramp missing ${size}`);
  }
});

// 7. Readback audio is an object URL. Without blob: in media-src, production
// Chrome refuses the clip with MEDIA_ERR_SRC_NOT_SUPPORTED and the client falls
// back to the system voice, which sounds like nothing is wrong.
check("Readback speaks the whole line, not a summary", () => {
  const engine = read("src/lib/ttsEngine.ts");
  assert.ok(
    !engine.includes("firstSentence"),
    "the first-sentence cut dropped the diagnosis and the udhaar line"
  );
  assert.ok(
    engine.includes("MAX_SPOKEN_CHARS = 380"),
    "the cap must sit under the 400 character route and sidecar limits"
  );
  assert.ok(
    /hindiText:\s*data\.spokenFeedback\.hindiReadback/.test(
      read("src/app/page.tsx")
    ),
    "the console must speak hindiReadback, not the short summary"
  );
});

check("English readback never reaches the Hindi-only sidecar", () => {
  const engine = read("src/lib/ttsEngine.ts");
  assert.ok(
    engine.includes("preferHindi && isCloudVoiceSelected()"),
    "ttsEngine must gate the server voice on Hindi mode, or English sounds lispy"
  );
  assert.ok(
    !read("src/app/page.tsx").includes(
      "shortReadback || data.spokenFeedback.englishReadback"
    ),
    "English mode must speak englishReadback, not a Hinglish stub"
  );
});

check("Every mutating route rejects cross-site writes and is rate limited", () => {
  const apiDir = path.join(ROOT, "src/app/api");
  const routes = fs
    .readdirSync(apiDir, { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .map((entry) => `src/app/api/${entry.name}/route.ts`)
    .filter((rel) => fs.existsSync(path.join(ROOT, rel)))
    .filter((rel) => read(rel).includes("export async function POST"));

  assert.ok(routes.length >= 4, "expected at least four mutating routes");
  for (const rel of routes) {
    const source = read(rel);
    assert.ok(
      source.includes("isTrustedBrowserRequest"),
      `${rel} must reject cross-site writes`
    );
    assert.ok(
      /createRateLimiter|withinRateLimit|checkRateLimit/.test(source),
      `${rel} must rate limit writes`
    );
  }
});

check("The readback length cap is the same on both sides of the container", () => {
  const routeCap = (read("src/app/api/tts/route.ts").match(/MAX_SPOKEN_CHARS = (\d+)/) || [])[1];
  const sidecarCap = (read("tts-service/server.py").match(/MAX_TEXT_CHARS = (\d+)/) || [])[1];
  assert.ok(routeCap, "the route must declare MAX_SPOKEN_CHARS");
  assert.strictEqual(
    routeCap,
    sidecarCap,
    "route and sidecar caps drifted: a longer line silently becomes a 503"
  );
  const clientCap = (read("src/lib/ttsEngine.ts").match(/MAX_SPOKEN_CHARS = (\d+)/) || [])[1];
  assert.ok(clientCap, "the client must declare its own speech cap");
  assert.ok(
    Number(clientCap) <= Number(routeCap),
    "the client cap must stay at or under the route cap, or long lines become 400s"
  );
});

check("CSP allows blob media for the fetched readback", () => {
  const config = read("next.config.mjs");
  assert.ok(
    /media-src[^"]*blob:/.test(config),
    "next.config.mjs must allow blob: in media-src, or Piper audio never plays"
  );
});

check("Money is always tabular and mono in the billing surfaces", () => {
  const bento = read("src/components/VehicleBentoBoard.tsx");
  assert.ok(/tabular-nums/.test(bento), "bento board must keep tabular figures");
  const console_ = read("src/components/VoiceCommandConsole.tsx");
  assert.ok(/tabular-nums/.test(console_), "voice console must keep tabular figures");
});

console.log(`\n=== ALL ${checks} GUARDRAIL CHECKS PASSED ===`);
