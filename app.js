import {
  topics,
  memoryCards,
  questions,
  planDays,
  sourceLinks
} from "./data.js";
import { exerciseQuestions, exerciseSources } from "./exercise-data.js";
import { recordingAudit, recordingChapters } from "./recording-data.js";
import { confirmedUnits } from "./confirmed-data.js";
import { bilibiliCourse, supplementUnits } from "./supplement-data.js";
import { newRecording, newRecordingUnits } from "./new-recording-data.js";
import katex from "./assets/vendor/katex/katex.mjs";
import * as pdfjsLib from "./assets/vendor/pdfjs/pdf.min.mjs";
import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { ConvexGeometry } from "three/addons/geometries/ConvexGeometry.js";

// 所有 PDF.js 资源都放在本地，断网时仍可在平台内翻看教材。
pdfjsLib.GlobalWorkerOptions.workerSrc = "./assets/vendor/pdfjs/pdf.worker.min.mjs";

const STORAGE_KEY = "material-science-review-v1";
const app = document.querySelector("#app");
const nav = document.querySelector("#main-nav");
const modalRoot = document.querySelector("#modal-root");
const toast = document.querySelector("#toast");

const views = [
  ["search", "关键词找书"],
  ["reader", "教材阅读"],
  ["syllabus", "重点串讲"],
  ["memory", "记忆卡"],
  ["exercises", "课后习题"],
  ["quiz", "刷题"],
  ["plan", "6天计划"]
];

const intervals = [0, 1, 3, 7, 14, 30];
const priorityOrder = { A: 0, B: 1, C: 2 };
const chapterOrder = [...new Set(topics.map((topic) => topic.chapter))];

const defaultState = () => ({
  memory: {},
  quiz: {},
  planDone: [],
  favorites: [],
  searches: [],
  lastBookPage: 1,
  exerciseDone: [],
  assistantMessages: []
});

function loadState() {
  try {
    return { ...defaultState(), ...JSON.parse(localStorage.getItem(STORAGE_KEY) || "{}") };
  } catch {
    return defaultState();
  }
}

let learning = loadState();
let view = location.hash.slice(1) || "search";
let revealed = false;
let memoryIndex = 0;
let quizSession = null;
let isComposingSearch = false;
let bookDocumentPromise = null;
let previewRenderTask = null;
let readerRenderTask = null;
let previewRenderToken = 0;
let readerRenderToken = 0;
let previewPage = 1;
let previewTopic = null;
const readerView = { page: learning.lastBookPage || 1, zoom: 1, topicId: "" };
let bookIndexPromise = null;
let bookSearchRequest = 0;
let bookVisibleCount = 30;
let readerInlineRequest = 0;
let exerciseComposing = false;

const exerciseFilter = {
  chapter: "all",
  priority: "ALL",
  kind: "ALL",
  query: ""
};
let crystalLab = null;
const crystalState = { structure: "bcc", site: "cell", rotate: true };
let exerciseOnlyUndone = false;
let exerciseDetailsOpen = false;
let exerciseRandomIds = null;
let assistantOpen = false;
let assistantComposing = false;
let syllabusMode = "points";
let assistantApiStatus = { configured: false, loading: true, mode: "local", model: null, provider: null };
let assistantStatusPromise = null;

const ui = {
  query: "",
  selectedKeywords: new Set(),
  chapter: "all",
  priority: "ALL",
  scope: "topic"
};

function saveLearning() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(learning));
  } catch {
    showToast("浏览器阻止了本地存储，本次记录可能无法保留");
  }
}

function escapeHtml(value = "") {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

function formatTime(seconds = 0) {
  const minutes = Math.floor(seconds / 60);
  return `${String(minutes).padStart(2, "0")}:${String(seconds % 60).padStart(2, "0")}`;
}

function topicById(id) {
  return topics.find((topic) => topic.id === id);
}

function pdfPageForBookPage(bookPage) {
  // 扫描件前五章通常相差10页；第六章起相差8页，已用p.215→PDF223、p.287→PDF295核验。
  return Number(bookPage) >= 212 ? Number(bookPage) + 8 : Number(bookPage) + 10;
}

function bookPageForPdfPage(pdfPage) {
  return Number(pdfPage) >= 220 ? Number(pdfPage) - 8 : Number(pdfPage) - 10;
}

function chapterNumber(topic) {
  const match = topic.chapter.match(/第([1-9])章/);
  return match ? Number(match[1]) : null;
}

function isDue(cardId) {
  const record = learning.memory[cardId];
  return !record || !record.next || new Date(record.next).getTime() <= Date.now();
}

function dueCount() {
  return memoryCards.filter((card) => isDue(card.id)).length;
}

function questionMastery(topicId) {
  const items = questions.filter((question) => question.topic === topicId);
  if (!items.length) return 0;
  const correct = items.filter((question) => learning.quiz[question.id]?.correct).length;
  return Math.round((correct / items.length) * 100);
}

function cardMastery(topicId) {
  const cards = memoryCards.filter((card) => card.topic === topicId);
  if (!cards.length) return 0;
  const score = cards.reduce((sum, card) => sum + Math.min(learning.memory[card.id]?.box || 0, 5), 0);
  return Math.round((score / (cards.length * 5)) * 100);
}

function overallMastery(topicId) {
  return Math.round((questionMastery(topicId) + cardMastery(topicId)) / 2);
}

function clampPage(page) {
  const total = pdfDocumentTotal || 378;
  return Math.max(1, Math.min(Number(page) || 1, total));
}

let pdfDocumentTotal = 378;

async function ensureBookDocument() {
  if (!bookDocumentPromise) {
    const base = new URL("./", window.location.href);
    bookDocumentPromise = pdfjsLib
      .getDocument({
        url: new URL(sourceLinks.book, base).href,
        cMapUrl: new URL("./assets/vendor/pdfjs/cmaps/", base).href,
        cMapPacked: true,
        standardFontDataUrl: new URL("./assets/vendor/pdfjs/standard_fonts/", base).href,
        wasmUrl: new URL("./assets/vendor/pdfjs/wasm/", base).href,
        rangeChunkSize: 64 * 1024,
        disableAutoFetch: true,
        disableStream: false,
        verbosity: 0
      })
      .promise.then((document) => {
        pdfDocumentTotal = document.numPages;
        return document;
      })
      .catch((error) => {
        bookDocumentPromise = null;
        throw error;
      });
  }
  return bookDocumentPromise;
}

function cancelRenderTask(kind) {
  const task = kind === "preview" ? previewRenderTask : readerRenderTask;
  if (task) {
    try {
      task.cancel();
    } catch {
      // 已完成的任务无需取消。
    }
  }
}

function pageDisplayLabel(pdfPage) {
  if (pdfPage <= 10) return `PDF 第 ${pdfPage} 页`;
  return `教材 p.${bookPageForPdfPage(pdfPage)}`;
}

function useBookPageImages() {
  return (
    location.hostname.endsWith(".github.io") ||
    new URLSearchParams(location.search).has("page-images")
  );
}

function bookPageImageUrl(pageNumber) {
  return `./assets/book-pages/page-${String(pageNumber).padStart(3, "0")}.jpg`;
}

async function renderBookPageImage({ canvas, stage, pageNumber, zoom = 1, kind, token, loading }) {
  const isCurrent = () =>
    (kind === "preview" ? previewRenderToken : readerRenderToken) === token &&
    document.body.contains(canvas);
  loading.hidden = false;
  const image = new Image();
  image.decoding = "async";
  image.src = bookPageImageUrl(clampPage(pageNumber));
  await image.decode();
  if (!isCurrent()) return;

  canvas.width = image.naturalWidth;
  canvas.height = image.naturalHeight;
  const context = canvas.getContext("2d", { alpha: false });
  context.drawImage(image, 0, 0);
  const horizontalPadding = window.innerWidth <= 680 ? 24 : 54;
  const availableWidth = Math.max(260, stage.clientWidth - horizontalPadding);
  const scale = (availableWidth / image.naturalWidth) * zoom;
  canvas.style.width = `${Math.floor(image.naturalWidth * scale)}px`;
  canvas.style.height = `${Math.floor(image.naturalHeight * scale)}px`;
  canvas.dataset.rendered = "true";
  loading.hidden = true;
}

async function renderPdfPage({ canvas, stage, pageNumber, zoom = 1, kind, token, loading }) {
  if (!canvas || !stage) return;
  cancelRenderTask(kind);
  const isCurrent = () =>
    (kind === "preview" ? previewRenderToken : readerRenderToken) === token &&
    document.body.contains(canvas);

  try {
    if (useBookPageImages()) {
      try {
        await renderBookPageImage({ canvas, stage, pageNumber, zoom, kind, token, loading });
        return;
      } catch {
        // 页面图片缺失时继续回退 PDF.js。
      }
    }
    loading.hidden = false;
    const document = await ensureBookDocument();
    if (!isCurrent()) return;
    const page = await document.getPage(clampPage(pageNumber));
    if (!isCurrent()) return;

    const baseViewport = page.getViewport({ scale: 1 });
    const horizontalPadding = window.innerWidth <= 680 ? 24 : 54;
    const availableWidth = Math.max(260, stage.clientWidth - horizontalPadding);
    const fitScale = availableWidth / baseViewport.width;
    const scale = fitScale * zoom;
    const viewport = page.getViewport({ scale });
    const pixelRatio = Math.min(window.devicePixelRatio || 1, 2);

    canvas.width = Math.floor(viewport.width * pixelRatio);
    canvas.height = Math.floor(viewport.height * pixelRatio);
    canvas.style.width = `${Math.floor(viewport.width)}px`;
    canvas.style.height = `${Math.floor(viewport.height)}px`;
    const context = canvas.getContext("2d", { alpha: false });
    const task = page.render({
      canvasContext: context,
      viewport,
      transform: pixelRatio !== 1 ? [pixelRatio, 0, 0, pixelRatio, 0, 0] : null
    });
    if (kind === "preview") previewRenderTask = task;
    else readerRenderTask = task;
    await task.promise;
    if (isCurrent()) {
      loading.hidden = true;
      canvas.dataset.rendered = "true";
    }
  } catch (error) {
    // 快速翻页会取消旧任务，这是正常行为，不向用户显示报错。
    if (error?.name === "RenderingCancelledException" || error?.name === "AbortException") return;
    if (loading) {
      loading.hidden = false;
      loading.innerHTML = `<strong>教材页读取失败</strong><span>${escapeHtml(error?.message || "请刷新后重试")}</span>`;
    }
  }
}

function showToast(message) {
  toast.textContent = message;
  toast.classList.add("show");
  clearTimeout(showToast.timer);
  showToast.timer = setTimeout(() => toast.classList.remove("show"), 2300);
}

function loadBookIndex() {
  if (!bookIndexPromise) {
    bookIndexPromise = fetch("./book-index.json")
      .then((response) => {
        if (!response.ok) throw new Error("全书索引文件不存在");
        return response.json();
      })
      .catch((error) => {
        bookIndexPromise = null;
        throw error;
      });
  }
  return bookIndexPromise;
}

function compactBookText(text = "") {
  return text.normalize("NFKC").toLowerCase().replace(/\s+/g, "");
}

function canonicalBookText(text = "") {
  return compactBookText(text).replace(/[^\p{L}\p{N}]+/gu, "");
}

function splitBookQuery(query = "") {
  return [...new Set(query.normalize("NFKC").toLowerCase().split(/[\s,，、;；]+/).filter(Boolean))];
}

function countOccurrences(text, term) {
  if (!term) return 0;
  let count = 0;
  let start = 0;
  while ((start = text.indexOf(term, start)) !== -1) {
    count += 1;
    start += term.length;
  }
  return count;
}

function makeBookSnippet(rawText, compactTerms, canonicalTerms, useCanonical) {
  if (useCanonical) {
    const canonical = canonicalBookText(rawText);
    const first = canonicalTerms.map((term) => canonical.indexOf(term)).filter((index) => index >= 0).sort((a, b) => a - b)[0] || 0;
    const start = Math.max(0, first - 55);
    return `${start ? "…" : ""}${canonical.slice(start, start + 150)}${canonical.length > start + 150 ? "…" : ""}`;
  }
  const compact = compactBookText(rawText);
  const first = compactTerms.map((term) => compact.indexOf(term)).filter((index) => index >= 0).sort((a, b) => a - b)[0] || 0;
  const start = Math.max(0, first - 45);
  return `${start ? "…" : ""}${compact.slice(start, start + 145)}${compact.length > start + 145 ? "…" : ""}`;
}

function searchBookPages(index, query) {
  const rawTerms = splitBookQuery(query);
  const compactTerms = rawTerms.map(compactBookText).filter(Boolean);
  const canonicalTerms = rawTerms.map(canonicalBookText).filter(Boolean);
  if (!compactTerms.length) return [];

  const results = [];
  index.pages.forEach((page) => {
    const compact = compactBookText(page.text);
    const directMatch = compactTerms.every((term) => compact.includes(term));
    const canonical = directMatch ? "" : canonicalBookText(page.text);
    const normalizedMatch = !directMatch && canonicalTerms.every((term) => canonical.includes(term));
    if (!directMatch && !normalizedMatch) return;

    const score =
      (directMatch ? compactTerms : canonicalTerms).reduce(
        (sum, term) => sum + countOccurrences(directMatch ? compact : canonical, term),
        0
      ) + (directMatch ? 3 : 0);
    results.push({
      page: page.p,
      score,
      matches: rawTerms.map((term, index) => ({
        term,
        count: countOccurrences(
          directMatch ? compact : canonical,
          directMatch ? compactTerms[index] : canonicalTerms[index]
        )
      })),
      snippet: makeBookSnippet(page.text, compactTerms, canonicalTerms, !directMatch)
    });
  });
  return results.sort((a, b) => b.score - a.score || a.page - b.page);
}

function highlightBookSnippet(snippet, query) {
  const terms = splitBookQuery(query)
    .map((term) => compactBookText(term))
    .filter(Boolean)
    .sort((a, b) => b.length - a.length);
  let cursor = 0;
  let html = "";
  while (cursor < snippet.length) {
    let nextIndex = -1;
    let matchedTerm = "";
    terms.forEach((term) => {
      const index = snippet.indexOf(term, cursor);
      if (index !== -1 && (nextIndex === -1 || index < nextIndex || (index === nextIndex && term.length > matchedTerm.length))) {
        nextIndex = index;
        matchedTerm = term;
      }
    });
    if (nextIndex === -1) {
      html += escapeHtml(snippet.slice(cursor));
      break;
    }
    html += escapeHtml(snippet.slice(cursor, nextIndex));
    html += `<mark>${escapeHtml(snippet.slice(nextIndex, nextIndex + matchedTerm.length))}</mark>`;
    cursor = nextIndex + matchedTerm.length;
  }
  return html;
}

function topicForBookPage(pdfPage) {
  return topics.find(
    (topic) =>
      topic.bookPage &&
      pdfPage >= pdfPageForBookPage(topic.bookPage) &&
      pdfPage <= pdfPageForBookPage(topic.bookEnd || topic.bookPage)
  );
}

function normalizeAssistantText(value = "") {
  return value
    .normalize("NFKC")
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, "");
}

function assistantExtractTerms(query) {
  const normalizedQuery = normalizeAssistantText(query);
  const candidates = new Set();
  topics.forEach((topic) => {
    [topic.title, ...topic.keywords].forEach((term) => candidates.add(term));
  });
  exerciseQuestions.forEach((question) => {
    candidates.add(question.title);
    (question.terms || []).forEach((item) => candidates.add(item.split(/[：:]/)[0]));
    (question.points || []).forEach((point) => {
      if (point.length <= 16) candidates.add(point);
    });
  });
  recordingChapters.forEach((chapter) => {
    candidates.add(chapter.title);
    chapter.focus.forEach((point) => {
      if (point.length <= 18) candidates.add(point);
    });
  });
  newRecordingUnits.forEach((unit) => {
    candidates.add(unit.title);
    unit.tags.forEach((tag) => candidates.add(tag));
  });
  ["bcc", "fcc", "hcp", "八面体间隙", "四面体间隙", "致密度"].forEach((term) =>
    candidates.add(term)
  );

  const selected = [];
  [...candidates]
    .filter((term) => normalizeAssistantText(term).length >= 2)
    .sort((a, b) => normalizeAssistantText(b).length - normalizeAssistantText(a).length)
    .forEach((term) => {
      const normalized = normalizeAssistantText(term);
      if (
        normalizedQuery.includes(normalized) &&
        !selected.some((chosen) => normalizeAssistantText(chosen).includes(normalized))
      ) {
        selected.push(term);
      }
    });
  if (selected.length) return selected.slice(0, 6);

  const stripped = query
    .replace(/请问|帮我|告诉我|是什么|为什么|怎么样|怎么|如何|有哪些|哪些|重点|一下|解释|推导/g, " ")
    .trim();
  return [...new Set(stripped.split(/[\s，。！？、；：]+/).filter((item) => item.length >= 2))].slice(0, 4);
}

