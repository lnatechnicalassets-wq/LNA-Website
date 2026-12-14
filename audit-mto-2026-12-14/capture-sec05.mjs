import { spawn } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import os from "node:os";

const SHOTS_DIR = path.join(process.cwd(), "audit-mto-2026-12-14", "screenshots");
fs.mkdirSync(SHOTS_DIR, { recursive: true });
const CHROME_PATH = "C:/Program Files/Google/Chrome/Application/chrome.exe";
const CDP_PORT = 9247;
const TARGET_URL = "http://localhost:3000/courses/mto-readiness";
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function run() {
  const tempProfile = path.join(os.tmpdir(), `chrome-sec05-${Date.now()}`);
  const chrome = spawn(
    CHROME_PATH,
    [
      "--headless=new",
      `--remote-debugging-port=${CDP_PORT}`,
      `--user-data-dir=${tempProfile}`,
      "--no-sandbox",
      "--disable-gpu",
      "--hide-scrollbars",
      "about:blank",
    ],
    { stdio: "ignore" }
  );
  await sleep(1800);

  try {
    const listRes = await fetch(`http://127.0.0.1:${CDP_PORT}/json/list`);
    const pages = await listRes.json();
    const ws = new WebSocket(pages[0].webSocketDebuggerUrl);
    await new Promise((r) => (ws.onopen = r));

    let id = 1;
    function send(method, params = {}) {
      return new Promise((resolve, reject) => {
        const reqId = id++;
        const handler = (evt) => {
          const data = JSON.parse(evt.data);
          if (data.id === reqId) {
            ws.removeEventListener("message", handler);
            if (data.error) reject(new Error(JSON.stringify(data.error)));
            else resolve(data.result);
          }
        };
        ws.addEventListener("message", handler);
        ws.send(JSON.stringify({ id: reqId, method, params }));
      });
    }

    await send("Page.enable");
    await send("Runtime.enable");

    const evalJs = async (expression) => {
      const res = await send("Runtime.evaluate", { expression, returnByValue: true, awaitPromise: true });
      return res.result?.value;
    };

    // Desktop 1366px
    await send("Emulation.setDeviceMetricsOverride", { width: 1366, height: 960, deviceScaleFactor: 1, mobile: false });
    await send("Page.navigate", { url: TARGET_URL });
    await sleep(3000);
    await evalJs(`document.fonts.ready`);
    await evalJs(`(() => {
      const el = document.getElementById('course-how-it-works');
      if (el) window.scrollTo(0, Math.max(0, window.scrollY + el.getBoundingClientRect().top - 140));
    })()`);
    await sleep(600);
    const desk = await send("Page.captureScreenshot", { format: "png" });
    fs.writeFileSync(path.join(SHOTS_DIR, "sec05-refined-1366.png"), Buffer.from(desk.data, "base64"));

    // Mobile 390px
    await send("Emulation.setDeviceMetricsOverride", { width: 390, height: 844, deviceScaleFactor: 1, mobile: true });
    await sleep(600);
    await evalJs(`(() => {
      const el = document.getElementById('course-how-it-works');
      if (el) window.scrollTo(0, Math.max(0, window.scrollY + el.getBoundingClientRect().top - 120));
    })()`);
    await sleep(600);
    const mob = await send("Page.captureScreenshot", { format: "png" });
    fs.writeFileSync(path.join(SHOTS_DIR, "sec05-refined-390.png"), Buffer.from(mob.data, "base64"));

    ws.close();
  } finally {
    chrome.kill();
  }
}

run().catch((e) => { console.error(e); process.exit(1); });
