import assert from "node:assert/strict";
import { chromium } from "playwright";

const browser = await chromium.launch({
  headless: true,
  executablePath: "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe"
});
const page = await browser.newPage({ viewport: { width: 1440, height: 960 } });
const errors = [];
page.on("pageerror", (error) => errors.push(error.message));
await page.route("**/api/assistant/status", (route) =>
  route.fulfill({
    contentType: "application/json",
    body: JSON.stringify({
      configured: true,
      mode: "api",
      model: "test-model",
      provider: "api.example.test"
    })
  })
);
await page.route("**/api/assistant", (route) =>
  route.fulfill({
    contentType: "application/json",
    body: JSON.stringify({
      ok: true,
      answer: {
        title: "API 智能解释 · 调幅分解",
        text: "调幅分解由不稳定固溶体的连续成分涨落直接长大。",
        bullets: ["不需要经典形核势垒。"],
        conclusion: "长大依赖上坡扩散。",
        formulas: [{ name: "失稳判据", latex: "G_{cc}<0\\Rightarrow\\tilde D<0" }],
        model: "test-model"
      }
    })
  })
);
await page.goto("http://127.0.0.1:4174", { waitUntil: "networkidle" });
assert.match(await page.locator("#ai-assistant-status").innerText(), /API 智能模式/);
await page.locator("#ai-assistant-toggle").click();
await page.locator("#ai-input").fill("调幅分解是什么");
await page.locator("#ai-send").click();
await page.getByText("API 智能解释 · 调幅分解").waitFor();
await page.getByText("API 智能", { exact: true }).waitFor();
assert.ok((await page.locator(".ai-formulas .katex").count()) >= 1);
assert.deepEqual(errors, []);
console.log("AI 前端 API 模式、公式渲染与状态提示测试通过。");
await browser.close();