function assistantScore(haystack, query, terms) {
  const hay = normalizeAssistantText(haystack);
  const full = normalizeAssistantText(query);
  let score = 0;
  terms.forEach((term) => {
    const normalized = normalizeAssistantText(term);
    if (normalized && hay.includes(normalized)) score += 8 + Math.min(normalized.length, 8);
  });
  if (full.length >= 3 && hay.includes(full)) score += 18;
  return score;
}

async function assistantBookHits(terms, limit = 4) {
  if (!terms.length) return [];
  const index = await loadBookIndex();
  const scores = new Map();
  terms.forEach((term) => {
    searchBookPages(index, term)
      .slice(0, 12)
      .forEach((result) => {
        const current = scores.get(result.page) || { page: result.page, score: 0, snippet: result.snippet };
        current.score += result.score;
        current.snippet = current.snippet || result.snippet;
        scores.set(result.page, current);
      });
  });
  return [...scores.values()].sort((a, b) => b.score - a.score || a.page - b.page).slice(0, limit);
}

async function buildAssistantResponse(query) {
  const terms = assistantExtractTerms(query);
  const recordingIntent = /录音|串讲|老师|重点|要求|掌握|了解|哪章/.test(query);
  const derivationIntent = /推导|推导过程|怎么推|怎么算|计算|半径|致密度|间隙|公式/.test(query);

  const rankedExercises = exerciseQuestions
    .map((question) => {
      const core = [
        question.title,
        question.prompt,
        question.number,
        question.kind,
        ...(question.points || []),
        ...(question.conditions || [])
      ].join(" ");
      const extended = [
        ...(question.derivation || []),
        ...(question.terms || []),
        question.method || "",
        question.answer || "",
        question.sourceAnswer || ""
      ].join(" ");
      return {
        question,
        score:
          assistantScore(core, query, terms) +
          Math.min(4, assistantScore(extended, query, terms) / 3) +
          (question.derivation && derivationIntent ? 9 : 0)
      };
    })
    .sort((a, b) => b.score - a.score);

  const rankedTopics = topics
    .map((topic) => ({
      topic,
      score: assistantScore(
        [
          topic.title,
          topic.chapter,
          ...topic.keywords,
          ...topic.summary,
          topic.pitfall,
          ...(topic.bookPage ? [`p.${topic.bookPage}`] : [])
        ].join(" "),
        query,
        terms
      )
    }))
    .sort((a, b) => b.score - a.score);

  const rankedChapters = recordingChapters
    .map((chapter) => ({
      chapter,
      score:
        assistantScore(
          [
            chapter.title,
            chapter.teacherSignal,
            chapter.statusLabel,
            chapter.boundary || "",
            ...chapter.focus,
            ...(chapter.actions || [])
          ].join(" "),
          query,
          terms
        ) + (recordingIntent && !["none", "transition"].includes(chapter.status) ? 5 : 0)
    }))
    .sort((a, b) => b.score - a.score);

  const rankedConfirmed = confirmedUnits
    .map((unit) => ({
      unit,
      score: assistantScore(
        [
          unit.title,
          unit.level,
          ...unit.evidence,
          ...unit.nouns.flat(),
          ...unit.concepts,
          ...unit.formulas.flat(),
          ...unit.pitfalls
        ].join(" "),
        query,
        terms
      )
    }))
    .sort((a, b) => b.score - a.score);
  const rankedSupplements = supplementUnits
    .map((unit) => ({
      unit,
      score: assistantScore(
        [
          unit.title,
          unit.source,
          ...unit.nouns.flat(),
          ...unit.concepts,
          ...unit.formulas.map((item) => `${item[0]} ${item[2]}`),
          ...unit.pitfalls
        ].join(" "),
        query,
        terms
      )
    }))
    .sort((a, b) => b.score - a.score);
  const rankedNewRecording = newRecordingUnits
    .map((unit) => ({
      unit,
      score: assistantScore(
        [unit.title, unit.level, unit.requirements.join(" "), ...unit.tags].join(" "),
        query,
        terms
      )
    }))
    .sort((a, b) => b.score - a.score);

  const bestExercise = rankedExercises[0];
  const bestTopic = rankedTopics[0];
  const bestChapter = rankedChapters[0];
  const bestConfirmed = rankedConfirmed[0];
  const bestSupplement = rankedSupplements[0];
  const bestNewRecording = rankedNewRecording[0];

  if (
    bestExercise?.score >= 8 &&
    (derivationIntent || !bestTopic?.score || bestExercise.score >= bestTopic.score)
  ) {
    const question = bestExercise.question;
    const source = [];
    if (question.bookPage) {
      source.push({
        type: "book",
        pdfPage: pdfPageForBookPage(question.bookPage),
        label: `打开教材 p.${question.bookPage}`
      });
    }
    source.push({
      type: "route",
      route: "exercises",
      label: "查看课后习题卡"
    });
    return {
      title: `解题卡 · ${question.title}`,
      text: question.prompt,
      bullets: question.derivation?.length
        ? question.derivation
        : [
            question.method || "先识别条件，再选择对应公式与关系。",
            ...(question.points || []).slice(0, 4)
          ],
      conclusion:
        question.answer ||
        question.sourceAnswer ||
        (question.terms?.length ? question.terms.join(" ") : ""),
      note: question.note || question.examNote || "",
      sources: source
    };
  }

  if (recordingIntent && bestChapter?.score >= 8) {
    const chapter = bestChapter.chapter;
    return {
      title: `录音审计 · 第 ${chapter.chapter} 章 ${chapter.title}`,
      text: chapter.teacherSignal,
      bullets: [chapter.statusLabel, ...chapter.focus],
      conclusion: chapter.boundary || `录音时间段：${chapter.timeRanges.join("、") || "无独立时间段"}`,
      sources: [
        { type: "route", route: "syllabus", label: "打开九章录音地图" },
        { type: "book", pdfPage: pdfPageForBookPage(chapter.startPage), label: `打开教材 p.${chapter.startPage}` }
      ]
    };
  }

  if (
    bestNewRecording?.score >= 8 &&
    (recordingIntent || !bestConfirmed || bestConfirmed.score < 8)
  ) {
    const unit = bestNewRecording.unit;
    return {
      title: `新增录音 · ${unit.title}`,
      text: unit.requirements[0],
      bullets: unit.requirements.slice(1),
      conclusion: `${unit.timeLabel} 要求级别：${unit.level}。`,
      sources: [
        { type: "route", route: "syllabus", label: "打开新增录音重点" },
        {
          type: "link",
          href: `${newRecording.audio}#t=${unit.time}`,
          label: `回听 ${unit.timeLabel.split("–")[0]}`
        },
        { type: "book", pdfPage: pdfPageForBookPage(unit.bookPage), label: `打开教材 p.${unit.bookPage}` }
      ]
    };
  }

  if (bestConfirmed?.score >= 8) {
    const unit = bestConfirmed.unit;
    const nounMatches = unit.nouns.filter(([term]) =>
      terms.some((queryTerm) => {
        const normalized = normalizeAssistantText(queryTerm);
        return normalizeAssistantText(term).includes(normalized);
      })
    );
    const conceptMatches = unit.concepts.filter((concept) =>
      terms.some((term) => normalizeAssistantText(concept).includes(normalizeAssistantText(term)))
    );
    const orderedConcepts = [
      ...conceptMatches,
      ...unit.concepts.filter((concept) => !conceptMatches.includes(concept))
    ];
    const formulaMatches = unit.formulas.filter(([name, formula]) =>
      terms.some((term) => {
        const normalized = normalizeAssistantText(term);
        return (
          normalizeAssistantText(name).includes(normalized) ||
          normalizeAssistantText(formula).includes(normalized)
        );
      })
    );
    const orderedFormulas = [
      ...formulaMatches,
      ...unit.formulas.filter((formula) => !formulaMatches.includes(formula))
    ];
    return {
      title: `已确认考点 · ${unit.title}`,
      text: nounMatches.length
        ? `${nounMatches[0][0]}：${nounMatches[0][1]}`
        : orderedConcepts[0],
      bullets: [
        ...orderedConcepts.slice(nounMatches.length ? 0 : 1, 4),
        `必会公式：${orderedFormulas.slice(0, 4).map(([name]) => name).join("、")}`
      ],
      conclusion: `最容易丢分：${unit.pitfalls.join("；")}。`,
      formulas: orderedFormulas.slice(0, 4).map(([name, latex]) => ({ name, latex })),
      sources: [
        { type: "route", route: "syllabus", label: "打开已确认考点" },
        { type: "book", pdfPage: pdfPageForBookPage(unit.bookPage), label: `打开教材 p.${unit.bookPage}` }
      ]
    };
  }

  if (bestSupplement?.score >= 8) {
    const unit = bestSupplement.unit;
    return {
      title: `速成课补充 · ${unit.title}`,
      text: `${unit.concepts[0]}（来源：${unit.source}）`,
      bullets: [
        ...unit.concepts.slice(1, 4),
        `相关公式：${unit.formulas.map(([name]) => name).join("、")}`
      ],
      conclusion: `注意：${unit.pitfalls.join("；")}。`,
      formulas: unit.formulas.map(([name, latex]) => ({ name, latex })),
      sources: [
        {
          type: "link",
          href: `${bilibiliCourse.url}?p=${unit.biliPage}`,
          label: `打开 B 站第 ${unit.biliPage} 部分`
        },
        { type: "book", pdfPage: pdfPageForBookPage(unit.bookPage), label: `打开教材 p.${unit.bookPage}` }
      ]
    };
  }

  if (bestTopic?.score >= 8) {
    const topic = bestTopic.topic;
    return {
      title: `知识点 · ${topic.title}`,
      text: topic.summary[0],
      bullets: topic.summary.slice(1),
      conclusion: `易错提醒：${topic.pitfall}`,
      sources: [
        ...(topic.bookPage
          ? [{ type: "book", pdfPage: pdfPageForBookPage(topic.bookPage), label: `打开教材 p.${topic.bookPage}` }]
          : []),
        { type: "route", route: "search", label: "查看相关关键词" }
      ]
    };
  }

  const hits = await assistantBookHits(terms);
  if (hits.length) {
    return {
      title: "全书索引命中",
      text: "没有直接命中预设考点或解题卡，以下是从教材 OCR 中定位到的相关页面：",
      bullets: hits.map(
        (hit) =>
          `${hit.page > 10 ? `教材 p.${bookPageForPdfPage(hit.page)}` : `PDF 第 ${hit.page} 页`}：${hit.snippet.slice(0, 95)}`
      ),
      conclusion: "OCR 对公式和上下标可能有误，建议打开原页核对。",
      sources: hits.map((hit) => ({
        type: "book",
        pdfPage: hit.page,
        label: `打开 PDF 第 ${hit.page} 页`
      }))
    };
  }

  return {
    title: "暂时没有找到直接依据",
    text: "可以换成更具体的材料科学术语，例如“BCC 八面体间隙”“铁碳相图关键点线”“再结晶为什么不是相变”。",
    bullets: ["我只会优先依据当前平台已收录的教材 OCR、录音审计、考点和习题作答。"],
    conclusion: "",
    sources: []
  };
}

const assistantQuickPrompts = [
  "BCC 八面体间隙怎么推？",
  "铁碳相图必记的点线",
  "再结晶为什么不是相变？",
  "回复与再结晶在录音里是重点吗？",
  "HCP 四面体间隙半径"
];

function renderAssistantSources(sources = []) {
  if (!sources.length) return "";
  return `<div class="ai-source-links">${sources
    .map((source) => {
      if (source.type === "book") {
        return `<button type="button" data-open-book-page="${source.pdfPage}">${escapeHtml(source.label)}</button>`;
      }
      if (source.type === "route") {
        return `<button type="button" data-assistant-route="${source.route}">${escapeHtml(source.label)}</button>`;
      }
      return `<a href="${escapeHtml(source.href)}" target="_blank" rel="noopener">${escapeHtml(source.label)}</a>`;
    })
    .join("")}</div>`;
}

async function refreshAssistantStatus() {
  if (assistantStatusPromise) return assistantStatusPromise;
  assistantStatusPromise = fetch("./api/assistant/status", { cache: "no-store" })
    .then((response) => {
      if (!response.ok) throw new Error("状态不可用");
      return response.json();
    })
    .then((status) => {
      assistantApiStatus = { ...status, loading: false };
    })
    .catch(() => {
      assistantApiStatus = {
        configured: false,
        loading: false,
        mode: "local",
        model: null,
        provider: null
      };
    })
    .then(() => {
      const element = document.querySelector("#ai-assistant-status");
      if (element) {
        element.textContent = assistantApiStatus.configured
          ? `API 智能模式 · ${assistantApiStatus.provider || "兼容端点"} · ${assistantApiStatus.model}`
          : "本地检索模式 · 可在 ai-config.local.json 配置 API";
      }
      return assistantApiStatus;
    });
  return assistantStatusPromise;
}

async function requestAssistantApi(query, localResponse) {
  const history = (learning.assistantMessages || [])
    .slice(0, -1)
    .slice(-8)
    .map((message) =>
      message.role === "assistant"
        ? {
            role: "assistant",
            content: [message.title, message.text, ...(message.bullets || [])]
              .filter(Boolean)
              .join("\n")
          }
        : { role: "user", content: message.text }
    );
  const response = await fetch("./api/assistant", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      message: query,
      history,
      context: {
        title: localResponse.title,
        text: localResponse.text,
        bullets: localResponse.bullets,
        conclusion: localResponse.conclusion,
        note: localResponse.note,
        formulas: localResponse.formulas,
        sources: localResponse.sources?.map((source) => source.label)
      }
    })
  });
  const payload = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(payload.message || `AI API 请求失败（${response.status}）`);
  }
  return {
    role: "assistant",
    ...payload.answer,
    sources: localResponse.sources || [],
    mode: "api"
  };
}

function renderAssistantMessages() {
  const list = document.querySelector("#ai-message-list");
  if (!list) return;
  const messages = learning.assistantMessages || [];
  if (!messages.length) {
    list.innerHTML = `
      <div class="ai-welcome">
        <span>AI</span>
        <h3>今天想弄懂哪个材料科学问题？</h3>
        <p>我会先查本平台的考点、37 组课后习题和九章录音审计，再回退到 378 页教材 OCR。</p>
      </div>`;
    return;
  }
  list.innerHTML = messages
    .map((message) => {
      if (message.role === "user") {
        return `<div class="ai-message user"><div class="ai-bubble">${escapeHtml(message.text)}</div></div>`;
      }
      return `
        <div class="ai-message assistant">
          <span class="ai-message-mark">AI</span>
          <div class="ai-bubble">
            <div class="ai-bubble-head"><strong>${escapeHtml(message.title || "回答")}</strong><span>${message.mode === "api" ? "API 智能" : message.mode === "api_fallback" ? "本地保底" : "本地检索"}</span></div>
            ${message.text ? `<p>${escapeHtml(message.text)}</p>` : ""}
            ${message.bullets?.length ? `<ul>${message.bullets.map((item) => `<li>${escapeHtml(item)}</li>`).join("")}</ul>` : ""}
            ${
              message.formulas?.length
                ? `<div class="ai-formulas">${message.formulas
                    .map(
                      (formula) =>
                        `<div><span>${escapeHtml(formula.name)}</span><strong>${katex.renderToString(formula.latex, {
                          displayMode: true,
                          throwOnError: false,
                          strict: "ignore"
                        })}</strong></div>`
                    )
                    .join("")}</div>`
                : ""
            }
            ${message.conclusion ? `<div class="ai-conclusion">${escapeHtml(message.conclusion)}</div>` : ""}
            ${message.note ? `<small>${escapeHtml(message.note)}</small>` : ""}
            ${renderAssistantSources(message.sources)}
          </div>
        </div>`;
    })
    .join("");
  list.scrollTop = list.scrollHeight;
}

function renderAssistantShell() {
  const quick = document.querySelector("#ai-quick-prompts");
  if (quick) {
    quick.innerHTML = assistantQuickPrompts
      .map((prompt) => `<button type="button" data-assistant-prompt="${escapeHtml(prompt)}">${escapeHtml(prompt)}</button>`)
      .join("");
  }
  renderAssistantMessages();
}

function setAssistantOpen(open) {
  assistantOpen = open;
  const panel = document.querySelector("#ai-assistant-panel");
  const scrim = document.querySelector("#ai-assistant-scrim");
  const toggle = document.querySelector("#ai-assistant-toggle");
  panel?.classList.toggle("open", open);
  panel?.setAttribute("aria-hidden", String(!open));
  scrim?.classList.toggle("open", open);
  toggle?.setAttribute("aria-expanded", String(open));
  if (open) {
    renderAssistantMessages();
    requestAnimationFrame(() => document.querySelector("#ai-input")?.focus());
  }
}

