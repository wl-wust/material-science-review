import { topics, memoryCards, questions, planDays, sourceLinks } from "../data.js";
import { exerciseQuestions, exerciseSources } from "../exercise-data.js";
import { recordingAudit, recordingChapters } from "../recording-data.js";
import { confirmedUnits } from "../confirmed-data.js";
import { bilibiliCourse, supplementUnits } from "../supplement-data.js";
import { newRecording, newRecordingUnits } from "../new-recording-data.js";
import { existsSync } from "node:fs";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const ids = new Set(topics.map((item) => item.id));
const assert = (condition, message) => {
  if (!condition) throw new Error(message);
};

assert(ids.size === topics.length, "考点 id 有重复");
assert(new Set(memoryCards.map((item) => item.id)).size === memoryCards.length, "记忆卡 id 有重复");
assert(new Set(questions.map((item) => item.id)).size === questions.length, "题目 id 有重复");
memoryCards.forEach((card) => assert(ids.has(card.topic), `记忆卡 ${card.id} 指向不存在的考点`));
questions.forEach((question) => {
  assert(ids.has(question.topic), `题目 ${question.id} 指向不存在的考点`);
  assert(question.answer.every((index) => index >= 0 && index < question.options.length), `题目 ${question.id} 答案越界`);
  if (question.type !== "multiple") assert(question.answer.length === 1, `题目 ${question.id} 应只有一个答案`);
});
planDays.forEach((day) => day.tags.forEach((id) => assert(ids.has(id), `计划第 ${day.day} 天指向不存在的考点 ${id}`)));
assert(new Set(exerciseQuestions.map((item) => item.id)).size === exerciseQuestions.length, "课后习题 id 有重复");
[6, 7, 8].forEach((chapter) => {
  assert(exerciseSources[chapter], `缺少第 ${chapter} 章习题来源`);
  assert(existsSync(path.resolve(root, exerciseSources[chapter].file)), `习题文件不存在：${exerciseSources[chapter].file}`);
  assert(exerciseQuestions.some((item) => item.chapter === chapter), `缺少第 ${chapter} 章课后习题`);
});
exerciseQuestions.forEach((item) => {
  assert(item.prompt && item.points?.length, `课后习题 ${item.id} 缺少题干或考点`);
  assert(item.sourcePage > 0, `课后习题 ${item.id} 缺少原资料页码`);
});
assert(recordingChapters.length === 9, "录音章节覆盖不是 9 章");
assert(
  recordingChapters.every((chapter, index) => chapter.chapter === index + 1),
  "录音章节编号不连续"
);
assert(recordingAudit.transcriptSegments > 900, "原录音转写覆盖段数异常");
recordingChapters.forEach((chapter) => {
  assert(chapter.focus.length && chapter.teacherSignal, `第 ${chapter.chapter} 章缺少录音归类`);
  if (chapter.startPage) assert(chapter.startPage >= 1 && chapter.startPage <= 369, "教材起始页越界");
});
assert(confirmedUnits.length >= 8, "已确认考点模块不足");
confirmedUnits.forEach((unit) => {
  assert(unit.nouns?.length && unit.concepts?.length, `考点 ${unit.id} 缺少名词或概念`);
  assert(unit.formulas?.length && unit.diagram, `考点 ${unit.id} 缺少公式或图`);
  assert(existsSync(path.resolve(root, unit.diagram.src)), `考点图不存在：${unit.diagram.src}`);
  unit.formulas.forEach((item) => {
    assert(item[1]?.trim(), `公式 ${item[0]} 为空`);
  });
});
assert(bilibiliCourse.parts.length === 9, "B站公开课程目录不是 9 个部分");
assert(supplementUnits.length === 4, "速成课补充模块数量异常");
supplementUnits.forEach((unit) => {
  assert(unit.nouns?.length && unit.concepts?.length && unit.formulas?.length, `补充模块 ${unit.id} 内容不完整`);
  assert(existsSync(path.resolve(root, unit.diagram.src)), `补充模块图不存在：${unit.diagram.src}`);
  unit.formulas.forEach((item) => {
    assert(item[1]?.trim(), `补充公式 ${item[0]} 为空`);
  });
});
assert(newRecordingUnits.length === 4, "新增录音重点模块数量异常");
assert(existsSync(path.resolve(root, newRecording.audio)), "新增录音文件不存在");
assert(existsSync(path.resolve(root, newRecording.transcript)), "新增录音转写稿不存在");
assert(newRecording.segments >= 100, "新增录音转写段数异常");
newRecordingUnits.forEach((unit) => {
  assert(unit.requirements?.length && unit.tags?.length, `新增录音模块 ${unit.id} 内容不完整`);
  assert(ids.has(unit.linkTopic), `新增录音模块 ${unit.id} 指向不存在的考点`);
});

const staticFiles = [
  sourceLinks.book,
  sourceLinks.audio,
  sourceLinks.highlights,
  sourceLinks.exam,
  ...Object.values(sourceLinks.lectures)
];
staticFiles.forEach((file) => assert(existsSync(path.resolve(root, file)), `文件不存在：${file}`));

const indexPath = path.resolve(root, "book-index.json");
if (existsSync(indexPath)) {
  const index = JSON.parse(await readFile(indexPath, "utf8"));
  assert(index.pageCount === 378, "全书索引页数不是 378");
  assert(index.pages.length === 378, "全书索引页码记录不完整");
  assert(
    new Set(index.pages.map((page) => page.p)).size === 378 &&
      index.pages.every((page, position) => page.p === position + 1),
    "全书索引页码未连续覆盖 1-378"
  );
  assert(index.pages.filter((page) => page.chars > 20).length > 350, "OCR 有效页面过少");
}

console.log(
  `检查通过：${topics.length} 个考点、${memoryCards.length} 张记忆卡、${questions.length} 道题、${exerciseQuestions.length} 组课后习题、${planDays.length} 天计划${
    existsSync(indexPath) ? "、378 页全书索引" : ""
  }。`
);
