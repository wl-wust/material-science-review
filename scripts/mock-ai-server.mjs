// 仅用于本地端到端测试 OpenAI 兼容转发，不访问外部网络。
import { createServer } from "node:http";

const server = createServer(async (request, response) => {
  for await (const _chunk of request) {
    // 消费请求体，模拟真实 API 服务。
  }
  response.writeHead(200, { "Content-Type": "application/json; charset=utf-8" });
  response.end(
    JSON.stringify({
      model: "mock-model",
      choices: [
        {
          message: {
            content: JSON.stringify({
              title: "API 调幅分解回答",
              text: "调幅分解是不稳定固溶体通过连续成分涨落发生的无经典形核分解。",
              bullets: ["判据为自由能对成分的二阶导小于零。", "长大依靠上坡扩散。"],
              conclusion: "它与亚稳区的经典形核析出不同。",
              formulas: [{ name: "失稳判据", latex: "G_{cc}<0\\Rightarrow \\tilde D<0" }]
            })
          }
        }
      ],
      usage: { total_tokens: 123 }
    })
  );
});

server.listen(4199, "127.0.0.1", () => console.log("模拟 AI API 已启动：http://127.0.0.1:4199"));