async function submitAssistantPrompt(text) {
  const query = text.trim();
  if (!query) return;
  learning.assistantMessages = [
    ...(learning.assistantMessages || []),
    { role: "user", text: query }
  ].slice(-20);
  saveLearning();
  renderAssistantMessages();
  const list = document.querySelector("#ai-message-list");
  const loading = document.createElement("div");
  loading.className = "ai-message assistant ai-loading";
  loading.innerHTML = `<span class="ai-message-mark">AI</span><div class="ai-bubble">正在检索教材与习题…</div>`;
  list?.appendChild(loading);
  if (list) list.scrollTop = list.scrollHeight;
  const send = document.querySelector("#ai-send");
  if (send) send.disabled = true;
  try {
    const localResponse = await buildAssistantResponse(query);
    let response = { ...localResponse, mode: "local" };
    const status = await refreshAssistantStatus();
    if (status.configured) {
      try {
        response = await requestAssistantApi(query, localResponse);
      } catch (error) {
        response = {
          ...localResponse,
          mode: "api_fallback",
          note: `API 暂时不可用，已自动回退本地检索：${error.message || "请求失败"}`
        };
      }
    }
    learning.assistantMessages = [
      ...(learning.assistantMessages || []),
      { role: "assistant", ...response }
    ].slice(-20);
    saveLearning();
  } catch (error) {
    learning.assistantMessages = [
      ...(learning.assistantMessages || []),
      {
        role: "assistant",
        title: "检索失败",
        text: error.message || "请稍后重试",
        bullets: [],
        conclusion: "",
        sources: []
      }
    ].slice(-20);
  } finally {
    if (send) send.disabled = false;
    renderAssistantMessages();
  }
}

function renderNavigation() {
  nav.innerHTML = views
    .map(
      ([id, label]) =>
        `<button class="nav-button ${view === id ? "active" : ""}" type="button" data-view="${id}">${label}</button>`
    )
    .join("");
}

function pageHeading(eyebrow, title, lede) {
  return `
    <section class="page-heading">
      <div>
        <p class="eyebrow">${escapeHtml(eyebrow)}</p>
        <h1>${escapeHtml(title)}</h1>
        <p class="lede">${escapeHtml(lede)}</p>
      </div>
      <div class="stat-row">
        <div class="stat-pill"><strong>${topics.filter((item) => item.priority === "A").length}</strong><span>A 级必会</span></div>
        <div class="stat-pill"><strong>${dueCount()}</strong><span>待复习卡</span></div>
        <div class="stat-pill"><strong>${questions.length}</strong><span>道练习</span></div>
      </div>
    </section>`;
}

function allKeywordCounts() {
  const counts = new Map();
  topics.forEach((topic) => {
    [...new Set([...topic.keywords, topic.title])].forEach((keyword) => {
      counts.set(keyword, (counts.get(keyword) || 0) + 1);
    });
  });
  return [...counts.entries()]
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], "zh-CN"))
    .map(([word]) => word);
}

const suggestionWords = allKeywordCounts().slice(0, 34);

function topicMatches(topic) {
  const haystack = [
    topic.title,
    topic.chapter,
    ...topic.keywords,
    ...topic.summary,
    topic.pitfall
  ]
    .join(" ")
    .toLowerCase();
  const tokens = ui.query
    .toLowerCase()
    .trim()
    .split(/\s+/)
    .filter(Boolean);

  const queryMatches = tokens.every((token) => haystack.includes(token));
  const keywordMatches = [...ui.selectedKeywords].every((keyword) =>
    topic.keywords.includes(keyword) || topic.title.includes(keyword)
  );
  const chapterMatches = ui.chapter === "all" || topic.chapter === ui.chapter;
  const priorityMatches = ui.priority === "ALL" || topic.priority === ui.priority;
  return queryMatches && keywordMatches && chapterMatches && priorityMatches;
}

function recentSearchChips() {
  const words = [...new Set([...learning.searches, ...suggestionWords])].slice(0, 25);
  return words
    .map(
      (word) =>
        `<button class="keyword-chip ${ui.selectedKeywords.has(word) ? "selected" : ""}" type="button" data-keyword="${escapeHtml(word)}">${escapeHtml(word)}</button>`
    )
    .join("");
}

function searchScopeSwitch() {
  return `
    <div class="search-scope-switch" role="tablist" aria-label="搜索范围">
      <button class="${ui.scope === "topic" ? "active" : ""}" type="button" data-search-scope="topic">
        <strong>重点考点</strong><span>按录音划的范围筛选</span>
      </button>
      <button class="${ui.scope === "book" ? "active" : ""}" type="button" data-search-scope="book">
        <strong>全书关键词索引</strong><span>OCR 检索教材全部 ${pdfDocumentTotal} 页</span>
      </button>
    </div>`;
}

function bookKeywordCloud(index) {
  const cloud = document.querySelector("#book-keyword-cloud");
  if (!cloud) return;
  cloud.innerHTML = index.keywords
    .slice(0, 80)
    .map(
      (item) =>
        `<button class="keyword-chip" type="button" data-book-keyword="${escapeHtml(item.word)}">${escapeHtml(item.word)}<small>${item.count}</small></button>`
    )
    .join("");
}

function renderBookSearch() {
  const request = ++bookSearchRequest;
  app.innerHTML = `
    ${pageHeading(
      "整书逐页检索",
      "全书关键词索引",
      "这里不限定录音重点。输入教材中的任意术语、材料名称、公式名或句子，平台会检索 378 页 OCR 文本并给出原书页码。"
    )}
    ${searchScopeSwitch()}
    <section class="book-index-panel">
      <div class="book-index-search-wrap">
        <label for="search-input">搜索整本教材</label>
        <div class="book-index-search">
          <input id="search-input" type="search" value="${escapeHtml(ui.query)}" placeholder="例如：回复、临界分切应力、Fe3C、玻璃化温度" autocomplete="off" />
          ${ui.query ? `<button type="button" data-action="clear-query" aria-label="清空搜索">×</button>` : ""}
          <button class="primary-button" type="button" data-action="run-book-search">检索全书</button>
        </div>
        <p>空格分隔多个词时会按“同时包含”查找。OCR 对公式上下标、图形标注和生僻字可能识别不准，命中后请以内嵌原页为准。</p>
      </div>
      <div class="book-index-meta">
        <div><strong id="book-index-page-count">${pdfDocumentTotal}</strong><span>页 OCR 文本</span></div>
        <div><strong>任意位置</strong><span>不限重点范围</span></div>
        <div><strong>点击直达</strong><span>打开内嵌教材页</span></div>
      </div>
      <div class="book-index-keywords">
        <span>全书高频索引词</span>
        <div class="keyword-cloud" id="book-keyword-cloud"><i>正在载入索引词…</i></div>
      </div>
      <div class="book-search-results" id="book-search-results">
        <div class="book-index-loading">正在读取全书索引…</div>
      </div>
    </section>`;

  loadBookIndex()
    .then((index) => {
      if (request !== bookSearchRequest || ui.scope !== "book") return;
      bookKeywordCloud(index);
      const count = document.querySelector("#book-index-page-count");
      if (count) count.textContent = String(index.pageCount);
      runBookSearch(index);
    })
    .catch((error) => {
      const results = document.querySelector("#book-search-results");
      if (results) {
        results.innerHTML = `<div class="empty-state"><strong>全书索引暂不可用</strong><br>${escapeHtml(error.message)}</div>`;
      }
    });
}

function runBookSearch(index) {
  const query = ui.query.trim();
  const resultsRoot = document.querySelector("#book-search-results");
  if (!resultsRoot) return;
  if (!query) {
    resultsRoot.innerHTML = `
      <div class="book-search-guide">
        <article><span>01</span><h3>输入书中任意关键词</h3><p>不要求属于 A/B/C 重点，也不要求已经出现在考点卡片里。</p></article>
        <article><span>02</span><h3>同时用多个词缩小范围</h3><p>例如“再结晶 临界变形度”只显示同时包含两个词的页面。</p></article>
        <article><span>03</span><h3>看命中片段再打开原页</h3><p>搜索片段用于定位，图表和公式仍以平台内渲染的教材页为准。</p></article>
      </div>`;
    return;
  }

  const run = (resolvedIndex) => {
    const results = searchBookPages(resolvedIndex, query);
    const visible = results.slice(0, bookVisibleCount);
    const queryTerms = splitBookQuery(query);
    const termAnnotations = queryTerms
      .map((term) => {
        const pages = results.filter((result) =>
          result.matches.some((match) => compactBookText(match.term) === compactBookText(term) && match.count > 0)
        ).length;
        return `<mark><strong>${escapeHtml(term)}</strong><small>${pages} 页命中</small></mark>`;
      })
      .join("");
    resultsRoot.innerHTML = results.length
      ? `
        <div class="book-result-head"><strong>找到 ${results.length} 页</strong><span>按命中次数与页码排序</span></div>
        <div class="search-term-annotations"><span>检索词标注</span>${termAnnotations}</div>
        <div class="book-result-list">
          ${visible
            .map(
              (result) => `
              <button class="book-result" type="button" data-book-result-page="${result.page}">
                <span class="book-result-page"><strong>${result.page > 10 ? `p.${bookPageForPdfPage(result.page)}` : `前置页`}</strong><small>PDF ${result.page}</small></span>
                <span class="book-result-copy">
                  <span class="book-result-match-tags">${result.matches
                    .filter((match) => match.count > 0)
                    .map(
                      (match) =>
                        `<mark>${escapeHtml(match.term)}<small>×${match.count}</small></mark>`
                    )
                    .join("")}</span>
                  <span class="book-result-snippet">${highlightBookSnippet(result.snippet, query)}</span>
                  <span class="book-result-action">在内嵌阅读器打开第 ${result.page} 页 →</span>
                </span>
              </button>`
            )
            .join("")}
        </div>
        ${
          results.length > visible.length
            ? `<button class="secondary-button book-show-more" type="button" data-book-more>再显示 30 页（还剩 ${results.length - visible.length} 页）</button>`
            : ""
        }`
      : `<div class="empty-state"><strong>这组词没有命中</strong><br>可以减少一个词、换用近义术语，或按原书写法输入英文缩写与化学式，例如 BCC、Fe3C、Fick。</div>`;
  };

  if (index) run(index);
  else loadBookIndex().then(run);
}

function renderSearch() {
  if (ui.scope === "book") {
    renderBookSearch();
    return;
  }
  const matches = topics
    .filter(topicMatches)
    .sort(
      (a, b) =>
        priorityOrder[a.priority] - priorityOrder[b.priority] ||
        chapterOrder.indexOf(a.chapter) - chapterOrder.indexOf(b.chapter)
    );
  const activeTerms = [
    ...ui.selectedKeywords,
    ...ui.query.toLowerCase().split(/\s+/).filter(Boolean)
  ].filter((term, index, list) => list.indexOf(term) === index);

  const cards = matches.length
    ? matches
        .map(
          (topic) => `
          <button class="topic-card" type="button" data-topic="${topic.id}">
            <div class="card-topline">
              <span class="chapter-label">${escapeHtml(topic.chapter)}</span>
              <span class="priority ${topic.priority}">${topic.priority}</span>
            </div>
            <h3>${escapeHtml(topic.title)}</h3>
            ${
              activeTerms.length
                ? `<div class="topic-term-hits">${activeTerms
                    .filter((term) =>
                      [topic.title, topic.chapter, ...topic.keywords, ...topic.summary, topic.pitfall]
                        .join(" ")
                        .toLowerCase()
                        .includes(term.toLowerCase())
                    )
                    .map((term) => `<mark>${escapeHtml(term)}</mark>`)
                    .join("")}</div>`
                : ""
            }
            <p>${escapeHtml(topic.summary[0])}</p>
            <div class="card-footer">
              <span>${formatTime(topic.audioTime)} 录音 · 掌握 ${overallMastery(topic.id)}%</span>
              ${
                topic.bookPage
                  ? `<span class="page-badge">教材 p.${topic.bookPage}</span>`
                  : `<span class="page-badge unmapped">教材未单列</span>`
              }
            </div>
          </button>`
        )
        .join("")
    : `<div class="empty-state">没有匹配的考点。删掉一个已选关键词，或把章节/优先级改回“全部”。</div>`;

  app.innerHTML = `
    ${pageHeading(
      "先选关键词，再定位原文",
      "从课堂重点查到书页",
      "关键词来自 56 分钟录音与已有重点整理。点选关键词缩小范围，再打开考点卡片；教材跳转会同时显示印刷页和 PDF 物理页。"
    )}
    ${searchScopeSwitch()}
    <div class="search-layout">
      <aside class="panel search-panel">
        <div class="search-box">
          <label for="search-input">搜索概念、术语或一句话</label>
          <input id="search-input" type="search" value="${escapeHtml(ui.query)}" placeholder="例如：柯氏气团、2.11、再结晶" autocomplete="off" />
          ${ui.query ? `<button class="clear-search" type="button" data-action="clear-query" aria-label="清空搜索">×</button>` : ""}
        </div>
        <div class="selected-keywords" aria-label="已选关键词">
          ${
            ui.selectedKeywords.size
              ? [...ui.selectedKeywords]
                  .map(
                    (word) =>
                      `<button class="keyword-chip selected" type="button" data-keyword="${escapeHtml(word)}" title="点击移除">${escapeHtml(word)} ×</button>`
                  )
                  .join("")
              : `<span class="audio-note">还没有选定关键词，可连续点选多个。</span>`
          }
        </div>
        <p class="suggestion-title">常用关键词 / 最近搜索</p>
        <div class="keyword-cloud">${recentSearchChips()}</div>
        <p class="suggestion-title">限定章节</p>
        <select class="filter-select" id="chapter-filter" aria-label="限定章节">
          <option value="all">全部章节</option>
          ${chapterOrder.map((chapter) => `<option value="${escapeHtml(chapter)}" ${ui.chapter === chapter ? "selected" : ""}>${escapeHtml(chapter)}</option>`).join("")}
        </select>
        <p class="suggestion-title">考试优先级</p>
        <div class="filter-buttons">
          ${["ALL", "A", "B", "C"]
            .map(
              (priority) =>
                `<button class="filter-chip ${ui.priority === priority ? "active" : ""}" type="button" data-priority="${priority}">${priority === "ALL" ? "全部" : priority + "级"}</button>`
            )
            .join("")}
        </div>
        <p class="search-note">页码映射已分章核验：前五章通常为“印刷页 + 10”，第六至八章为“印刷页 + 8”。未确认知识点不会硬配页码。</p>
      </aside>
      <section class="result-area">
        <div class="result-toolbar">
          <strong>匹配到 ${matches.length} 个考点</strong>
          <span>点击卡片选择，再跳书页</span>
        </div>
        <div class="topic-grid">${cards}</div>
      </section>
    </div>`;
}

function openFigureModal(source, caption, bookPage) {
  modalRoot.innerHTML = `
    <div class="figure-dialog" data-dialog-background>
      <article class="figure-dialog-card" role="dialog" aria-modal="true" aria-labelledby="figure-dialog-title">
        <header>
          <div>
            <p class="eyebrow">教材原始扫描截图</p>
            <h2 id="figure-dialog-title">${escapeHtml(caption)}</h2>
          </div>
          <button class="icon-button" type="button" data-action="close-dialog" aria-label="关闭大图">×</button>
        </header>
        <div class="figure-dialog-image">
          <img src="${source}" alt="${escapeHtml(caption)}" />
        </div>
        <footer>
          <span>图片来自扫描教材，未重新绘制；可滚动查看完整原图。</span>
          <a class="secondary-button" href="${sourceLinks.book}#page=${pdfPageForBookPage(bookPage)}" target="_blank" rel="noopener">打开教材 p.${bookPage}</a>
        </footer>
      </article>
    </div>`;
  document.body.style.overflow = "hidden";
  modalRoot.querySelector("[data-action='close-dialog']").focus();
}

