import { createReadStream, existsSync } from "node:fs";
import { readFile, stat } from "node:fs/promises";
import { createServer } from "node:http";
import { networkInterfaces } from "node:os";
import path from "node:path";
import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";

const root = path.dirname(fileURLToPath(import.meta.url));
const port = Number(process.env.PORT || 4174);
const host = "0.0.0.0";
const mime = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".mjs": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".pdf": "application/pdf",
  ".m4a": "audio/mp4",
  ".wasm": "application/wasm",
  ".svg": "image/svg+xml"
};
const aiConfigPath = path.join(root, "ai-config.local.json");
const protectedFiles = new Set(["ai-config.local.json", ".env", ".env.local"]);

function safeTarget(requestPath) {
  const relative = requestPath === "/" ? "index.html" : decodeURIComponent(requestPath.slice(1));
  const target = path.resolve(root, relative);
  if (target !== root && !target.startsWith(`${root}${path.sep}`)) throw new Error("非法路径");
  if (protectedFiles.has(path.basename(target).toLowerCase())) throw new Error("受保护文件");
  return target;
}

async function loadAiConfig() {
  let fileConfig = {};
  try {
    fileConfig = JSON.parse(await readFile(aiConfigPath, "utf8"));
  } catch {
    // 没有本地配置文件时只看环境变量。
  }
  const apiKey =
    process.env.AI_API_KEY ||
    process.env.OPENAI_API_KEY ||
    fileConfig.apiKey ||
    "";
  const baseUrl =
    process.env.AI_BASE_URL ||
    process.env.AI_API_BASE ||
    fileConfig.baseUrl ||
    "https://api.openai.com/v1";
  const model =
    process.env.AI_MODEL ||
    fileConfig.model ||
    "gpt-4.1-mini";
  const wireApi =
    process.env.AI_WIRE_API ||
    fileConfig.wireApi ||
    "chat";
  return {
    apiKey: String(apiKey).trim(),
    baseUrl: String(baseUrl).replace(/\/+$/, ""),
    model: String(model).trim(),
    wireApi: String(wireApi).toLowerCase() === "responses" ? "responses" : "chat",
    temperature: Number(fileConfig.temperature ?? 0.2),
    maxTokens: Number(fileConfig.maxTokens ?? 1200)
  };
}

function sendJson(response, status, payload) {
  const body = JSON.stringify(payload);
  response.writeHead(status, {
    "Content-Type": "application/json; charset=utf-8",
    "Content-Length": Buffer.byteLength(body),
    "Cache-Control": "no-store"
  });
  response.end(body);
}

async function readJsonBody(request, limit = 120_000) {
  const chunks = [];
  let total = 0;
  for await (const chunk of request) {
    total += chunk.length;
    if (total > limit) {
      const error = new Error("请求内容过长");
      error.status = 413;
      throw error;
    }
    chunks.push(chunk);
  }
  try {
    return JSON.parse(Buffer.concat(chunks).toString("utf8") || "{}");
  } catch {
    const error = new Error("请求不是有效 JSON");
    error.status = 400;
    throw error;
  }
}

function normalizeAiContent(content) {
  const text = Array.isArray(content)
    ? content.map((item) => item?.text || item?.content || "").join("\n")
    : String(content || "");
  const cleaned = text.replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/i, "").trim();
  try {
    const parsed = JSON.parse(cleaned);
    return {
      title: String(parsed.title || "AI 智能回答").slice(0, 100),
      text: String(parsed.text || "").slice(0, 3000),
      bullets: Array.isArray(parsed.bullets)
        ? parsed.bullets.slice(0, 10).map((item) => String(item).slice(0, 500))
        : [],
      conclusion: String(parsed.conclusion || parsed.pitfall || "").slice(0, 1000),
      formulas: Array.isArray(parsed.formulas)
        ? parsed.formulas
            .slice(0, 8)
            .map((item) => ({
              name: String(item?.name || "公式").slice(0, 80),
              latex: String(item?.latex || "").slice(0, 500)
            }))
            .filter((item) => item.latex)
        : []
    };
  } catch {
    return {
      title: "AI 智能回答",
      text: cleaned.slice(0, 5000),
      bullets: [],
      conclusion: "",
      formulas: []
    };
  }
}

