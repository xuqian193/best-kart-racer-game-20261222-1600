// Real rendered screenshots of SUDSLINE via headless Chrome over CDP.
// Each shot is a seeded state of the game itself (game/src/shots.js),
// stepped through the real simulation; JPEG quality steps down under the
// 256 KiB gate. Viewport 1280x800 fills the judge's 768x480 cover cell.
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { spawn, execSync } from "node:child_process";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const { chromium } = require("/home/hatch/workspace/makefun/tools/pwtest/node_modules/playwright-core");
const PORT = 9393;
const here = new URL(".", import.meta.url).pathname;

async function launchChrome() {
  const sha = execSync("sha256sum /var/lib/hatch-browser/rootfs-base/usr/share/hatch/chromium/webgl-allowed-domains.txt")
    .toString().split(" ")[0];
  const proc = spawn("/opt/meta-chromium/chrome", [
    "--headless=new", "--disable-gpu", "--no-sandbox", "--disable-dev-shm-usage",
    "--no-first-run", "--disable-extensions", "--allow-file-access-from-files",
    "--user-data-dir=/tmp/chrome-profile-sudsline-20261222",
    "--hatch-webgl-allowed-domains-file=/var/lib/hatch-browser/rootfs-base/usr/share/hatch/chromium/webgl-allowed-domains.txt",
    "--hatch-webgl-allowed-domains-sha256=" + sha,
    "--remote-debugging-port=" + PORT, "--remote-debugging-address=127.0.0.1", "about:blank",
  ], { stdio: "ignore" });
  for (let i = 0; i < 40; i++) {
    try {
      const r = await fetch("http://127.0.0.1:" + PORT + "/json/version");
      if (r.ok) return proc;
    } catch { /* still starting */ }
    await new Promise((r) => setTimeout(r, 500));
  }
  throw new Error("chrome did not start");
}

const shots = JSON.parse(readFileSync(here + "shots.json", "utf8"));
mkdirSync(here + "screenshots", { recursive: true });
const proc = await launchChrome();
try {
  const browser = await chromium.connectOverCDP("http://127.0.0.1:" + PORT);
  const ctx = browser.contexts()[0] || await browser.newContext();
  const page = ctx.pages()[0] || await ctx.newPage();
  await page.setViewportSize({ width: 1280, height: 800 });
  const errors = [];
  page.on("pageerror", (e) => errors.push(String(e)));
  page.on("console", (m) => { if (m.type() === "error") errors.push(m.text()); });
  for (const shot of shots) {
    await page.goto("file://" + here + "game/index.html" + shot.query);
    await page.waitForFunction(() => window.__shotReady === true, null, { timeout: 10000 });
    await page.waitForTimeout(650);
    let quality = 90, buf;
    do {
      buf = await page.screenshot({ type: "jpeg", quality });
      quality -= 7;
    } while (buf.length > 262144 && quality >= 45);
    writeFileSync(here + "screenshots/" + shot.name, buf);
    console.log(shot.name, buf.length, "bytes");
  }
  if (errors.length) { console.error("PAGE ERRORS", errors); process.exitCode = 1; }
  await browser.close();
} finally {
  proc.kill();
}