function openTopic(topicId) {
  const topic = topicById(topicId);
  if (!topic) return;
  const chapter = chapterNumber(topic);
  const lectureLink = chapter && sourceLinks.lectures[chapter] ? sourceLinks.lectures[chapter] : "";
  const isFavorite = learning.favorites.includes(topic.id);
  previewTopic = topic;
  previewPage = topic.bookPage ? pdfPageForBookPage(topic.bookPage) : 1;

  modalRoot.innerHTML = `
    <div class="topic-dialog" data-dialog-background>
      <article class="dialog-card" role="dialog" aria-modal="true" aria-labelledby="topic-title">
        <div class="dialog-header">
          <div>
            <p class="eyebrow">${escapeHtml(topic.chapter)} · ${topic.priority} 级重点</p>
            <h2 id="topic-title">${escapeHtml(topic.title)}</h2>
            <div class="source-strip">
              <span>录音 ${formatTime(topic.audioTime)}</span>
              ${topic.bookPage ? `<span>教材印刷页 p.${topic.bookPage}${topic.bookEnd ? `–${topic.bookEnd}` : ""}</span>` : `<span>第3版目录未单列</span>`}
              <span>${topic.keywords.slice(0, 5).map(escapeHtml).join(" · ")}</span>
            </div>
          </div>
          <button class="icon-button" type="button" data-action="close-dialog" aria-label="关闭">×</button>
        </div>
        <div class="topic-detail-grid">
          <div class="topic-detail-copy">
            <h3>老师串讲要点</h3>
            <ol class="detail-list">
              ${topic.summary.map((point) => `<li>${escapeHtml(point)}</li>`).join("")}
            </ol>
            <div class="pitfall-box">
              <strong>易错提醒</strong>
              ${escapeHtml(topic.pitfall)}
            </div>
            <div class="dialog-actions">
              <a class="secondary-button" href="${sourceLinks.highlights}#page=${topic.audioPage}" target="_blank" rel="noopener">看录音整理 p.${topic.audioPage}</a>
              ${
                lectureLink
                  ? `<a class="secondary-button" href="${lectureLink}" target="_blank" rel="noopener">打开第 ${chapter} 章讲稿</a>`
                  : ""
              }
              <button class="secondary-button" type="button" data-favorite="${topic.id}">${isFavorite ? "已收藏" : "收藏考点"}</button>
            </div>
            <p class="audio-note" style="margin-top:18px">原始课堂录音 · 点击“回听此处”会从约 ${formatTime(topic.audioTime)} 开始播放。</p>
            <div class="dialog-actions" style="margin-top:8px">
              <button class="secondary-button" type="button" data-play-time="${topic.audioTime}">回听此处 · ${formatTime(topic.audioTime)}</button>
            </div>
            <audio class="audio-player" id="topic-audio" controls preload="metadata" src="${sourceLinks.audio}"></audio>
          </div>
          <section class="embedded-reader" aria-label="教材内嵌预览">
            ${
              topic.bookPage
                ? `
                <div class="embedded-reader-head">
                  <div>
                    <strong>教材内嵌预览</strong>
                    <span id="preview-page-label">${pageDisplayLabel(previewPage)} · PDF ${previewPage}</span>
                  </div>
                  <div class="mini-tools">
                    <button type="button" data-preview-action="prev" aria-label="上一页">‹</button>
                    <button type="button" data-preview-action="next" aria-label="下一页">›</button>
                    <button class="reader-open-button" type="button" data-open-reader>全屏阅读</button>
                  </div>
                </div>
                <div class="embedded-book-stage" id="topic-book-stage">
                  <canvas id="topic-book-canvas" aria-label="教材第 ${topic.bookPage} 页"></canvas>
                  <div class="book-loading" id="topic-book-loading">
                    <strong>正在读取教材页</strong>
                    <span>首次打开大文件会稍慢，之后翻页会直接复用。</span>
                  </div>
                </div>
                <div class="embedded-reader-foot">
                  <span>目前定位：教材 p.${topic.bookPage}（PDF 第 ${previewPage} 页）</span>
                  <a href="${sourceLinks.book}#page=${previewPage}" target="_blank" rel="noopener">用原始 PDF 打开</a>
                </div>`
                : `
                <div class="embedded-reader-empty">
                  <strong>这一考点在第 3 版教材中没有独立页</strong>
                  <p>平台不会为了“能跳页”而硬配一个相近页码。请查看录音整理或“固态相变”补充卡片。</p>
                  <button class="secondary-button" type="button" data-open-reader>直接打开教材阅读器</button>
                </div>`
            }
          </section>
        </div>
      </article>
    </div>`;
  document.body.style.overflow = "hidden";
  modalRoot.querySelector("[data-action='close-dialog']").focus();
  if (topic.bookPage) renderTopicPreview();
}

function closeTopic() {
  previewRenderToken += 1;
  cancelRenderTask("preview");
  previewTopic = null;
  modalRoot.innerHTML = "";
  document.body.style.overflow = "";
}

function updatePreviewControls() {
  if (!previewTopic) return;
  const label = modalRoot.querySelector("#preview-page-label");
  if (label) label.textContent = `${pageDisplayLabel(previewPage)} · PDF ${previewPage}`;
  const foot = modalRoot.querySelector(".embedded-reader-foot span");
  if (foot && previewTopic.bookPage) {
    foot.textContent = `目前定位：教材 p.${Math.max(1, bookPageForPdfPage(previewPage))}（PDF 第 ${previewPage} 页）`;
  }
}

async function renderTopicPreview() {
  if (!previewTopic?.bookPage) return;
  previewPage = clampPage(previewPage);
  updatePreviewControls();
  const token = ++previewRenderToken;
  await renderPdfPage({
    canvas: modalRoot.querySelector("#topic-book-canvas"),
    stage: modalRoot.querySelector("#topic-book-stage"),
    pageNumber: previewPage,
    zoom: 1,
    kind: "preview",
    token,
    loading: modalRoot.querySelector("#topic-book-loading")
  });
}

function readerCatalogMarkup() {
  const chapters = new Map();
  topics
    .filter((topic) => topic.bookPage)
    .sort((a, b) => a.bookPage - b.bookPage)
    .forEach((topic) => {
      if (!chapters.has(topic.chapter)) chapters.set(topic.chapter, []);
      chapters.get(topic.chapter).push(topic);
    });
  return [...chapters.entries()]
    .map(
      ([chapter, items]) => `
      <div class="reader-catalog-group">
        <span>${escapeHtml(chapter)}</span>
        ${items
          .map(
            (topic) =>
              `<button class="${readerView.topicId === topic.id ? "active" : ""}" type="button" data-reader-topic="${topic.id}">
                <span>${escapeHtml(topic.title)}</span><small>p.${topic.bookPage}</small>
              </button>`
          )
          .join("")}
      </div>`
    )
    .join("");
}

function readerTopicOptions() {
  return topics
    .filter((topic) => topic.bookPage)
    .sort((a, b) => a.bookPage - b.bookPage)
    .map(
      (topic) =>
        `<option value="${topic.id}" ${readerView.topicId === topic.id ? "selected" : ""}>${escapeHtml(topic.title)} · p.${topic.bookPage}</option>`
    )
    .join("");
}

function renderReader() {
  readerView.page = clampPage(readerView.page);
  app.innerHTML = `
    ${pageHeading(
      "平台内嵌全本阅读",
      "教材阅读器",
      "点击左侧考点直接定位；支持连续翻页、输入页码、缩放和适合宽度。教材在平台内渲染，原始 PDF 仅作为备用打开方式。"
    )}
    <section class="reader-workspace">
      <aside class="reader-catalog">
        <div class="reader-catalog-head">
          <div><strong>教材考点目录</strong><span>书页已按扫描版校验</span></div>
          <button type="button" data-reader-action="catalog-close" aria-label="收起目录">×</button>
        </div>
        <div class="reader-index-search">
          <input id="reader-index-query" type="search" placeholder="搜索全书关键词…" autocomplete="off" aria-label="在整本教材中搜索关键词" />
          <div id="reader-index-results"></div>
        </div>
        <div class="reader-catalog-scroll">${readerCatalogMarkup()}</div>
      </aside>
      <div class="reader-main">
        <div class="reader-toolbar">
          <div class="reader-tool-group">
            <button type="button" data-reader-action="catalog-toggle" class="mobile-catalog-button">考点</button>
            <button type="button" data-reader-action="prev" aria-label="上一页">‹</button>
            <button type="button" data-reader-action="next" aria-label="下一页">›</button>
          </div>
          <label class="reader-page-control">
            <span>PDF</span>
            <input id="reader-page-input" type="number" min="1" max="${pdfDocumentTotal}" value="${readerView.page}" inputmode="numeric" aria-label="PDF 页码" />
            <span>/ <b id="reader-total-pages">${pdfDocumentTotal}</b></span>
          </label>
          <div class="reader-tool-group reader-zoom-tools">
            <button type="button" data-reader-action="zoom-out" aria-label="缩小">−</button>
            <span id="reader-zoom-label">${Math.round(readerView.zoom * 100)}%</span>
            <button type="button" data-reader-action="zoom-in" aria-label="放大">+</button>
            <button type="button" data-reader-action="fit">适合宽度</button>
          </div>
          <select class="reader-topic-select" id="reader-topic-select" aria-label="选择考点并跳页">
            <option value="">跳到考点…</option>
            ${readerTopicOptions()}
          </select>
        </div>
        <div class="reader-stage" id="reader-stage" tabindex="0">
          <div class="reader-page-paper">
            <canvas id="reader-book-canvas" aria-label="教材 PDF 页面"></canvas>
            <div class="book-loading" id="reader-book-loading">
              <strong>正在打开教材</strong>
              <span>首次载入会读取 PDF 目录与大页面，请稍候。</span>
            </div>
          </div>
        </div>
        <div class="reader-statusbar">
          <span id="reader-page-label">${pageDisplayLabel(readerView.page)} · PDF 第 ${readerView.page} 页</span>
          <span>← → 翻页 · 页码输入后按回车</span>
          <a href="${sourceLinks.book}#page=${readerView.page}" target="_blank" rel="noopener">打开原始 PDF</a>
        </div>
      </div>
    </section>`;
  renderReaderCanvas();
}

async function searchReaderInline(query) {
  const root = document.querySelector("#reader-index-results");
  if (!root) return;
  const request = ++readerInlineRequest;
  if (!query.trim()) {
    root.innerHTML = "";
    return;
  }
  root.innerHTML = `<span class="reader-index-loading">检索全书中…</span>`;
  try {
    const index = await loadBookIndex();
    if (request !== readerInlineRequest || !document.body.contains(root)) return;
    const results = searchBookPages(index, query).slice(0, 12);
    root.innerHTML = results.length
      ? results
          .map(
            (result) =>
              `<button type="button" data-reader-search-page="${result.page}" data-reader-search-topic="${topicForBookPage(result.page)?.id || ""}">
                <strong>${result.page > 10 ? `p.${bookPageForPdfPage(result.page)}` : `PDF ${result.page}`}</strong>
                <span>${escapeHtml(result.snippet.replace(/^…|…$/g, "").slice(0, 34))}…</span>
              </button>`
          )
          .join("")
      : `<span class="reader-index-loading">没有命中，试试减少一个词。</span>`;
  } catch (error) {
    if (request === readerInlineRequest && root) root.innerHTML = `<span class="reader-index-loading">${escapeHtml(error.message)}</span>`;
  }
}

async function renderReaderCanvas() {
  const token = ++readerRenderToken;
  const stage = document.querySelector("#reader-stage");
  const canvas = document.querySelector("#reader-book-canvas");
  const loading = document.querySelector("#reader-book-loading");
  if (!stage || !canvas) return;
  try {
    let totalPages = 378;
    if (!useBookPageImages()) {
      const document = await ensureBookDocument();
      totalPages = document.numPages;
    }
    if (token !== readerRenderToken) return;
    pdfDocumentTotal = totalPages;
    const total = document.querySelector("#reader-total-pages");
    const input = document.querySelector("#reader-page-input");
    if (total) total.textContent = String(totalPages);
    if (input) {
      input.max = String(totalPages);
      input.value = String(readerView.page);
    }
  } catch {
    // 下方通用渲染函数会展示具体错误。
  }
  await renderPdfPage({
    canvas,
    stage,
    pageNumber: readerView.page,
    zoom: readerView.zoom,
    kind: "reader",
    token,
    loading
  });
  if (token !== readerRenderToken) return;
  const label = document.querySelector("#reader-page-label");
  if (label) label.textContent = `${pageDisplayLabel(readerView.page)} · PDF 第 ${readerView.page} 页`;
  const original = document.querySelector(".reader-statusbar a");
  if (original) original.href = `${sourceLinks.book}#page=${readerView.page}`;
}

function setReaderPage(page, topicId = "") {
  readerView.page = clampPage(page);
  readerView.topicId = topicId;
  learning.lastBookPage = readerView.page;
  saveLearning();
  renderReader();
  requestAnimationFrame(() => document.querySelector("#reader-stage")?.scrollTo({ top: 0 }));
}

function openReaderAt(page, topicId = "") {
  readerView.page = clampPage(page);
  readerView.zoom = 1;
  readerView.topicId = topicId;
  learning.lastBookPage = readerView.page;
  saveLearning();
  closeTopic();
  if (view === "reader") renderReader();
  else location.hash = "reader";
}

function chapterNumberFromLabel(label = "") {
  const match = label.match(/第\s*([1-9])\s*章/);
  return match ? Number(match[1]) : 0;
}

function chapterStudyStats(chapterNumber) {
  const chapterQuestions = questions.filter(
    (question) => chapterNumberFromLabel(topicById(question.topic)?.chapter) === chapterNumber
  );
  const chapterExercises = exerciseQuestions.filter((question) => question.chapter === chapterNumber);
  const chapterCards = memoryCards.filter(
    (card) => chapterNumberFromLabel(topicById(card.topic)?.chapter) === chapterNumber
  );
  const correctQuestions = chapterQuestions.filter((question) => learning.quiz[question.id]?.correct).length;
  const doneExercises = chapterExercises.filter((question) => (learning.exerciseDone || []).includes(question.id)).length;
  const memoryAverage = chapterCards.length
    ? chapterCards.reduce(
        (sum, card) => sum + Math.min(learning.memory[card.id]?.box || 0, 5) / 5,
        0
      ) / chapterCards.length
    : 0;

  const parts = [];
  if (chapterQuestions.length) parts.push({ weight: 0.5, value: correctQuestions / chapterQuestions.length });
  if (chapterExercises.length) parts.push({ weight: 0.35, value: doneExercises / chapterExercises.length });
  if (chapterCards.length) parts.push({ weight: 0.15, value: memoryAverage });
  const weightSum = parts.reduce((sum, part) => sum + part.weight, 0);
  const percent = weightSum
    ? Math.round((parts.reduce((sum, part) => sum + part.weight * part.value, 0) / weightSum) * 100)
    : 0;
  return {
    percent,
    total: chapterQuestions.length + chapterExercises.length,
    done: correctQuestions + doneExercises,
    questions: chapterQuestions.length,
    correctQuestions,
    exercises: chapterExercises.length,
    doneExercises,
    cards: chapterCards.length
  };
}

function syllabusModeSwitch() {
  return `
    <div class="search-scope-switch syllabus-mode-switch" role="tablist" aria-label="重点串讲视图">
      <button class="${syllabusMode === "points" ? "active" : ""}" type="button" data-syllabus-mode="points">
        <strong>已确定考点</strong><span>名词 · 概念 · 公式 · 图解</span>
      </button>
      <button class="${syllabusMode === "audit" ? "active" : ""}" type="button" data-syllabus-mode="audit">
        <strong>录音覆盖审计</strong><span>九章归属与证据</span>
      </button>
    </div>`;
}

function renderNewRecordingSection() {
  return `
    <section class="new-recording-highlights panel" id="new-recording-highlights">
      <header class="new-recording-head">
        <div>
          <p class="eyebrow">新增录音 · 已完整转写</p>
          <h2>${escapeHtml(newRecording.source)} · ${escapeHtml(newRecording.chapterRange)} · ${newRecording.duration}</h2>
          <p>${escapeHtml(newRecording.note)}</p>
        </div>
        <a href="${newRecording.transcript}" target="_blank" rel="noopener">查看校正转写稿</a>
      </header>
      <audio class="new-recording-audio" id="keypoints-audio" controls preload="metadata" src="${newRecording.audio}"></audio>
      <div class="new-recording-grid">
        ${newRecordingUnits
          .map(
            (unit, index) => `
            <article class="new-recording-card">
              <header>
                <span class="new-recording-index">${String(index + 1).padStart(2, "0")}</span>
                <div><small>${escapeHtml(unit.chapterLabel)} · ${escapeHtml(unit.timeLabel)} · ${escapeHtml(unit.level)}</small><h3>${escapeHtml(unit.title)}</h3></div>
              </header>
              <ul>${unit.requirements.map((item) => `<li>${escapeHtml(item)}</li>`).join("")}</ul>
              <div class="new-recording-tags">${unit.tags.map((tag) => `<span>${escapeHtml(tag)}</span>`).join("")}</div>
              <footer>
                <button type="button" data-keypoints-jump="${unit.time}">从 ${escapeHtml(unit.timeLabel.split("–")[0])} 回听</button>
                <button type="button" data-topic="${unit.linkTopic}">打开相关考点</button>
                <button type="button" data-open-book-page="${pdfPageForBookPage(unit.bookPage)}">教材 p.${unit.bookPage}</button>
              </footer>
            </article>`
          )
          .join("")}
      </div>
    </section>`;
}

