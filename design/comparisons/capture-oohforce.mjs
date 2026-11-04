import { chromium } from "@playwright/test";
import { spawn } from "node:child_process";
import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";

const browserPath = "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";
const candidate = await readFile(new URL("oohforce-candidate.css", import.meta.url), "utf8");
const freezeMotion = `
  *, *::before, *::after {
    animation: none !important;
    transition: none !important;
    caret-color: transparent !important;
  }
`;

async function startWebServer() {
  const serverPath = fileURLToPath(new URL("../../apps/web/server.ts", import.meta.url));
  const child = spawn(process.execPath, [serverPath], {
    env: {
      ...process.env,
      WEB_PORT: "0",
      SITE_URL: "http://127.0.0.1:0",
      TRUST_PROXY: "false",
      API_BASE_URL: "https://metrohot.oohforce.com",
    },
    stdio: ["ignore", "pipe", "pipe"],
  });
  const origin = await new Promise((resolve, reject) => {
    const timeout = setTimeout(() => reject(new Error("本地网页服务启动超时")), 30_000);
    child.stderr.on("data", (chunk) => process.stderr.write(chunk));
    child.once("error", reject);
    child.once("exit", (code) => {
      clearTimeout(timeout);
      reject(new Error(`本地网页服务提前退出：${code}`));
    });
    child.stdout.on("data", (chunk) => {
      const match = String(chunk).match(/"msg":"web started","port":(\d+)/);
      if (match) {
        clearTimeout(timeout);
        resolve(`http://127.0.0.1:${match[1]}/`);
      }
    });
  });
  return { child, origin };
}

const web = await startWebServer();
let browser;
let context;

async function capturePair(name, viewport, theme = "light", mobile = false) {
  context = await browser.newContext({
    viewport,
    deviceScaleFactor: 1,
    colorScheme: theme,
    isMobile: mobile,
    hasTouch: mobile,
    reducedMotion: "reduce",
  });
  const page = await context.newPage();
  await page.goto(web.origin, { waitUntil: "domcontentloaded", timeout: 60_000 });
  await page.getByText("当前热点", { exact: true }).waitFor({ timeout: 45_000 });
  await page.addStyleTag({ content: freezeMotion });
  await page.evaluate((selectedTheme) => {
    document.documentElement.setAttribute("data-theme", selectedTheme);
    document.documentElement.setAttribute("data-font", "system");
  }, theme);
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(1200);
  await page.waitForFunction(() => Array.from(document.images)
    .filter((image) => image.getBoundingClientRect().top < innerHeight + 200)
    .every((image) => image.complete), undefined, { timeout: 20_000 }).catch(() => {});

  const currentPath = new URL(`brand-current-${name}.png`, import.meta.url).pathname;
  const candidatePath = new URL(`brand-oohforce-${name}.png`, import.meta.url).pathname;
  await page.screenshot({ path: currentPath, fullPage: false });
  await page.addStyleTag({ content: candidate });
  await page.waitForTimeout(150);
  await page.screenshot({ path: candidatePath, fullPage: false });

  const summary = await page.evaluate(() => ({
    title: document.title,
    theme: document.documentElement.getAttribute("data-theme"),
    width: document.documentElement.scrollWidth,
    viewport: innerWidth,
    text: document.querySelector("main")?.innerText.slice(0, 100),
  }));
  console.log(JSON.stringify({ name, ...summary }));
  if (summary.width > summary.viewport) {
    throw new Error(`${name} 出现横向溢出：${summary.width} > ${summary.viewport}`);
  }
  await context.close();
  context = undefined;
}

try {
  browser = await chromium.launch({ executablePath: browserPath, headless: true });
  await capturePair("desktop", { width: 1440, height: 1000 });
  await capturePair("dark", { width: 1440, height: 1000 }, "dark");
  await capturePair("mobile", { width: 390, height: 844 }, "light", true);
} finally {
  if (context) await context.close();
  if (browser) await browser.close();
  if (web.child.exitCode === null && web.child.signalCode === null) {
    web.child.kill("SIGTERM");
    await new Promise((resolve) => {
      const timeout = setTimeout(() => {
        web.child.kill("SIGKILL");
        resolve();
      }, 3000);
      web.child.once("exit", () => {
        clearTimeout(timeout);
        resolve();
      });
    });
  }
}
