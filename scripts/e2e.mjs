import { chromium } from "playwright";
import assert from "node:assert/strict";

const base = "http://127.0.0.1:4174";
const browser = await chromium.launch({
  headless: true,
  // Windows 环境优先使用系统 Edge，避免为一次检查额外下载浏览器。
  executablePath:
    process.platform === "win32"
      ? "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe"
      : undefined
});
const page = await browser.newPage({ viewport: { width: 1440, height: 960 } });
const errors = [];
page.on("pageerror", (error) => errors.push(error.message));
page.on("console", (message) => {
  if (message.type() === "error") errors.push(message.text());
});
// 常规端到端回归固定测试本地保底，API 模式由独立用例覆盖，避免消耗真实额度。
await page.route("**/api/assistant/status", (route) =>
  route.fulfill({
    contentType: "application/json",
    body: JSON.stringify({ configured: false, mode: "local", model: null, provider: null, wireApi: null })
  })
);

await page.goto(base, { waitUntil: "networkidle" });
await page.getByRole("heading", { name: "从课堂重点查到书页" }).waitFor();

// AI 助手应优先命中习题卡并给出推导与教材入口。
await page.locator("#ai-assistant-toggle").click();
await page.locator("#ai-assistant-panel.open").waitFor();
await page.getByRole("button", { name: "BCC 八面体间隙怎么推？", exact: true }).click();
await page.getByText("解题卡 · BCC 的致密度、原子间距与两类间隙半径").waitFor({ timeout: 30_000 });
await page.getByText(/体对角线上的三个原子相切/).waitFor();
await page.screenshot({ path: "screenshots/assistant.png", fullPage: false });
await page.locator("#ai-assistant-close").click();
await page.locator("#ai-assistant-toggle").click();
await page.locator("#ai-input").fill("调幅分解是什么");
await page.locator("#ai-send").click();
await page.getByText("已确认考点 · 扩散型相变、TTT 与马氏体").waitFor({ timeout: 30_000 });
await page.getByText(/不稳定固溶体无需经典形核/).waitFor();
assert.equal(await page.getByText("解题卡 · 上坡扩散及实例").count(), 0);
await page.locator("#ai-assistant-close").click();
await page.locator("#ai-assistant-toggle").click();
await page.locator("#ai-input").fill("切过机制和过时效要掌握吗");
await page.locator("#ai-send").click();
await page.getByText("新增录音 · 塑性变形、滑移系、屈服时效与第二相强化").waitFor({
  timeout: 30_000
});
await page.locator("#ai-assistant-close").click();