function renderConfirmedSyllabus() {
  const coreCount = confirmedUnits.filter((unit) => ["核心必会", "最高优先级"].includes(unit.level)).length;
  app.innerHTML = `
    ${pageHeading(
      "自整理 · 只收已确认依据",
      "重点串讲：关键名词、概念、公式与图",
      "将录音明确要求、课后原题、试卷交叉和扫描教材核对后重新组织。这里不是逐字稿，也不收录没有依据的猜测题；高分子保留为“一般了解”，形核注明来自作业而非本次主录音连续串讲。"
    )}
    ${syllabusModeSwitch()}
    ${renderNewRecordingSection()}
    <section class="confirmed-summary panel">
      <div><strong>${confirmedUnits.length}</strong><span>组已确认考点</span></div>
      <div><strong>${coreCount}</strong><span>核心必会模块</span></div>
      <div><strong>${confirmedUnits.reduce((sum, unit) => sum + unit.formulas.length, 0)}</strong><span>个必会公式 / 关系</span></div>
      <div><strong>${confirmedUnits.length}</strong><span>张原创考点示意图</span></div>
      <p><strong>证据优先级：</strong>录音明确要求 ＞ 课后原题 ＞ 试卷交叉与教材核对。证据强度只表示“已确认范围”，不等于命题概率押题。</p>
    </section>
    <nav class="confirmed-unit-nav" aria-label="已确定考点导航">
      ${confirmedUnits
        .map(
          (unit, index) => `
          <button type="button" data-scroll-confirmed="${unit.id}">
            <span>${String(index + 1).padStart(2, "0")}</span>
            <div><small>第 ${unit.chapter} 章</small><strong>${escapeHtml(unit.title)}</strong></div>
            <em class="${unit.level === "核心必会" || unit.level === "最高优先级" ? "core" : "basic"}">${escapeHtml(unit.level)}</em>
          </button>`
        )
        .join("")}
      <button type="button" data-scroll-new-recording>
        <span>新</span>
        <div><small>新增录音 · 第6–8章</small><strong>材科基重点 · 6:37</strong></div>
        <em class="core">4 组</em>
      </button>
      <button type="button" data-scroll-bili-supplement>
        <span>+</span>
        <div><small>外部补充</small><strong>B站速成课补充知识点</strong></div>
        <em class="basic">4 组</em>
      </button>
    </nav>
    <section class="confirmed-unit-list">
      ${confirmedUnits
        .map(
          (unit, index) => `
          <article class="confirmed-unit ${unit.level === "最高优先级" ? "top" : unit.level === "核心必会" ? "core" : "basic"}" id="confirmed-${unit.id}">
            <header class="confirmed-unit-head">
              <div class="confirmed-unit-number"><small>UNIT</small><strong>${String(index + 1).padStart(2, "0")}</strong></div>
              <div class="confirmed-unit-title">
                <div class="confirmed-unit-meta"><span>第 ${unit.chapter} 章</span><b>${escapeHtml(unit.level)}</b></div>
                <h2>${escapeHtml(unit.title)}</h2>
                <div class="confirmed-evidence">${unit.evidence.map((item) => `<span>${escapeHtml(item)}</span>`).join("")}</div>
              </div>
            </header>
            <div class="confirmed-unit-grid">
              <section class="confirmed-block nouns">
                <h3>关键名词</h3>
                <dl>${unit.nouns.map(([term, definition]) => `<div><dt>${escapeHtml(term)}</dt><dd>${escapeHtml(definition)}</dd></div>`).join("")}</dl>
              </section>
              <section class="confirmed-block concepts">
                <h3>概念链</h3>
                <ol>${unit.concepts.map((item) => `<li>${escapeHtml(item)}</li>`).join("")}</ol>
              </section>
              <section class="confirmed-block formulas">
                <h3>必会公式与关系</h3>
                <div class="formula-list">${unit.formulas
                  .map(
                    ([name, formula, note]) => `
                    <div class="formula-card">
                      <span>${escapeHtml(name)}</span>
                      <strong class="formula-latex">${katex.renderToString(formula, {
                        displayMode: true,
                        throwOnError: false,
                        strict: "ignore"
                      })}</strong>
                      <small>${escapeHtml(note)}</small>
                    </div>`
                  )
                  .join("")}</div>
              </section>
              <section class="confirmed-block diagram">
                <h3>考点图解</h3>
                <figure>
                  <button class="book-figure-button" type="button" data-open-figure="${unit.diagram.src}" data-figure-caption="${escapeHtml(unit.diagram.caption)}" data-figure-page="${unit.bookPage}">
                    <img src="${unit.diagram.src}" alt="${escapeHtml(unit.diagram.caption)}" loading="lazy" />
                    <span>点击放大教材原图</span>
                  </button>
                  <figcaption>${escapeHtml(unit.diagram.caption)}</figcaption>
                </figure>
              </section>
              <section class="confirmed-block pitfalls">
                <h3>最容易丢分</h3>
                <ul>${unit.pitfalls.map((item) => `<li>${escapeHtml(item)}</li>`).join("")}</ul>
              </section>
            </div>
            <footer class="confirmed-unit-actions">
              <button type="button" data-open-book-page="${pdfPageForBookPage(unit.bookPage)}" data-open-book-topic="${topicForBookPage(pdfPageForBookPage(unit.bookPage))?.id || ""}">回到教材 p.${unit.bookPage}</button>
              ${unit.action === "models" ? `<button type="button" data-go-crystal-model>打开晶体结构 3D 模型</button>` : ""}
            </footer>
          </article>`
        )
        .join("")}
    </section>
    <section class="supplement-section" id="bilibili-supplement">
      <header class="supplement-course-head panel">
        <div>
          <p class="eyebrow">外部速成课补充 · 与已确认考点分层</p>
          <h2>B站：${escapeHtml(bilibiliCourse.owner)}《材料科学基础》速成课</h2>
          <p>${escapeHtml(bilibiliCourse.note)}</p>
        </div>
        <a href="${bilibiliCourse.url}" target="_blank" rel="noopener">打开 B 站原课程 · ${bilibiliCourse.bvid}</a>
      </header>
      <div class="bili-part-list">
        ${bilibiliCourse.parts
          .map(
            (part) =>
              `<a href="${bilibiliCourse.url}?p=${part.page}" target="_blank" rel="noopener"><span>${String(part.page).padStart(2, "0")}</span><strong>${escapeHtml(part.title)}</strong><small>${part.duration}</small></a>`
          )
          .join("")}
      </div>
      <div class="supplement-list">
        ${supplementUnits
          .map(
            (unit, index) => `
            <article class="supplement-unit panel" id="supplement-${unit.id}">
              <header>
                <span class="supplement-index">补 ${String(index + 1).padStart(2, "0")}</span>
                <div>
                  <small>第 ${unit.chapter} 章 · ${escapeHtml(unit.source)}</small>
                  <h2>${escapeHtml(unit.title)}</h2>
                </div>
              </header>
              <div class="supplement-grid">
                <section>
                  <h3>关键名词</h3>
                  <dl>${unit.nouns.map(([term, definition]) => `<div><dt>${escapeHtml(term)}</dt><dd>${escapeHtml(definition)}</dd></div>`).join("")}</dl>
                </section>
                <section>
                  <h3>理解主线</h3>
                  <ul>${unit.concepts.map((item) => `<li>${escapeHtml(item)}</li>`).join("")}</ul>
                </section>
                <section class="supplement-formulas">
                  <h3>公式与关系</h3>
                  <div class="formula-list">${unit.formulas
                    .map(
                      ([name, formula, note]) => `
                      <div class="formula-card">
                        <span>${escapeHtml(name)}</span>
                        <strong class="formula-latex">${katex.renderToString(formula, {
                          displayMode: true,
                          throwOnError: false,
                          strict: "ignore"
                        })}</strong>
                        <small>${escapeHtml(note)}</small>
                      </div>`
                    )
                    .join("")}</div>
                </section>
                <section class="supplement-diagram">
                  <h3>图解</h3>
                  <figure>
                    <button class="book-figure-button" type="button" data-open-figure="${unit.diagram.src}" data-figure-caption="${escapeHtml(unit.diagram.caption)}" data-figure-page="${unit.bookPage}">
                      <img src="${unit.diagram.src}" alt="${escapeHtml(unit.diagram.caption)}" loading="lazy" />
                      <span>点击放大教材原图</span>
                    </button>
                    <figcaption>${escapeHtml(unit.diagram.caption)}</figcaption>
                  </figure>
                </section>
                <section class="supplement-pitfalls">
                  <h3>提醒</h3>
                  <ul>${unit.pitfalls.map((item) => `<li>${escapeHtml(item)}</li>`).join("")}</ul>
                </section>
              </div>
              <footer>
                <a href="${bilibiliCourse.url}?p=${unit.biliPage}" target="_blank" rel="noopener">对应 B 站第 ${String(unit.biliPage).padStart(2, "0")} 部分</a>
                <button type="button" data-open-book-page="${pdfPageForBookPage(unit.bookPage)}" data-open-book-topic="${topicForBookPage(pdfPageForBookPage(unit.bookPage))?.id || ""}">打开教材 p.${unit.bookPage}</button>
              </footer>
            </article>`
          )
          .join("")}
      </div>
    </section>`;
}

function renderRecordingAudit() {
  const remember = [
    ["铁碳相图", "S 0.77%C / 727℃；C 4.3%C / 1148℃；E 2.11%C；P 0.0218%C。A₁=PSK，共晶=ECF。"],
    ["再结晶", "不是相变；前提是有冷变形储存能；驱动力是储存能；加热只提供热激活条件。"],
    ["扩散", "普遍驱动力是化学势梯度；柯肯达尔效应支持空位机制；晶界/位错/表面是短路。"],
    ["位错", "刃型 b⊥t，螺型 b∥t；攀移靠吸收或放出空位；柯氏气团钉扎形成屈服平台。"],
    ["强化", "固溶、细晶、第二相、加工硬化的共同核心都是阻碍位错运动。"],
    ["马氏体", "无扩散、切变共格、表面浮凸、惯习面、转变通常不完全；铁基马氏体为体心正方。"]
  ];
  const toSeconds = (label) => {
    const [minutes, seconds] = label.split(":").map(Number);
    return minutes * 60 + seconds;
  };
  const statsByChapter = new Map(
    recordingChapters.map((chapter) => [chapter.chapter, chapterStudyStats(chapter.chapter)])
  );

  app.innerHTML = `
    ${pageHeading(
      "56:15 原录音覆盖审计",
      "按扫描教材九章整理重点",
      "已对完整原录音生成 1031 段带时间戳转写，再按石德珂第三版扫描教材的九章归类。这里严格区分“这段录音明确展开”和“其他补充资料里的重点”。"
    )}
    ${syllabusModeSwitch()}
    <section class="recording-audit panel">
      <div class="recording-audit-copy">
        <p class="eyebrow">先看覆盖结论</p>
        <h2>${escapeHtml(recordingAudit.duration)} · ${recordingAudit.transcriptSegments} 段原录音转写</h2>
        <p>${escapeHtml(recordingAudit.conclusion)}</p>
      </div>
      <div class="recording-evidence">
        ${recordingAudit.evidence
          .map(
            (item) =>
              `<button type="button" data-recording-jump="${item.time}"><strong>${escapeHtml(item.label)}</strong><span>${escapeHtml(item.text)}</span></button>`
          )
          .join("")}
      </div>
      <audio id="recording-audit-audio" controls preload="metadata" src="${sourceLinks.audio}"></audio>
    </section>
    <nav class="recording-chapter-nav" aria-label="教材章节导航">
      ${recordingChapters
        .map(
          (chapter) => {
            const stats = statsByChapter.get(chapter.chapter);
            return `<button type="button" data-scroll-chapter="${chapter.chapter}">
              <strong>${chapter.chapter}</strong>
              <span>${escapeHtml(chapter.title)}<small>${stats.total ? `${stats.done}/${stats.total} · ${stats.percent}%` : "暂无练习"}</small></span>
            </button>`;
          }
        )
        .join("")}
    </nav>
    <section class="recording-chapter-list">
      ${recordingChapters
        .map(
          (chapter, index) => {
            const stats = statsByChapter.get(chapter.chapter);
            return `
          <article class="recording-chapter-card ${chapter.status}" id="recording-chapter-${chapter.chapter}">
            <div class="recording-chapter-side">
              <span>CHAPTER</span>
              <strong>${String(chapter.chapter).padStart(2, "0")}</strong>
              <small>${escapeHtml(chapter.pages)}</small>
              <div class="chapter-side-progress"><i style="width:${stats.percent}%"></i></div>
              <small>${stats.total ? `${stats.done}/${stats.total} 完成` : "暂无配套题"}</small>
            </div>
            <div class="recording-chapter-main">
              <div class="recording-chapter-head">
                <div>
                  <span class="recording-status">${escapeHtml(chapter.statusLabel)}</span>
                  <h2>${escapeHtml(chapter.title)}</h2>
                </div>
                <div class="recording-times">
                  ${chapter.timeRanges.length ? chapter.timeRanges.map((range) => `<span>${escapeHtml(range)}</span>`).join("") : `<span>无独立时间段</span>`}
                </div>
              </div>
              <p class="recording-teacher-signal"><strong>录音依据</strong>${escapeHtml(chapter.teacherSignal)}</p>
              <div class="recording-chapter-progress">
                <div class="mastery-bar"><i style="width:${stats.percent}%"></i></div>
                <span>本章综合进度 ${stats.percent}% · 练习答对 ${stats.correctQuestions}/${stats.questions} · 课后题完成 ${stats.doneExercises}/${stats.exercises}</span>
              </div>
              <div class="recording-focus-grid">
                <div>
                  <h3>${["core", "basic", "strongest"].includes(chapter.status) ? "录音明确涉及" : "扫描教材本章范围"}</h3>
                  <ul>${chapter.focus.map((point) => `<li>${escapeHtml(point)}</li>`).join("")}</ul>
                </div>
                <div>
                  <h3>复习动作</h3>
                  <ul>${(chapter.actions || ["先按本章作业和课堂要求复习；不要自行推断不考"]).map((action) => `<li>${escapeHtml(action)}</li>`).join("")}</ul>
                </div>
              </div>
              ${
                chapter.evidence
                  ? `<p class="recording-exact"><strong>时间定位</strong>${escapeHtml(chapter.evidence)}</p>`
                  : ""
              }
              ${
                chapter.boundary
                  ? `<div class="recording-boundary"><strong>边界说明</strong>${escapeHtml(chapter.boundary)}</div>`
                  : ""
              }
              <div class="recording-chapter-actions">
                <button type="button" data-open-book-page="${pdfPageForBookPage(chapter.startPage)}">打开扫描教材 p.${chapter.startPage}</button>
                ${
                  chapter.timeRanges.length
                    ? `<button type="button" data-recording-jump="${toSeconds(chapter.timeRanges[0].split("-")[0])}">从 ${escapeHtml(chapter.timeRanges[0].split("-")[0])} 回听</button>`
                    : ""
                }
                ${
                  index === 5
                    ? `<a href="${sourceLinks.highlights}#page=4" target="_blank" rel="noopener">查看补充资料中的凝固内容</a>`
                    : ""
                }
              </div>
            </div>
          </article>`;
          }
        )
        .join("")}
    </section>
    <section class="panel" style="padding:20px;margin:18px 0">
      <p class="eyebrow">考前 10 分钟</p>
      <h2>最容易丢分的六条</h2>
      <div class="checklist">
        ${remember
          .map(
            ([name, text], index) => `
          <div class="plan-item">
            <div class="plan-day">${String(index + 1).padStart(2, "0")}</div>
            <div><h3>${name}</h3><p>${text}</p></div>
          </div>`
          )
          .join("")}
      </div>
    </section>
    <section class="source-grid">
      <a class="source-card" href="${sourceLinks.highlights}" target="_blank" rel="noopener"><strong>外部重点整理稿（含补充录音）</strong><span>它合并了 56 分钟主录音与另一段 10 分钟补充录音；本页已把两者重新分开。</span></a>
      <a class="source-card" href="./assets/docs/recording-machine-transcript.json" target="_blank" rel="noopener"><strong>完整机器转写底稿</strong><span>1031 段、带时间戳，用于确认原录音覆盖；课堂噪声导致错词较多，不作为逐字稿。</span></a>
      <a class="source-card" href="${sourceLinks.exam}" target="_blank" rel="noopener"><strong>材料科学基础试题含答案</strong><span>课程配套试题原文件，可在平台练习后回看原题与答案。</span></a>
    </section>`;
}

function renderSyllabus() {
  if (syllabusMode === "audit") renderRecordingAudit();
  else renderConfirmedSyllabus();
}

function currentMemoryCard() {
  if (memoryIndex >= memoryCards.length) memoryIndex = 0;
  return memoryCards[memoryIndex];
}

