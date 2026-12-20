// 使用本机已配置的 Codex++ 模型校正课堂 ASR 同音错词，不作知识扩写。
import { readFile, writeFile } from "node:fs/promises";

const inputPath = process.argv[2];
const outputPath = process.argv[3];
if (!inputPath || !outputPath) throw new Error("用法：node correct-transcript.mjs input.json output.json");

const config = JSON.parse(await readFile(new URL("../ai-config.local.json", import.meta.url), "utf8"));
const source = JSON.parse(await readFile(inputPath, "utf8"));
const segments = source.segments.map(({ start, end, text }) => ({ start, end, text }));

const system = [
  "你是《材料科学基础》课程讲稿校对员。",
  "输入是低声课堂录音的 Whisper 自动转写，存在大量同音错词。",
  "请只依据语境和材料科学标准术语校正明显错词、断句和标点，保留每个时间段。",
  "不得补充没有在音频中出现的知识点、数值或要求；不确定处保留〔?〕标记，不要猜测。",
  "特别留意：固态相变、析出时效、调幅分解、马氏体、塑性变形、加工硬化、屈服与应变时效、",
  "切过机制、绕过机制、过时效、冷变形组织、断裂强度、回复、再结晶、热变形、蠕变、超塑性、聚合物拉伸曲线。",
  "只返回合法 JSON 数组，不要代码块。每项格式：{\"start\":原秒数,\"end\":原秒数,\"text\":\"校正文本\"}"
].join("\n");

async function requestCorrection(chunk) {
  const endpoint =
    config.wireApi === "responses"
      ? `${config.baseUrl.replace(/\/+$/, "")}/responses`
      : `${config.baseUrl.replace(/\/+$/, "")}/chat/completions`;
  const input = JSON.stringify(chunk);
  const body =
    config.wireApi === "responses"
      ? {
          model: config.model,
          instructions: system,
          input,
          max_output_tokens: 10000,
          reasoning: { effort: "low" },
          store: false
        }
      : {
          model: config.model,
          temperature: 0.1,
          max_tokens: 1800,
          messages: [
            { role: "system", content: system },
            { role: "user", content: input }
          ]
        };
  const response = await fetch(endpoint, {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${config.apiKey}` },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(90_000)
  });
  const data = await response.json();
  if (!response.ok) throw new Error(data?.error?.message || `校对 API 返回 ${response.status}`);
  let content = data?.choices?.[0]?.message?.content || data?.output_text || "";
  if (!content && Array.isArray(data?.output)) {
    content = data.output
      .flatMap((item) => item?.content || [])
      .map((part) => part?.text || "")
      .filter(Boolean)
      .join("\n");
  }
  const cleaned = String(content).replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/i, "").trim();
  if (!content) {
    throw new Error(
      `模型返回空内容：status=${data?.status} incomplete=${JSON.stringify(data?.incomplete_details)} outputTypes=${(data?.output || []).map((item) => item?.type).join(",")}`
    );
  }
  try {
    return JSON.parse(cleaned);
  } catch {
    throw new Error(`模型未返回完整 JSON，长度 ${cleaned.length}，开头：${cleaned.slice(0, 120)}`);
  }
}

const corrected = [];
for (let index = 0; index < segments.length; index += 10) {
  const chunk = segments.slice(index, index + 10);
  const result = await requestCorrection(chunk);
  corrected.push(...result);
  console.log(`已校对 ${Math.min(index + 10, segments.length)}/${segments.length} 段`);
}

await writeFile(
  outputPath,
  JSON.stringify(
    {
      source: source.source || "材科基重点.m4a",
      note: "ASR 同音错词经上下文校正；不确定处保留〔?〕，不代替教师原话核对。",
      segments: corrected
    },
    null,
    2
  ),
  "utf8"
);
console.log(`校正稿已写入 ${outputPath}`);