// 中文关键词选择后，应出现对应卡片并可跳教材物理页。
await page.locator("#search-input").fill("铁碳");
assert.match(await page.locator(".topic-term-hits").first().innerText(), /铁碳/);
await page.locator("[data-topic='iron-carbon']").click();
await page.locator("#topic-book-canvas[data-rendered='true']").waitFor({ timeout: 60_000 });
await page.getByText("教材内嵌预览").waitFor();
await page.getByText(/目前定位：教材 p\.156/).waitFor();
await page.screenshot({ path: "screenshots/embedded-topic.png", fullPage: false });
await page.getByRole("button", { name: "全屏阅读" }).click();
await page.locator("#reader-book-canvas[data-rendered='true']").waitFor({ timeout: 60_000 });
assert.match(page.url(), /#reader$/);
await page.locator('[data-reader-topic="planes"]').click();
await page.locator("#reader-book-canvas[data-rendered='true']").waitFor({ timeout: 60_000 });
assert.equal(await page.locator("#reader-page-input").inputValue(), "47");
await page.getByRole("button", { name: "下一页" }).click();
await page.locator("#reader-book-canvas[data-rendered='true']").waitFor({ timeout: 60_000 });
assert.equal(await page.locator("#reader-page-input").inputValue(), "48");
await page.screenshot({ path: "screenshots/embedded-reader.png", fullPage: false });

// 全书索引必须能查非重点词，并能在阅读器内继续二次检索。
await page.getByRole("button", { name: "关键词找书", exact: true }).click();
await page.getByRole("button", { name: /全书关键词索引/ }).click();
await page.locator("#search-input").fill("回复");
await page.locator(".book-result").first().waitFor({ timeout: 30_000 });
assert.ok((await page.locator(".book-result").count()) > 0);
assert.match(await page.locator(".search-term-annotations").innerText(), /回复[\s\S]*页命中/);
assert.match(await page.locator(".book-result-match-tags").first().innerText(), /回复/);
await page.screenshot({ path: "screenshots/full-book-index.png", fullPage: false });
await page.locator(".book-result").first().click();
await page.locator("#reader-book-canvas[data-rendered='true']").waitFor({ timeout: 60_000 });
await page.locator("#reader-index-query").fill("BCC");
await page.locator("#reader-index-results button").first().waitFor({ timeout: 30_000 });
const expectedInlinePage = await page
  .locator("#reader-index-results button")
  .first()
  .getAttribute("data-reader-search-page");
await page.locator("#reader-index-results button").first().click();
await page.locator("#reader-book-canvas[data-rendered='true']").waitFor({ timeout: 60_000 });
assert.equal(await page.locator("#reader-page-input").inputValue(), expectedInlinePage);

await page.getByRole("button", { name: "记忆卡", exact: true }).click();
await page.locator("#memory-card").click();
await page.getByText("截距 → 取倒数 → 化为互质最小整数比").waitFor();
await page.getByRole("button", { name: /记得/ }).click();

await page.getByRole("button", { name: "课后习题", exact: true }).click();
await page.getByRole("heading", { name: "课后习题与解题卡" }).waitFor();
assert.equal(await page.locator(".exercise-card").count(), 37);
await page.locator('[data-exercise-mode="random"]').click();
assert.equal(await page.locator(".exercise-card").count(), 10);
await page.locator('[data-exercise-mode="undone"]').click();
assert.equal(await page.locator(".exercise-card").count(), 37);
await page.locator('[data-exercise-mode="undone"]').click();
await page.locator('[data-exercise-chapter="2"]').first().click();
await page.locator("#crystal-canvas").waitFor({ timeout: 30_000 });
assert.equal(await page.locator(".exercise-card").count(), 4);
const bccCard = page.locator('.exercise-card:has([data-exercise-done="c2-bcc-derivation"])');
await bccCard.locator(".exercise-solution summary").click();
await bccCard.getByText(/体对角线上的三个原子相切/).waitFor();
await page.locator('[data-crystal-structure="fcc"]').click();
await page.locator('[data-crystal-site="octa"]').click();
await page.getByText("0.414R").first().waitFor();
await page.screenshot({ path: "screenshots/crystal-model.png", fullPage: false });
await page.locator('[data-crystal-site="tetra"]').click();
await page.getByText("0.225R").first().waitFor();
await page.locator('[data-crystal-structure="hcp"]').click();
await page.getByRole("heading", { name: "理想密排六方 HCP", exact: true }).waitFor();
await page.locator('[data-crystal-site="octa"]').click();
await page.screenshot({ path: "screenshots/crystal-hcp.png", fullPage: false });
await page.locator('[data-crystal-structure="bcc"]').click();
await page.getByRole("heading", { name: "体心立方 BCC", exact: true }).waitFor();
await page.locator('[data-exercise-chapter="7"]').click();
await page.locator("#exercise-search").fill("上坡");
await page.locator('[data-exercise-done="c7-q6"]').waitFor();
assert.ok((await page.locator(".exercise-card").count()) >= 1);
const uphillCard = page.locator('.exercise-card:has([data-exercise-done="c7-q6"])');
await uphillCard.locator(".exercise-solution summary").click();
await page.getByText("上坡指沿浓度升高方向迁移").waitFor();
assert.match(
  await uphillCard.locator(".exercise-actions a").getAttribute("href"),
  /chapter7-homework\.pdf#page=1$/
);
await page.screenshot({ path: "screenshots/exercises.png", fullPage: false });

await page.getByRole("button", { name: "刷题", exact: true }).click();
await page.getByRole("button", { name: /开始 A 级重点/ }).click();
await page.locator("[data-answer-index='0']").check();
await page.getByRole("button", { name: "提交答案" }).click();
await page.getByText(/回答正确|这条还不对/).waitFor();
await page.screenshot({ path: "screenshots/desktop.png", fullPage: true });

await page.getByRole("button", { name: "重点串讲", exact: true }).click();
await page.getByRole("heading", { name: "重点串讲：关键名词、概念、公式与图" }).waitFor();
assert.equal(await page.locator(".confirmed-unit").count(), 10);
assert.equal(await page.locator(".supplement-unit").count(), 4);
assert.equal(await page.locator(".new-recording-card").count(), 4);
assert.match(
  await page.locator(".new-recording-head > a").getAttribute("href"),
  /keypoints-recording-transcript\.json$/
);
await page.waitForFunction(() => document.querySelector("#keypoints-audio")?.readyState >= 1);
await page.locator('[data-keypoints-jump="45"]').click();
assert.ok((await page.locator("#keypoints-audio").evaluate((audio) => audio.currentTime)) >= 44);
assert.ok((await page.locator(".formula-card .katex").count()) >= 30);
assert.match(
  await page.locator(".supplement-course-head > a").getAttribute("href"),
  /bilibili\.com\/video\/BV1nbJn6kEw3/
);
await page.locator("#confirmed-crystal").scrollIntoViewIfNeeded();
await page.locator("#confirmed-crystal .confirmed-block.diagram img").waitFor();
assert.ok(
  await page
    .locator("#confirmed-crystal .confirmed-block.diagram img")
    .evaluate((image) => image.complete && image.naturalWidth > 0)
);
const compactFigure = page.locator("#confirmed-crystal .confirmed-block.diagram [data-open-figure]");
assert.ok((await compactFigure.boundingBox()).height <= 210);
await compactFigure.click();
await page.locator(".figure-dialog-card[role='dialog']").waitFor();
assert.ok((await page.locator(".figure-dialog-image img").boundingBox()).height > 194);
assert.match(await page.locator(".figure-dialog-card > footer a").getAttribute("href"), /#page=\d+$/);
await page.keyboard.press("Escape");
await page.locator(".figure-dialog").waitFor({ state: "detached" });
await page.evaluate(() => window.scrollTo(0, 0));
await page.screenshot({ path: "screenshots/confirmed-syllabus.png", fullPage: false });
await page.locator("[data-syllabus-mode='audit']").click();
await page.getByRole("heading", { name: "按扫描教材九章整理重点" }).waitFor();
assert.equal(await page.locator(".recording-chapter-card").count(), 9);
await page.locator("#recording-chapter-6").getByText("本段仅简要过渡").waitFor();
assert.equal(await page.locator(".recording-chapter-card.none").count(), 2);
assert.equal(
  await page.locator('#recording-chapter-7 [data-open-book-page]').getAttribute("data-open-book-page"),
  "266"
);
await page.screenshot({ path: "screenshots/recording-chapters.png", fullPage: false });

await page.setViewportSize({ width: 390, height: 844 });
await page.getByRole("button", { name: "关键词找书", exact: true }).click();
await page.screenshot({ path: "screenshots/mobile.png", fullPage: true });
await page.getByRole("button", { name: "教材阅读", exact: true }).click();
await page.locator("#reader-book-canvas[data-rendered='true']").waitFor({ timeout: 60_000 });
await page.getByRole("button", { name: "考点", exact: true }).click();
await page.locator(".reader-workspace.catalog-open").waitFor();
await page.screenshot({ path: "screenshots/mobile-reader.png", fullPage: false });

// 大 PDF 必须支持 Range，否则浏览器中的页码片段不一定能稳定定位。
const range = await fetch(`${base}/assets/books/shideke-material-science-3e.pdf`, {
  headers: { Range: "bytes=0-1023" }
});
assert.equal(range.status, 206);
assert.match(range.headers.get("content-range") || "", /^bytes 0-1023\//);
assert.deepEqual(errors, []);

await browser.close();
console.log("浏览器交互检查通过；截图已保存到 screenshots/。");