function renderMemory() {
  const card = currentMemoryCard();
  const topic = topicById(card.topic);
  const reviewed = memoryCards.filter((item) => learning.memory[item.id]).length;
  const back = revealed
    ? `<div class="memory-answer">${escapeHtml(card.back)}</div>`
    : `<div class="memory-question">${escapeHtml(card.front)}</div>`;

  app.innerHTML = `
    ${pageHeading(
      "间隔复习",
      "先回忆，再翻面",
      "“记得”会把卡片推到更远的间隔，“模糊”会放回今天。记录保存在当前浏览器，不上传。"
    )}
    <div class="card-study-layout">
      <section class="panel memory-stage">
        <div class="memory-progress"><span>卡片 ${memoryIndex + 1} / ${memoryCards.length}</span><span>今天待复习 ${dueCount()} 张 · 已接触 ${reviewed} 张</span></div>
        <div class="memory-card" id="memory-card" role="button" tabindex="0" aria-label="点击翻面">
          <span class="memory-label">${escapeHtml(topic?.chapter || "核心记忆")}</span>
          ${back}
          <span class="memory-hint">${revealed ? "点击卡片可回到问题" : "点击卡片或按空格查看答案"}</span>
        </div>
        <div class="memory-actions">
          <button class="forgot-button" type="button" data-memory-grade="forgot" ${revealed ? "" : "disabled"}>模糊 · 今天再看</button>
          <button class="remembered-button" type="button" data-memory-grade="known" ${revealed ? "" : "disabled"}>记得 · 拉长间隔</button>
        </div>
      </section>
      <aside class="panel mastery-list">
        <p class="eyebrow">记忆进度</p>
        <h2>按考点看掌握度</h2>
        ${memoryCards
          .map((item) => {
            const itemTopic = topicById(item.topic);
            const percent = cardMastery(item.topic);
            return `<div class="mastery-row"><span>${escapeHtml(itemTopic.title.slice(0, 8))}</span><div class="mastery-bar"><i style="width:${percent}%"></i></div><strong>${percent}%</strong></div>`;
          })
          .join("")}
        <button class="secondary-button" type="button" data-action="reset-memory" style="margin-top:12px">重置记忆进度</button>
      </aside>
    </div>`;
}

function gradeMemory(known) {
  const card = currentMemoryCard();
  const old = learning.memory[card.id] || { box: 0, reviews: 0 };
  const box = known ? Math.min((old.box || 0) + 1, intervals.length - 1) : 0;
  const next = new Date();
  next.setDate(next.getDate() + intervals[box]);
  learning.memory[card.id] = {
    box,
    reviews: (old.reviews || 0) + 1,
    last: new Date().toISOString(),
    next: next.toISOString()
  };
  saveLearning();
  memoryIndex = (memoryIndex + 1) % memoryCards.length;
  revealed = false;
  renderMemory();
  showToast(known ? `记住了，${intervals[box] ? `${intervals[box]} 天后再见` : "今天晚些时候再看"}` : "已放回今天，稍后再次回忆");
}

function exerciseMatches(question) {
  const chapterMatches = exerciseFilter.chapter === "all" || question.chapter === Number(exerciseFilter.chapter);
  const priorityMatches = exerciseFilter.priority === "ALL" || question.priority === exerciseFilter.priority;
  const kindMatches = exerciseFilter.kind === "ALL" || question.kind === exerciseFilter.kind;
  const haystack = [
    question.title,
    question.prompt,
    question.number,
    question.kind,
    ...(question.points || []),
    ...(question.conditions || []),
    ...(question.terms || [])
  ]
    .join(" ")
    .toLowerCase();
  const queryMatches = exerciseFilter.query
    .toLowerCase()
    .split(/\s+/)
    .filter(Boolean)
    .every((term) => haystack.includes(term));
  return chapterMatches && priorityMatches && kindMatches && queryMatches;
}

const crystalFacts = {
  bcc: {
    name: "体心立方 BCC",
    radius: "R=√3a/4",
    atoms: "2 原子/晶胞",
    distance: "dNN=√3a/2",
    cn: "8",
    packing: "√3π/8≈0.680",
    oct: "0.155R",
    tetra: "0.291R"
  },
  fcc: {
    name: "面心立方 FCC",
    radius: "R=√2a/4",
    atoms: "4 原子/晶胞",
    distance: "dNN=√2a/2",
    cn: "12",
    packing: "π/(3√2)≈0.740",
    oct: "0.414R",
    tetra: "0.225R"
  },
  hcp: {
    name: "理想密排六方 HCP",
    radius: "a=2R",
    atoms: "2 原子/六方原胞",
    distance: "dNN=a",
    cn: "12",
    packing: "π/(3√2)≈0.740",
    oct: "0.414R",
    tetra: "0.225R"
  }
};

function crystalModelMarkup() {
  const facts = crystalFacts[crystalState.structure];
  return `
    <section class="crystal-lab panel" id="crystal-lab">
      <div class="crystal-lab-head">
        <div>
          <p class="eyebrow">第 2 章 · 可交互三维模型</p>
          <h2>晶胞与八面体 / 四面体间隙</h2>
          <p>拖动旋转，滚轮缩放。金色球是八面体间隙，青色球是四面体间隙；半透明多面体连接该间隙周围的最近邻基体原子。</p>
        </div>
        <label class="crystal-rotate-toggle"><input type="checkbox" id="crystal-auto-rotate" ${crystalState.rotate ? "checked" : ""} /> 自动旋转</label>
      </div>
      <div class="crystal-controls">
        <div>
          <span>晶体结构</span>
          ${["bcc", "fcc", "hcp"]
            .map(
              (structure) =>
                `<button class="${crystalState.structure === structure ? "active" : ""}" type="button" data-crystal-structure="${structure}">${structure.toUpperCase()}</button>`
            )
            .join("")}
        </div>
        <div>
          <span>显示内容</span>
          <button class="${crystalState.site === "cell" ? "active" : ""}" type="button" data-crystal-site="cell">晶胞</button>
          <button class="${crystalState.site === "octa" ? "active" : ""}" type="button" data-crystal-site="octa">八面体间隙</button>
          <button class="${crystalState.site === "tetra" ? "active" : ""}" type="button" data-crystal-site="tetra">四面体间隙</button>
        </div>
        <button type="button" data-crystal-reset>重置视角</button>
      </div>
      <div class="crystal-lab-layout">
        <div class="crystal-canvas-wrap">
          <canvas id="crystal-canvas" aria-label="${escapeHtml(facts.name)}晶体结构三维模型"></canvas>
          <div class="crystal-legend"><span><i class="atom-dot"></i>基体原子</span><span><i class="hole-dot"></i>间隙小球</span><span><i class="poly-face"></i>最近邻多面体</span></div>
        </div>
        <aside class="crystal-facts">
          <h3>${escapeHtml(facts.name)}</h3>
          <dl>
            <div><dt>原子半径</dt><dd>${facts.radius}</dd></div>
            <div><dt>晶胞原子数</dt><dd>${facts.atoms}</dd></div>
            <div><dt>最近邻间距</dt><dd>${facts.distance}</dd></div>
            <div><dt>配位数</dt><dd>${facts.cn}</dd></div>
            <div><dt>致密度</dt><dd>${facts.packing}</dd></div>
            <div><dt>八面体 r/R</dt><dd>${facts.oct}</dd></div>
            <div><dt>四面体 r/R</dt><dd>${facts.tetra}</dd></div>
          </dl>
          ${
            crystalState.structure === "hcp"
              ? `<p class="crystal-note">HCP 采用理想轴比 c/a=√(8/3)≈1.633；非理想轴比会改变层间距离和间隙尺寸。</p>`
              : crystalState.structure === "bcc" && crystalState.site !== "cell"
                ? `<p class="crystal-note">BCC 的八面体间隙是畸变的；刚性球模型下四面体间隙反而大于八面体间隙。</p>`
                : `<p class="crystal-note">模型采用无弛豫刚性球半径。球面相切时最便于推导；实际晶体允许局部弛豫。</p>`
          }
        </aside>
      </div>
    </section>`;
}

function disposeCrystalLab() {
  if (!crystalLab) return;
  cancelAnimationFrame(crystalLab.frame);
  crystalLab.resizeObserver?.disconnect();
  crystalLab.controls.dispose();
  crystalLab.scene.traverse((object) => {
    object.geometry?.dispose?.();
    if (Array.isArray(object.material)) object.material.forEach((material) => material.dispose?.());
    else object.material?.dispose?.();
  });
  crystalLab.renderer.dispose();
  crystalLab = null;
}

function crystalUnitCellPositions(structure) {
  if (structure === "bcc") {
    const positions = [];
    [0, 1].forEach((x) => [0, 1].forEach((y) => [0, 1].forEach((z) => positions.push([x, y, z]))));
    positions.push([0.5, 0.5, 0.5]);
    return positions;
  }
  if (structure === "fcc") {
    const positions = [];
    [0, 1].forEach((x) => [0, 1].forEach((y) => [0, 1].forEach((z) => positions.push([x, y, z]))));
    positions.push(
      [0.5, 0.5, 0],
      [0.5, 0.5, 1],
      [0.5, 0, 0.5],
      [0.5, 1, 0.5],
      [0, 0.5, 0.5],
      [1, 0.5, 0.5]
    );
    return positions;
  }
  const a = 1;
  const c = Math.sqrt(8 / 3);
  const a1 = [a, 0];
  const a2 = [a / 2, (Math.sqrt(3) / 2) * a];
  const positions = [];
  for (let layer = -2; layer <= 2; layer += 1) {
    const shifted = Math.abs(layer) % 2 === 1;
    const offset = shifted ? [a / 2, (Math.sqrt(3) / 6) * a] : [0, 0];
    for (let i = -2; i <= 2; i += 1) {
      for (let j = -2; j <= 2; j += 1) {
        const x = i * a1[0] + j * a2[0] + offset[0];
        const y = i * a1[1] + j * a2[1] + offset[1];
        if (x * x + y * y <= 1.48 * 1.48) positions.push([x, y, layer * c * 0.5]);
      }
    }
  }
  return positions;
}

function crystalHoleGeometry(structure, site) {
  const c = Math.sqrt(8 / 3);
  if (structure === "hcp") {
    const radius = 1 / Math.sqrt(3);
    if (site === "octa") {
      const bottomAngles = [90, 210, 330].map((angle) => (angle * Math.PI) / 180);
      const topAngles = [30, 150, 270].map((angle) => (angle * Math.PI) / 180);
      return {
        center: [0, 0, c / 4],
        neighbors: [
          ...bottomAngles.map((angle) => [radius * Math.cos(angle), radius * Math.sin(angle), 0]),
          ...topAngles.map((angle) => [radius * Math.cos(angle), radius * Math.sin(angle), c / 2])
        ],
        holeRadius: (Math.sqrt(2) - 1) * 0.5
      };
    }
    const h = 1 / (3 * c);
    const bottomAngles = [90, 210, 330].map((angle) => (angle * Math.PI) / 180);
    return {
      center: [0, 0, h],
      neighbors: [
        ...bottomAngles.map((angle) => [radius * Math.cos(angle), radius * Math.sin(angle), 0]),
        [0, 0, c / 2]
      ],
      holeRadius: (Math.sqrt(3 / 2) - 1) * 0.5
    };
  }
  if (structure === "bcc") {
    if (site === "octa") {
      return {
        center: [0.5, 0.5, 0],
        neighbors: [
          [0.5, 0.5, -0.5],
          [0.5, 0.5, 0.5],
          [0, 0, 0],
          [1, 0, 0],
          [0, 1, 0],
          [1, 1, 0]
        ],
        holeRadius: (2 - Math.sqrt(3)) / 4
      };
    }
    return {
      center: [0.5, 0.25, 0],
      neighbors: [
        [0, 0, 0],
        [1, 0, 0],
        [0.5, 0.5, 0.5],
        [0.5, 0.5, -0.5]
      ],
      holeRadius: (Math.sqrt(5) - Math.sqrt(3)) / 4
    };
  }
  if (site === "octa") {
    return {
      center: [0.5, 0.5, 0.5],
      neighbors: [
        [0.5, 0.5, 0],
        [0.5, 0.5, 1],
        [0.5, 0, 0.5],
        [0.5, 1, 0.5],
        [0, 0.5, 0.5],
        [1, 0.5, 0.5]
      ],
      holeRadius: (Math.sqrt(2) - 1) * (Math.sqrt(2) / 4)
    };
  }
  return {
    center: [0.25, 0.25, 0.25],
    neighbors: [
      [0, 0, 0],
      [0.5, 0.5, 0],
      [0.5, 0, 0.5],
      [0, 0.5, 0.5]
    ],
    holeRadius: (Math.sqrt(3 / 2) - 1) * (Math.sqrt(2) / 4)
  };
}

function addCrystalAtom(group, x, y, z, radius, opacity = 0.82) {
  const geometry = new THREE.SphereGeometry(radius, 36, 24);
  const material = new THREE.MeshStandardMaterial({
    color: 0xc78661,
    roughness: 0.48,
    metalness: 0.08,
    transparent: opacity < 1,
    opacity
  });
  const mesh = new THREE.Mesh(geometry, material);
  mesh.position.set(x, y, z);
  group.add(mesh);
  return mesh;
}

function buildCrystalModelGroup(structure, site) {
  const group = new THREE.Group();
  const radii = { bcc: Math.sqrt(3) / 4, fcc: Math.sqrt(2) / 4, hcp: 0.5 };
  const R = radii[structure];

  if (site === "cell") {
    const positions = crystalUnitCellPositions(structure);
    if (structure !== "hcp") {
      positions.forEach(([x, y, z]) => addCrystalAtom(group, x - 0.5, y - 0.5, z - 0.5, R));
      const edges = new THREE.LineSegments(
        new THREE.EdgesGeometry(new THREE.BoxGeometry(1, 1, 1)),
        new THREE.LineBasicMaterial({ color: 0xe8c886, transparent: true, opacity: 0.7 })
      );
      group.add(edges);
    } else {
      positions.forEach(([x, y, z]) => addCrystalAtom(group, x, y, z, R));
      const prism = new THREE.LineSegments(
        new THREE.EdgesGeometry(new THREE.CylinderGeometry(1.4, 1.4, Math.sqrt(8 / 3) * 1.5, 6, 1, true)),
        new THREE.LineBasicMaterial({ color: 0xe8c886, transparent: true, opacity: 0.45 })
      );
      prism.rotation.x = Math.PI / 2;
      group.add(prism);
    }
    return group;
  }

  const hole = crystalHoleGeometry(structure, site);
  const center = new THREE.Vector3(...hole.center);
  const localPoints = hole.neighbors.map((position) => new THREE.Vector3(...position).sub(center));
  localPoints.forEach((point) => addCrystalAtom(group, point.x, point.y, point.z, R, 0.88));

  const polyhedron = new THREE.Mesh(
    new ConvexGeometry(localPoints),
    new THREE.MeshStandardMaterial({
      color: site === "octa" ? 0xe8b54a : 0x45b8c7,
      transparent: true,
      opacity: 0.18,
      side: THREE.DoubleSide,
      depthWrite: false
    })
  );
  group.add(polyhedron);
  group.add(
    new THREE.LineSegments(
      new THREE.EdgesGeometry(polyhedron.geometry, 1),
      new THREE.LineBasicMaterial({ color: site === "octa" ? 0xf2cc78 : 0x72d7e2 })
    )
  );
  const holeMaterial = new THREE.MeshStandardMaterial({
    color: site === "octa" ? 0xf2bd3f : 0x39bfcc,
    emissive: site === "octa" ? 0x5f4200 : 0x004d55,
    emissiveIntensity: 0.35,
    roughness: 0.3
  });
  group.add(new THREE.Mesh(new THREE.SphereGeometry(hole.holeRadius, 28, 18), holeMaterial));
  return group;
}

function initCrystalLab() {
  const canvas = document.querySelector("#crystal-canvas");
  if (!canvas || !window.WebGLRenderingContext) return;
  disposeCrystalLab();
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setClearColor(0x223a35, 1);
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(42, 1, 0.1, 50);
  camera.position.set(2.25, 1.75, 2.8);
  const controls = new OrbitControls(camera, canvas);
  controls.enableDamping = true;
  controls.dampingFactor = 0.07;
  controls.minDistance = 1.5;
  controls.maxDistance = 8;
  controls.autoRotate = crystalState.rotate;
  controls.autoRotateSpeed = 0.8;
  scene.add(new THREE.HemisphereLight(0xffffff, 0x33443f, 2.2));
  const directional = new THREE.DirectionalLight(0xffffff, 2.4);
  directional.position.set(3, 4, 5);
  scene.add(directional);
  scene.add(buildCrystalModelGroup(crystalState.structure, crystalState.site));

  const resizeObserver = new ResizeObserver(() => {
    const width = Math.max(280, canvas.parentElement.clientWidth);
    const height = Math.max(340, canvas.parentElement.clientHeight);
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
  });
  resizeObserver.observe(canvas.parentElement);
  crystalLab = { renderer, scene, camera, controls, resizeObserver, frame: 0 };
  const animate = () => {
    if (!crystalLab) return;
    crystalLab.frame = requestAnimationFrame(animate);
    crystalLab.controls.update();
    crystalLab.renderer.render(crystalLab.scene, crystalLab.camera);
  };
  animate();
}

