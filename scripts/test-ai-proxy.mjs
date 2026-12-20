// 启动同进程模拟上游与临时平台端口，验证 OpenAI 兼容代理转换。
import assert from "node:assert/strict";
import { createServer } from "node:http";

const mock = createServer(async (request, response) => {
  for await (const _chunk of request) {}
  response.writeHead(200, { "Content-Type": "application/json; charset=utf-8" });
  const aiJson = {
    title: "API 调幅分解回答",
    text: "调幅分解通过连续成分涨落发生。",
    bullets: ["失稳区二阶自由能导数为负。", "长大由上坡扩散控制。"],
    conclusion: "它不是必须经过经典形核的析出。",
    formulas: [{ name: "失稳判据", latex: "G_{cc}<0\\Rightarrow\\tilde D<0" }]
  };
  if (request.url.includes("/responses")) {
    response.end(
      JSON.stringify({
        model: "mock-model",
        output: [
          {
            type: "message",
            role: "assistant",
            content: [{ type: "output_text", text: JSON.stringify(aiJson) }]
          }
        ],
        usage: { total_tokens: 123 }
      })
    );
    return;
  }
  response.end(
    JSON.stringify({
      model: "mock-model",
      choices: [
        {
          message: {
            content: JSON.stringify(aiJson)
          }
        }
      ],
      usage: { total_tokens: 123 }
    })
  );
});
await new Promise((resolve) => mock.listen(4199, "127.0.0.1", resolve));

process.env.PORT = "4175";
process.env.AI_API_KEY = "local-test-key";
process.env.AI_API_BASE = "http://127.0.0.1:4199/v1";
process.env.AI_MODEL = "mock-model";
process.env.AI_WIRE_API = "responses";
const { server: platformServer } = await import("../server.mjs?ai-proxy-test");
await new Promise((resolve) => platformServer.listen(4175, "127.0.0.1", resolve));

const status = await fetch("http://127.0.0.1:4175/api/assistant/status").then((response) =>
  response.json()
);
assert.equal(status.configured, true);
assert.equal(status.model, "mock-model");
assert.equal(status.wireApi, "responses");

const response = await fetch("http://127.0.0.1:4175/api/assistant", {
  method: "POST",
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify({
    message: "调幅分解是什么",
    history: [],
    context: { title: "本地保底", text: "上下文" }
  })
});
assert.equal(response.status, 200);
const payload = await response.json();
assert.equal(payload.ok, true);
assert.equal(payload.answer.title, "API 调幅分解回答");
assert.equal(payload.answer.formulas[0].name, "失稳判据");
assert.equal(payload.answer.usage.total_tokens, 123);
console.log("AI API 兼容代理测试通过。");
await Promise.all([
  new Promise((resolve) => mock.close(resolve)),
  new Promise((resolve) => platformServer.close(resolve))
]);