async function callAssistantApi(body, config) {
  const message = String(body.message || "").trim().slice(0, 1000);
  if (!message) {
    const error = new Error("问题不能为空");
    error.status = 400;
    throw error;
  }
  const history = Array.isArray(body.history)
    ? body.history
        .slice(-8)
        .map((item) => ({
          role: item.role === "assistant" ? "assistant" : "user",
          content: String(item.content || item.text || "").slice(0, 2000)
        }))
        .filter((item) => item.content)
    : [];
  const context = JSON.stringify(body.context || {}).slice(0, 14_000);
  const systemPrompt = [
    "你是《材料科学基础》学习助手，必须用简体中文回答。",
    "核心任务是解释概念、推导公式、辨析易错点和给出可执行复习建议。",
    "优先严格依据用户消息中附带的本地检索资料；资料不足时明确说明，不得虚构教材页码或老师要求。",
    "数学公式用 LaTeX 字符串，不写图片链接。问题若被本地检索误判，应主动纠正。",
    "只返回一个合法 JSON 对象，不要代码块或额外说明。格式：",
    '{"title":"短标题","text":"一两句直接回答","bullets":["要点1","要点2"],"conclusion":"易错提醒或结论","formulas":[{"name":"公式名","latex":"LaTeX 源码"}]}'
  ].join("\n");
  const userPrompt = `学生问题：${message}\n\n本地检索上下文（可能不完整，仅供核对）：\n${context}`;
  const endpoint =
    config.wireApi === "responses"
      ? `${config.baseUrl}/responses`
      : `${config.baseUrl}/chat/completions`;
  const payload =
    config.wireApi === "responses"
      ? {
          model: config.model,
          instructions: systemPrompt,
          input: [
            ...history,
            { role: "user", content: userPrompt }
          ],
          max_output_tokens: Number.isFinite(config.maxTokens) ? config.maxTokens : 1200,
          store: false
        }
      : {
          model: config.model,
          temperature: Number.isFinite(config.temperature) ? config.temperature : 0.2,
          max_tokens: Number.isFinite(config.maxTokens) ? config.maxTokens : 1200,
          messages: [
            { role: "system", content: systemPrompt },
            ...history,
            { role: "user", content: userPrompt }
          ]
        };

  const upstream = await fetch(endpoint, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${config.apiKey}`
    },
    body: JSON.stringify(payload),
    signal: AbortSignal.timeout(35_000)
  });
  const rawText = await upstream.text();
  let data;
  try {
    data = JSON.parse(rawText);
  } catch {
    data = null;
  }
  if (!upstream.ok) {
    const messageFromApi =
      data?.error?.message || data?.message || `AI 上游返回 HTTP ${upstream.status}`;
    const error = new Error(String(messageFromApi).slice(0, 400));
    error.status = 502;
    throw error;
  }
  let content = data?.choices?.[0]?.message?.content;
  if (!content && typeof data?.output_text === "string") content = data.output_text;
  if (!content && Array.isArray(data?.output)) {
    content = data.output
      .flatMap((item) => {
        if (typeof item?.text === "string") return [item.text];
        if (!Array.isArray(item?.content)) return [];
        return item.content
          .map((part) => part?.text || part?.content || "")
          .filter(Boolean);
      })
      .join("\n");
  }
  if (!content) {
    const error = new Error("AI 上游没有返回有效内容");
    error.status = 502;
    throw error;
  }
  return {
    ...normalizeAiContent(content),
    model: data.model || config.model,
    usage: data.usage || null
  };
}

const server = createServer(async (request, response) => {
  try {
    const requestUrl = new URL(request.url, `http://${request.headers.host || "localhost"}`);
    if (requestUrl.pathname === "/api/assistant/status" && request.method === "GET") {
      const config = await loadAiConfig();
      let provider = "";
      try {
        provider = new URL(config.baseUrl).host;
      } catch {}
      sendJson(response, 200, {
        configured: Boolean(config.apiKey),
        mode: config.apiKey ? "api" : "local",
        model: config.apiKey ? config.model : null,
        provider: config.apiKey ? provider : null,
        wireApi: config.apiKey ? config.wireApi : null
      });
      return;
    }
    if (requestUrl.pathname === "/api/assistant" && request.method === "POST") {
      const config = await loadAiConfig();
      if (!config.apiKey) {
        sendJson(response, 503, {
          error: "not_configured",
          message: "尚未配置 AI API，当前可用本地检索模式。"
        });
        return;
      }
      const body = await readJsonBody(request);
      const answer = await callAssistantApi(body, config);
      sendJson(response, 200, { ok: true, answer });
      return;
    }
    const target = safeTarget(requestUrl.pathname);
    if (!existsSync(target)) throw new Error("资源不存在");

    const info = await stat(target);
    if (!info.isFile()) throw new Error("资源不存在");
    const type = mime[path.extname(target).toLowerCase()] || "application/octet-stream";
    const range = request.headers.range;
    const baseHeaders = {
      "Content-Type": type,
      "Accept-Ranges": "bytes",
      "Cache-Control": type === "application/pdf" || type === "audio/mp4" ? "public, max-age=3600" : "no-cache"
    };

    // 浏览器打开 PDF 或拖动音频时需要分段读取，否则大文件跳页会失败。
    if (range) {
      const match = /^bytes=(\d*)-(\d*)$/.exec(range);
      if (!match) {
        response.writeHead(416, { "Content-Range": `bytes */${info.size}` });
        response.end();
        return;
      }
      const start = match[1] ? Number(match[1]) : Math.max(0, info.size - Number(match[2]));
      const end = match[1] && match[2] ? Math.min(Number(match[2]), info.size - 1) : info.size - 1;
      if (start > end || start >= info.size) {
        response.writeHead(416, { "Content-Range": `bytes */${info.size}` });
        response.end();
        return;
      }
      response.writeHead(206, {
        ...baseHeaders,
        "Content-Range": `bytes ${start}-${end}/${info.size}`,
        "Content-Length": end - start + 1
      });
      if (request.method !== "HEAD") createReadStream(target, { start, end }).pipe(response);
      else response.end();
      return;
    }

    response.writeHead(200, { ...baseHeaders, "Content-Length": info.size });
    if (request.method !== "HEAD") createReadStream(target).pipe(response);
    else response.end();
  } catch (error) {
    if (response.headersSent) {
      response.end();
      return;
    }
    if (error?.status && error.status !== 404) {
      sendJson(response, error.status, {
        error: error.status === 502 ? "upstream_error" : "request_error",
        message: error.message
      });
      return;
    }
    response.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" });
    response.end("资源不存在");
  }
});

export { server };

server.on("error", (error) => {
  if (error.code === "EADDRINUSE") {
    console.error(`端口 ${port} 已被占用。请关闭旧服务，或用 PORT=另一个端口 启动。`);
  } else {
    console.error(error);
  }
  process.exitCode = 1;
});

const isMain =
  process.argv[1] &&
  path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);

if (isMain) {
  server.listen(port, host, () => {
    const localUrl = `http://127.0.0.1:${port}`;
    const addresses = Object.values(networkInterfaces())
      .flat()
      .filter((item) => item && item.family === "IPv4" && !item.internal)
      .map((item) => item.address);
    console.log(`材料科学基础复习平台已启动：${localUrl}`);
    for (const address of addresses) console.log(`同一局域网手机访问：http://${address}:${port}`);
    console.log("按 Ctrl+C 停止服务。");
    if (process.argv.includes("--open") && process.platform === "win32") {
      spawn("cmd", ["/c", "start", "", localUrl], { detached: true, stdio: "ignore" }).unref();
    }
  });
}