function renderExercises() {
  const kinds = [...new Set(exerciseQuestions.map((question) => question.kind))];
  const completed = new Set(learning.exerciseDone || []);
  const baseMatches = exerciseQuestions.filter(exerciseMatches);
  let matches = exerciseOnlyUndone
    ? baseMatches.filter((question) => !completed.has(question.id))
    : baseMatches;
  if (exerciseRandomIds) {
    const byId = new Map(matches.map((question) => [question.id, question]));
    matches = exerciseRandomIds.map((id) => byId.get(id)).filter(Boolean);
  }
  const cards = matches
    .map(
      (question) => `
      <article class="exercise-card ${completed.has(question.id) ? "complete" : ""}">
        <div class="exercise-card-head">
          <div class="exercise-labels">
            <span class="exercise-chapter">第 ${question.chapter} 章</span>
            <span>${escapeHtml(question.number)}</span>
            <span>${escapeHtml(question.kind)}</span>
            <span class="priority ${question.priority}">${question.priority}</span>
          </div>
          <label class="exercise-done-label">
            <input type="checkbox" data-exercise-done="${question.id}" ${completed.has(question.id) ? "checked" : ""} />
            已掌握
          </label>
        </div>
        <h3>${escapeHtml(question.title)}</h3>
        <p class="exercise-prompt">${escapeHtml(question.prompt)}</p>
        ${
          question.conditions?.length
            ? `<div class="exercise-conditions">${question.conditions.map((item) => `<span>${escapeHtml(item)}</span>`).join("")}</div>`
            : ""
        }
        <div class="exercise-points">
          <strong>本题要看懂</strong>
          <div>${question.points.map((point) => `<span>${escapeHtml(point)}</span>`).join("")}</div>
        </div>
        ${
          question.examNote
            ? `<p class="exercise-exam-note"><strong>试卷对照</strong>${escapeHtml(question.examNote)}</p>`
            : ""
        }
        <details class="exercise-solution" ${exerciseDetailsOpen ? "open" : ""}>
          <summary>展开解题卡${question.sourceAnswer || question.answer ? "与答案" : "与切入点"}</summary>
          ${
            question.terms?.length
              ? `<h4>名词解释</h4><ol>${question.terms.map((item) => `<li>${escapeHtml(item)}</li>`).join("")}</ol>`
              : ""
          }
          ${
            question.derivation?.length
              ? `<h4>完整推导</h4><ol class="exercise-derivation">${question.derivation.map((item) => `<li>${escapeHtml(item)}</li>`).join("")}</ol>`
              : ""
          }
          ${question.method ? `<h4>解题方法</h4><p>${escapeHtml(question.method)}</p>` : ""}
          ${question.answer ? `<h4>参考结论</h4><p>${escapeHtml(question.answer)}</p>` : ""}
          ${question.sourceAnswer ? `<h4>原资料答案</h4><p>${escapeHtml(question.sourceAnswer)}</p>` : ""}
          ${question.note ? `<div class="pitfall-box"><strong>题面校正 / 疑点</strong>${escapeHtml(question.note)}</div>` : ""}
        </details>
        <div class="exercise-actions">
          <a href="${question.sourceFile || exerciseSources[question.chapter].file}#page=${question.sourcePage}" target="_blank" rel="noopener">${escapeHtml(question.sourceLabel || `看原资料 p.${question.sourcePage}`)}</a>
          ${
            question.bookPage
              ? `<button type="button" data-open-book-page="${pdfPageForBookPage(question.bookPage)}" data-open-book-topic="${topicForBookPage(pdfPageForBookPage(question.bookPage))?.id || ""}">回教材 p.${question.bookPage}</button>`
              : ""
          }
          ${
            question.crystalPreset
              ? `<button type="button" data-open-crystal-preset="${question.crystalPreset}">打开对应 3D 模型</button>`
              : ""
          }
        </div>
      </article>`
    )
    .join("");

  app.innerHTML = `
    ${pageHeading(
      "作业题整理",
      "课后习题与解题卡",
      `已整理 ${exerciseQuestions.length} 组题干与考点：三份课后资料原题，加 BCC/FCC/HCP 完整结构推导。两套试卷只用于标注考法，本页不收录试卷原题。`
    )}
    <div class="exercise-source-strip">
      ${Object.entries(exerciseSources)
        .map(
          ([chapter, source]) =>
            `<a href="${source.file}" target="_blank" rel="noopener"><strong>第 ${chapter} 章</strong><span>${escapeHtml(source.title)} · ${escapeHtml(source.note)}</span></a>`
        )
        .join("")}
    </div>
    <section class="exercise-toolbar panel">
      <div class="exercise-search">
        <label for="exercise-search">在题号、题干和考点中搜索</label>
        <input id="exercise-search" type="search" value="${escapeHtml(exerciseFilter.query)}" placeholder="例如：回复、柯氏气团、渗碳、临界晶核" />
      </div>
      <div class="exercise-filter-group">
        <span>章节</span>
        ${["all", "2", "6", "7", "8"]
          .map(
            (chapter) =>
              `<button class="${exerciseFilter.chapter === chapter ? "active" : ""}" type="button" data-exercise-chapter="${chapter}">${chapter === "all" ? "全部" : `第${chapter}章`}</button>`
          )
          .join("")}
      </div>
      <div class="exercise-filter-group">
        <span>优先级</span>
        ${["ALL", "A", "B"]
          .map(
            (priority) =>
              `<button class="${exerciseFilter.priority === priority ? "active" : ""}" type="button" data-exercise-priority="${priority}">${priority === "ALL" ? "全部" : priority + "级"}</button>`
          )
          .join("")}
      </div>
      <select id="exercise-kind" class="filter-select" aria-label="题型">
        <option value="ALL">全部题型</option>
        ${kinds.map((kind) => `<option value="${escapeHtml(kind)}" ${exerciseFilter.kind === kind ? "selected" : ""}>${escapeHtml(kind)}</option>`).join("")}
      </select>
    </section>
    <div class="exercise-mode-actions panel">
      <button class="${exerciseOnlyUndone ? "active" : ""}" type="button" data-exercise-mode="undone">仅看未掌握（${baseMatches.filter((question) => !completed.has(question.id)).length}）</button>
      <button class="${exerciseRandomIds ? "active" : ""}" type="button" data-exercise-mode="random">${exerciseRandomIds ? "重新随机 10 题" : "随机抽 10 题自测"}</button>
      <button class="${exerciseDetailsOpen ? "active" : ""}" type="button" data-exercise-mode="details">${exerciseDetailsOpen ? "收起全部答案" : "展开全部答案"}</button>
      ${exerciseRandomIds ? `<span>当前只显示随机抽取的 ${matches.length} 题</span>` : ""}
    </div>
    ${
      exerciseFilter.chapter === "2"
        ? crystalModelMarkup()
        : `<button class="crystal-lab-invite" type="button" data-exercise-chapter="2"><strong>打开第 2 章晶体结构 3D 模型</strong><span>可切换 BCC / FCC / HCP，以及八面体或四面体间隙 →</span></button>`
    }
    <div class="exercise-result-head"><strong>${exerciseRandomIds ? "随机自测" : "显示"} ${matches.length} 组题目</strong><span>已完成 ${completed.size} / ${exerciseQuestions.length}</span></div>
    <section class="exercise-list">${cards || `<div class="empty-state">没有匹配的题目，减少搜索词或切换章节。</div>`}</section>`;
  if (exerciseFilter.chapter === "2") requestAnimationFrame(initCrystalLab);
  else disposeCrystalLab();
}

function quizPool(mode = "A") {
  if (mode === "wrong") {
    return questions.filter((question) => learning.quiz[question.id]?.wrong);
  }
  if (mode === "all") return [...questions];
  return questions.filter((question) => topicById(question.topic)?.priority === mode);
}

function renderQuizSettings() {
  const mastered = questions.filter((question) => learning.quiz[question.id]?.correct).length;
  const wrong = questions.filter((question) => learning.quiz[question.id]?.wrong).length;
  const attempted = questions.filter((question) => learning.quiz[question.id]?.seen).length;
  app.innerHTML = `
    ${pageHeading(
      "练习与错题回炉",
      "用题检查，而不是重复阅读",
      "题目围绕录音强调的会画、会算、会判断知识点编写。答错自动进入错题本；链接可回教材和记忆卡。"
    )}
    <section class="panel quiz-card">
      <div class="feature-grid">
        <div class="feature-card"><span class="number">${attempted} / ${questions.length}</span><h3>已练习</h3><p>同一个浏览器会自动记住答过和答对的题。</p></div>
        <div class="feature-card"><span class="number">${mastered}</span><h3>已答对</h3><p>答对一次即计入“已掌握”，仍可在全部题中重做。</p></div>
        <div class="feature-card"><span class="number">${wrong}</span><h3>当前错题</h3><p>之后答对会自动移出错题列表。</p></div>
      </div>
      <h2 style="margin-top:24px">选择练习范围</h2>
      <div class="quiz-settings">
        <button class="primary-button" type="button" data-start-quiz="A">开始 A 级重点（${quizPool("A").length} 题）</button>
        <button class="secondary-button" type="button" data-start-quiz="all">全部题目（${questions.length} 题）</button>
        <button class="secondary-button" type="button" data-start-quiz="wrong" ${wrong ? "" : "disabled"}>只做错题（${wrong} 题）</button>
      </div>
    </section>`;
}

function startQuiz(mode) {
  const pool = quizPool(mode);
  if (!pool.length) return showToast("当前范围没有题目");
  quizSession = {
    mode,
    pool,
    index: 0,
    selected: new Set(),
    submitted: false,
    correctCount: 0,
    finished: false
  };
  renderQuiz();
}

function optionClass(question, index) {
  if (!quizSession.submitted) return quizSession.selected.has(index) ? "selected" : "";
  if (question.answer.includes(index)) return "correct";
  if (quizSession.selected.has(index)) return "wrong";
  return "";
}

function renderQuiz() {
  if (!quizSession) return renderQuizSettings();
  if (quizSession.finished) {
    const total = quizSession.pool.length;
    const rate = Math.round((quizSession.correctCount / total) * 100);
    app.innerHTML = `
      ${pageHeading("本轮完成", `答对 ${quizSession.correctCount} / ${total}`, "错题已经保留。建议只看答错的题，再回对应教材页或记忆卡。")}
      <section class="panel quiz-card">
        <div class="memory-card" style="min-height:250px">
          <span class="memory-label">本轮正确率</span>
          <div class="memory-question" style="margin-top:35px">${rate}%</div>
          <span class="memory-hint">${rate >= 85 ? "状态不错，回到错题即可。" : "先回考点，不急着开新一轮。"}</span>
        </div>
        <div class="quiz-footer">
          <button class="primary-button" type="button" data-start-quiz="${quizSession.mode}">再练这一组</button>
          <button class="secondary-button" type="button" data-action="quiz-home">返回范围选择</button>
        </div>
      </section>`;
    return;
  }

  const question = quizSession.pool[quizSession.index];
  const topic = topicById(question.topic);
  const isCorrect =
    question.answer.length === quizSession.selected.size &&
    question.answer.every((answer) => quizSession.selected.has(answer));
  const typeLabel = { single: "单选", multiple: "多选", judgment: "判断" }[question.type];
  const progress = ((quizSession.index + (quizSession.submitted ? 1 : 0)) / quizSession.pool.length) * 100;

  app.innerHTML = `
    ${pageHeading("专项练习", `第 ${quizSession.index + 1} 题 / 共 ${quizSession.pool.length} 题`, "多项选择题必须完全选对；提交后会显示解析和教材入口。")}
    <section class="panel quiz-card">
      <div class="quiz-progress-track"><i style="width:${progress}%"></i></div>
      <div class="quiz-meta"><span>${typeLabel}</span><span>${escapeHtml(topic?.chapter || "")}</span><span>${topic?.priority || "A"} 级</span></div>
      <h2 class="quiz-prompt">${escapeHtml(question.prompt)}</h2>
      <div class="quiz-options">
        ${question.options
          .map(
            (option, index) => `
          <label class="quiz-option ${optionClass(question, index)}">
            <input type="${question.type === "multiple" ? "checkbox" : "radio"}" name="answer" value="${index}" ${quizSession.selected.has(index) ? "checked" : ""} ${quizSession.submitted ? "disabled" : ""} data-answer-index="${index}" />
            <span><strong>${String.fromCharCode(65 + index)}.</strong> ${escapeHtml(option)}</span>
          </label>`
          )
          .join("")}
      </div>
      ${
        quizSession.submitted
          ? `<div class="quiz-feedback ${isCorrect ? "ok" : "bad"}"><strong>${isCorrect ? "回答正确" : "这条还不对"}</strong><br>${escapeHtml(question.explain)}</div>`
          : ""
      }
      <div class="quiz-footer">
        <button class="secondary-button" type="button" data-open-topic="${topic?.id || ""}">回看考点：${escapeHtml(topic?.title || "")}</button>
        ${
          quizSession.submitted
            ? `<button class="primary-button" type="button" data-action="quiz-next">${quizSession.index === quizSession.pool.length - 1 ? "查看本轮结果" : "下一题"}</button>`
            : `<button class="primary-button" type="button" data-action="quiz-submit" ${quizSession.selected.size ? "" : "disabled"}>提交答案</button>`
        }
      </div>
    </section>`;
}

function submitQuiz() {
  const question = quizSession.pool[quizSession.index];
  const correct =
    question.answer.length === quizSession.selected.size &&
    question.answer.every((answer) => quizSession.selected.has(answer));
  const previous = learning.quiz[question.id] || { attempts: 0, correct: false, wrong: false };
  learning.quiz[question.id] = {
    attempts: (previous.attempts || 0) + 1,
    correct: previous.correct || correct,
    wrong: !correct || (previous.wrong && !correct),
    seen: true,
    last: new Date().toISOString()
  };
  if (correct) {
    quizSession.correctCount += 1;
    learning.quiz[question.id].wrong = false;
  }
  quizSession.submitted = true;
  saveLearning();
  renderQuiz();
}

function nextQuestion() {
  if (quizSession.index >= quizSession.pool.length - 1) {
    quizSession.finished = true;
  } else {
    quizSession.index += 1;
    quizSession.selected = new Set();
    quizSession.submitted = false;
  }
  renderQuiz();
}

function renderPlan() {
  const done = new Set(learning.planDone);
  const total = planDays.length;
  app.innerHTML = `
    ${pageHeading(
      "按老师划的范围安排",
      "六天复习计划",
      "每天 2.5–3 小时。勾选只表示完成当天任务；所有章节入口仍可单独打开。只剩三天时，把相邻两天合并，最后一天必须重画铁碳相图和回看错题。"
    )}
    <section class="panel" style="padding:20px">
      <div class="memory-progress"><span>已完成 ${done.size} / ${total} 天</span><span>${Math.round((done.size / total) * 100)}%</span></div>
      <div class="plan-item" style="padding:10px 14px"><div class="plan-day">${done.size}</div><div class="mastery-bar"><i style="width:${(done.size / total) * 100}%"></i></div></div>
      <div class="checklist" style="margin-top:14px">
        ${planDays
          .map(
            (item) => `
          <div class="plan-item ${done.has(item.day) ? "complete" : ""}">
            <div class="plan-day">${item.day}<small>DAY</small></div>
            <div><h3>${escapeHtml(item.title)}</h3><p>${escapeHtml(item.focus)}</p></div>
            <input class="plan-check" type="checkbox" data-plan-day="${item.day}" aria-label="第 ${item.day} 天完成" ${done.has(item.day) ? "checked" : ""} />
          </div>`
          )
          .join("")}
      </div>
    </section>`;
}

function render() {
  if (!views.some(([id]) => id === view)) view = "search";
  renderNavigation();
  if (view === "search") renderSearch();
  if (view === "reader") renderReader();
  if (view === "syllabus") renderSyllabus();
  if (view === "memory") renderMemory();
  if (view === "exercises") renderExercises();
  if (view === "quiz") renderQuiz();
  if (view === "plan") renderPlan();
  document.title = `${views.find(([id]) => id === view)?.[1] || "复习"} · 相图`;
}

function rememberSearch(word) {
  learning.searches = [word, ...learning.searches.filter((item) => item !== word)].slice(0, 20);
  saveLearning();
}

nav.addEventListener("click", (event) => {
  const button = event.target.closest("[data-view]");
  if (!button) return;
  location.hash = button.dataset.view;
});

app.addEventListener("input", (event) => {
  if (event.target.id === "reader-index-query") {
    searchReaderInline(event.target.value);
    return;
  }
  if (event.target.id === "exercise-search") {
    if (exerciseComposing) return;
    exerciseFilter.query = event.target.value;
    exerciseRandomIds = null;
    renderExercises();
    const input = document.querySelector("#exercise-search");
    input.focus();
    input.setSelectionRange(input.value.length, input.value.length);
    return;
  }
  if (event.target.id !== "search-input") return;
  // 中文输入法拼写期间不重绘，避免候选词还没确认输入框就被重建。
  if (isComposingSearch) return;
  ui.query = event.target.value;
  bookVisibleCount = 30;
  renderSearch();
  const input = document.querySelector("#search-input");
  input.focus();
  input.setSelectionRange(input.value.length, input.value.length);
});

app.addEventListener("compositionstart", (event) => {
  if (event.target.id === "search-input") isComposingSearch = true;
  if (event.target.id === "exercise-search") exerciseComposing = true;
});

app.addEventListener("compositionend", (event) => {
  if (event.target.id === "search-input") {
    isComposingSearch = false;
    ui.query = event.target.value;
    bookVisibleCount = 30;
    renderSearch();
  }
  if (event.target.id === "exercise-search") {
    exerciseComposing = false;
    exerciseFilter.query = event.target.value;
    exerciseRandomIds = null;
    renderExercises();
  }
});

app.addEventListener("change", (event) => {
  if (event.target.id === "crystal-auto-rotate") {
    crystalState.rotate = event.target.checked;
    if (crystalLab) crystalLab.controls.autoRotate = crystalState.rotate;
    return;
  }

  if (event.target.id === "exercise-kind") {
    exerciseFilter.kind = event.target.value;
    exerciseRandomIds = null;
    renderExercises();
    return;
  }

  if (event.target.matches("[data-exercise-done]")) {
    const id = event.target.dataset.exerciseDone;
    learning.exerciseDone = event.target.checked
      ? [...new Set([...(learning.exerciseDone || []), id])]
      : (learning.exerciseDone || []).filter((item) => item !== id);
    saveLearning();
    renderExercises();
    return;
  }

  if (event.target.id === "reader-page-input") {
    setReaderPage(event.target.value);
    return;
  }

  if (event.target.id === "reader-topic-select" && event.target.value) {
    const topic = topicById(event.target.value);
    if (topic?.bookPage) setReaderPage(pdfPageForBookPage(topic.bookPage), topic.id);
    return;
  }

  if (event.target.id === "chapter-filter") {
    ui.chapter = event.target.value;
    renderSearch();
  }

  if (event.target.matches("[data-answer-index]")) {
    const index = Number(event.target.dataset.answerIndex);
    const question = quizSession.pool[quizSession.index];
    if (question.type === "multiple") {
      if (quizSession.selected.has(index)) quizSession.selected.delete(index);
      else quizSession.selected.add(index);
    } else {
      quizSession.selected = new Set([index]);
    }
    renderQuiz();
  }

  if (event.target.matches("[data-plan-day]")) {
    const day = Number(event.target.dataset.planDay);
    learning.planDone = event.target.checked
      ? [...new Set([...learning.planDone, day])]
      : learning.planDone.filter((item) => item !== day);
    saveLearning();
    renderPlan();
  }
});

app.addEventListener("click", (event) => {
  const viewButton = event.target.closest("[data-view]");
  if (viewButton) {
    location.hash = viewButton.dataset.view;
    return;
  }

  const figureButton = event.target.closest("[data-open-figure]");
  if (figureButton) {
    openFigureModal(
      figureButton.dataset.openFigure,
      figureButton.dataset.figureCaption || "教材原图",
      Number(figureButton.dataset.figurePage || 1)
    );
    return;
  }

  const syllabusModeButton = event.target.closest("[data-syllabus-mode]");
  if (syllabusModeButton) {
    syllabusMode = syllabusModeButton.dataset.syllabusMode;
    renderSyllabus();
    window.scrollTo({ top: 0, behavior: "smooth" });
    return;
  }

  const scrollConfirmed = event.target.closest("[data-scroll-confirmed]");
  if (scrollConfirmed) {
    document
      .querySelector(`#confirmed-${scrollConfirmed.dataset.scrollConfirmed}`)
      ?.scrollIntoView({ behavior: "smooth", block: "start" });
    return;
  }

  if (event.target.closest("[data-scroll-bili-supplement]")) {
    document
      .querySelector("#bilibili-supplement")
      ?.scrollIntoView({ behavior: "smooth", block: "start" });
    return;
  }

  if (event.target.closest("[data-scroll-new-recording]")) {
    document
      .querySelector("#new-recording-highlights")
      ?.scrollIntoView({ behavior: "smooth", block: "start" });
    return;
  }

  const keypointsJump = event.target.closest("[data-keypoints-jump]");
  if (keypointsJump) {
    const player = document.querySelector("#keypoints-audio");
    if (player) {
      player.currentTime = Number(keypointsJump.dataset.keypointsJump);
      player.play().catch(() => showToast("浏览器未允许自动播放，请点上方音频播放器"));
      player.scrollIntoView({ behavior: "smooth", block: "center" });
    }
    return;
  }

  if (event.target.closest("[data-go-crystal-model]")) {
    exerciseFilter.chapter = "2";
    exerciseRandomIds = null;
    location.hash = "exercises";
    setTimeout(
      () => document.querySelector("#crystal-lab")?.scrollIntoView({ behavior: "smooth", block: "start" }),
      250
    );
    return;
  }

  const recordingJump = event.target.closest("[data-recording-jump]");
  if (recordingJump) {
    const player = document.querySelector("#recording-audit-audio");
    if (player) {
      player.currentTime = Number(recordingJump.dataset.recordingJump);
      player.play().catch(() => showToast("浏览器未允许自动播放，请点页面音频播放器"));
      player.scrollIntoView({ behavior: "smooth", block: "center" });
    }
    return;
  }

  const scrollChapter = event.target.closest("[data-scroll-chapter]");
  if (scrollChapter) {
    document
      .querySelector(`#recording-chapter-${scrollChapter.dataset.scrollChapter}`)
      ?.scrollIntoView({ behavior: "smooth", block: "start" });
    return;
  }

  const readerAction = event.target.closest("[data-reader-action]")?.dataset.readerAction;
  if (readerAction) {
    const workspace = event.target.closest(".reader-workspace");
    if (readerAction === "prev") return setReaderPage(readerView.page - 1);
    if (readerAction === "next") return setReaderPage(readerView.page + 1);
    if (readerAction === "zoom-in") {
      readerView.zoom = Math.min(2.5, Math.round((readerView.zoom + 0.15) * 100) / 100);
      return renderReader();
    }
    if (readerAction === "zoom-out") {
      readerView.zoom = Math.max(0.6, Math.round((readerView.zoom - 0.15) * 100) / 100);
      return renderReader();
    }
    if (readerAction === "fit") {
      readerView.zoom = 1;
      return renderReader();
    }
    if (readerAction === "catalog-toggle") {
      workspace?.classList.add("catalog-open");
      return;
    }
    if (readerAction === "catalog-close") {
      workspace?.classList.remove("catalog-open");
      return;
    }
  }

  const readerTopicButton = event.target.closest("[data-reader-topic]");
  if (readerTopicButton) {
    const topic = topicById(readerTopicButton.dataset.readerTopic);
    if (topic?.bookPage) setReaderPage(pdfPageForBookPage(topic.bookPage), topic.id);
    return;
  }

  const readerSearchResult = event.target.closest("[data-reader-search-page]");
  if (readerSearchResult) {
    setReaderPage(
      Number(readerSearchResult.dataset.readerSearchPage),
      readerSearchResult.dataset.readerSearchTopic || ""
    );
    return;
  }

  const exerciseChapter = event.target.closest("[data-exercise-chapter]");
  if (exerciseChapter) {
    exerciseFilter.chapter = exerciseChapter.dataset.exerciseChapter;
    exerciseRandomIds = null;
    renderExercises();
    return;
  }

  const exerciseMode = event.target.closest("[data-exercise-mode]")?.dataset.exerciseMode;
  if (exerciseMode === "undone") {
    exerciseOnlyUndone = !exerciseOnlyUndone;
    exerciseRandomIds = null;
    renderExercises();
    return;
  }
  if (exerciseMode === "random") {
    const done = new Set(learning.exerciseDone || []);
    const candidates = exerciseQuestions.filter(
      (question) => exerciseMatches(question) && (!exerciseOnlyUndone || !done.has(question.id))
    );
    exerciseRandomIds = candidates
      .map((question) => ({ id: question.id, order: Math.random() }))
      .sort((a, b) => a.order - b.order)
      .slice(0, 10)
      .map((item) => item.id);
    exerciseDetailsOpen = false;
    renderExercises();
    return;
  }
  if (exerciseMode === "details") {
    exerciseDetailsOpen = !exerciseDetailsOpen;
    renderExercises();
    return;
  }

  const crystalStructure = event.target.closest("[data-crystal-structure]");
  if (crystalStructure) {
    crystalState.structure = crystalStructure.dataset.crystalStructure;
    renderExercises();
    return;
  }

  const crystalPreset = event.target.closest("[data-open-crystal-preset]");
  if (crystalPreset) {
    const [structure, site] = crystalPreset.dataset.openCrystalPreset.split(":");
    crystalState.structure = structure;
    crystalState.site = site;
    exerciseFilter.chapter = "2";
    exerciseRandomIds = null;
    renderExercises();
    requestAnimationFrame(() =>
      document.querySelector("#crystal-lab")?.scrollIntoView({ behavior: "smooth", block: "start" })
    );
    return;
  }

  const crystalSite = event.target.closest("[data-crystal-site]");
  if (crystalSite) {
    crystalState.site = crystalSite.dataset.crystalSite;
    renderExercises();
    return;
  }

  if (event.target.closest("[data-crystal-reset]") && crystalLab) {
    crystalLab.camera.position.set(2.25, 1.75, 2.8);
    crystalLab.controls.target.set(0, 0, 0);
    crystalLab.controls.update();
    return;
  }

  const exercisePriority = event.target.closest("[data-exercise-priority]");
  if (exercisePriority) {
    exerciseFilter.priority = exercisePriority.dataset.exercisePriority;
    exerciseRandomIds = null;
    renderExercises();
    return;
  }

  const exerciseBookButton = event.target.closest("[data-open-book-page]");
  if (exerciseBookButton) {
    openReaderAt(
      Number(exerciseBookButton.dataset.openBookPage),
      exerciseBookButton.dataset.openBookTopic || ""
    );
    return;
  }

  const scopeButton = event.target.closest("[data-search-scope]");
  if (scopeButton) {
    ui.scope = scopeButton.dataset.searchScope;
    bookVisibleCount = 30;
    renderSearch();
    return;
  }

  const bookKeyword = event.target.closest("[data-book-keyword]");
  if (bookKeyword) {
    ui.query = bookKeyword.dataset.bookKeyword;
    bookVisibleCount = 30;
    renderBookSearch();
    return;
  }

  const bookResult = event.target.closest("[data-book-result-page]");
  if (bookResult) {
    const page = Number(bookResult.dataset.bookResultPage);
    openReaderAt(page, topicForBookPage(page)?.id || "");
    return;
  }

  if (event.target.closest("[data-book-more]")) {
    bookVisibleCount += 30;
    runBookSearch();
    return;
  }

  const keyword = event.target.closest("[data-keyword]");
  if (keyword) {
    const word = keyword.dataset.keyword;
    if (ui.selectedKeywords.has(word)) ui.selectedKeywords.delete(word);
    else ui.selectedKeywords.add(word);
    rememberSearch(word);
    renderSearch();
    return;
  }

  const priority = event.target.closest("[data-priority]");
  if (priority) {
    ui.priority = priority.dataset.priority;
    renderSearch();
    return;
  }

  const topicButton = event.target.closest("[data-topic]");
  if (topicButton) {
    openTopic(topicButton.dataset.topic);
    return;
  }

  if (event.target.closest("[data-action='clear-query']")) {
    ui.query = "";
    bookVisibleCount = 30;
    renderSearch();
    return;
  }

  if (event.target.closest("[data-action='run-book-search']")) {
    runBookSearch();
    return;
  }

  if (event.target.id === "memory-card" || event.target.closest("#memory-card")) {
    revealed = !revealed;
    renderMemory();
    return;
  }

  const grade = event.target.closest("[data-memory-grade]");
  if (grade) {
    gradeMemory(grade.dataset.memoryGrade === "known");
    return;
  }

  const quizStart = event.target.closest("[data-start-quiz]");
  if (quizStart) {
    startQuiz(quizStart.dataset.startQuiz);
    return;
  }

  const quizAction = event.target.closest("[data-action]")?.dataset.action;
  if (quizAction === "quiz-submit") return submitQuiz();
  if (quizAction === "quiz-next") return nextQuestion();
  if (quizAction === "quiz-home") {
    quizSession = null;
    return renderQuizSettings();
  }
  if (quizAction === "reset-memory" && confirm("确定清空全部记忆卡进度吗？")) {
    learning.memory = {};
    saveLearning();
    revealFalse();
    return renderMemory();
  }

  const openTopicButton = event.target.closest("[data-open-topic]");
  if (openTopicButton && openTopicButton.dataset.openTopic) {
    return openTopic(openTopicButton.dataset.openTopic);
  }
});

function revealFalse() {
  revealed = false;
}

modalRoot.addEventListener("click", (event) => {
  if (event.target.matches("[data-dialog-background]") || event.target.closest("[data-action='close-dialog']")) {
    closeTopic();
    return;
  }

  const previewAction = event.target.closest("[data-preview-action]")?.dataset.previewAction;
  if (previewAction) {
    previewPage = clampPage(previewPage + (previewAction === "next" ? 1 : -1));
    renderTopicPreview();
    return;
  }

  if (event.target.closest("[data-open-reader]")) {
    openReaderAt(previewTopic?.bookPage ? previewPage : readerView.page, previewTopic?.id || "");
    return;
  }

  const favorite = event.target.closest("[data-favorite]");
  if (favorite) {
    const id = favorite.dataset.favorite;
    if (learning.favorites.includes(id)) {
      learning.favorites = learning.favorites.filter((item) => item !== id);
      favorite.textContent = "收藏考点";
      showToast("已取消收藏");
    } else {
      learning.favorites.push(id);
      favorite.textContent = "已收藏";
      showToast("已加入收藏");
    }
    saveLearning();
    return;
  }

  const play = event.target.closest("[data-play-time]");
  if (play) {
    const player = modalRoot.querySelector("#topic-audio");
    player.currentTime = Number(play.dataset.playTime);
    player.play().catch(() => showToast("浏览器未允许自动播放，请点下方播放器"));
    player.scrollIntoView({ behavior: "smooth", block: "center" });
  }
});

document.addEventListener("keydown", (event) => {
  if (event.key === "Escape" && modalRoot.innerHTML) {
    closeTopic();
    return;
  }
  if (modalRoot.innerHTML) return;
  if (event.key === "Escape" && assistantOpen) {
    setAssistantOpen(false);
    return;
  }
  if (view === "reader" && !["INPUT", "SELECT", "TEXTAREA"].includes(document.activeElement?.tagName)) {
    if (event.key === "ArrowLeft") {
      event.preventDefault();
      setReaderPage(readerView.page - 1);
      return;
    }
    if (event.key === "ArrowRight") {
      event.preventDefault();
      setReaderPage(readerView.page + 1);
      return;
    }
    if (event.key === "Escape") {
      document.querySelector(".reader-workspace")?.classList.remove("catalog-open");
      return;
    }
  }
  if (event.code === "Space" && view === "memory" && document.activeElement?.id === "memory-card") {
    event.preventDefault();
    revealed = !revealed;
    renderMemory();
  }
});

document.querySelector("#backup-button").addEventListener("click", () => {
  const blob = new Blob([JSON.stringify({ exportedAt: new Date().toISOString(), learning }, null, 2)], {
    type: "application/json"
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `材基复习记录-${new Date().toISOString().slice(0, 10)}.json`;
  link.click();
  URL.revokeObjectURL(url);
  showToast("学习记录已导出");
});

document.querySelector("#ai-assistant-toggle").addEventListener("click", () => {
  setAssistantOpen(!assistantOpen);
});
document.querySelector("#ai-assistant-close").addEventListener("click", () => setAssistantOpen(false));
document.querySelector("#ai-assistant-scrim").addEventListener("click", () => setAssistantOpen(false));
document.querySelector("#ai-quick-prompts").addEventListener("click", (event) => {
  const prompt = event.target.closest("[data-assistant-prompt]");
  if (!prompt) return;
  document.querySelector("#ai-input").value = "";
  submitAssistantPrompt(prompt.dataset.assistantPrompt);
});
document.querySelector("#ai-composer").addEventListener("submit", (event) => {
  event.preventDefault();
  const input = document.querySelector("#ai-input");
  const value = input.value.trim();
  if (!value) return;
  input.value = "";
  submitAssistantPrompt(value);
});
document.querySelector("#ai-input").addEventListener("compositionstart", () => {
  assistantComposing = true;
});
document.querySelector("#ai-input").addEventListener("compositionend", () => {
  assistantComposing = false;
});
document.querySelector("#ai-input").addEventListener("keydown", (event) => {
  if (event.key === "Enter" && !event.shiftKey && !assistantComposing) {
    event.preventDefault();
    document.querySelector("#ai-composer").requestSubmit();
  }
});
document.querySelector("#ai-message-list").addEventListener("click", (event) => {
  const bookButton = event.target.closest("[data-open-book-page]");
  if (bookButton) {
    const page = Number(bookButton.dataset.openBookPage);
    setAssistantOpen(false);
    openReaderAt(page, topicForBookPage(page)?.id || "");
    return;
  }
  const routeButton = event.target.closest("[data-assistant-route]");
  if (routeButton) {
    setAssistantOpen(false);
    location.hash = routeButton.dataset.assistantRoute;
  }
});

window.addEventListener("hashchange", () => {
  view = location.hash.slice(1) || "search";
  quizSession = null;
  revealed = false;
  closeTopic();
  render();
  window.scrollTo({ top: 0 });
});

renderAssistantShell();
refreshAssistantStatus();
render();
