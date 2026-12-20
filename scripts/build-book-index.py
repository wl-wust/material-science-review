"""对扫描教材逐页 OCR，生成供离线网页搜索的 JSON 索引。"""

from __future__ import annotations

import argparse
import json
import re
from pathlib import Path

from rapidocr_onnxruntime import RapidOCR


def group_ocr_lines(result: list) -> str:
    """按版面纵坐标聚合行，再从左到右拼接同一行文字。"""
    items = []
    for box, text, score in result or []:
        if float(score) < 0.35 or not text.strip():
            continue
        xs = [float(point[0]) for point in box]
        ys = [float(point[1]) for point in box]
        items.append(
            {
                "x": sum(xs) / len(xs),
                "y": sum(ys) / len(ys),
                "height": max(ys) - min(ys),
                "text": text.strip(),
            }
        )

    items.sort(key=lambda item: (item["y"], item["x"]))
    rows: list[list[dict]] = []
    for item in items:
        tolerance = max(12.0, item["height"] * 0.55)
        if rows and abs(item["y"] - rows[-1][0]["y"]) <= tolerance:
            rows[-1].append(item)
        else:
            rows.append([item])

    lines = []
    for row in rows:
        row.sort(key=lambda item: item["x"])
        lines.append("".join(item["text"] for item in row))
    return "\n".join(lines)


def page_files(pages_dir: Path, first: int, last: int) -> list[tuple[int, Path]]:
    files = []
    for path in pages_dir.glob("page-*.jpg"):
        match = re.search(r"(\d+)$", path.stem)
        if not match:
            continue
        number = int(match.group(1))
        if first <= number <= last:
            files.append((number, path))
    return sorted(files)


def extract_keywords(full_text: str) -> list[dict]:
    """使用 Jieba 的 TF-IDF 提取候选词，再按全书实际出现次数排序。"""
    try:
        import jieba.analyse
    except ImportError:
        return []

    candidates = jieba.analyse.extract_tags(
        full_text, topK=360, withWeight=True, allowPOS=("n", "nz", "vn", "eng")
    )
    keywords = []
    for word, weight in candidates:
        word = word.strip()
        if len(word) < 2 or not re.search(r"[\u4e00-\u9fffA-Za-z]", word):
            continue
        count = full_text.count(word)
        if count >= 4:
            keywords.append({"word": word, "count": count, "weight": round(weight, 4)})
    return sorted(keywords, key=lambda item: (-item["count"], -item["weight"]))[:260]


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--pages-dir", required=True, type=Path)
    parser.add_argument("--cache-dir", required=True, type=Path)
    parser.add_argument("--output", required=True, type=Path)
    parser.add_argument("--first", type=int, default=1)
    parser.add_argument("--last", type=int, default=378)
    parser.add_argument("--threads", type=int, default=1)
    args = parser.parse_args()

    args.cache_dir.mkdir(parents=True, exist_ok=True)
    files = page_files(args.pages_dir, args.first, args.last)
    if not files:
        raise SystemExit("没有找到页面图像")

    engine = None
    pages = []
    for completed, (number, image_path) in enumerate(files, start=1):
        cache_path = args.cache_dir / f"page-{number:03d}.json"
        if cache_path.exists():
            cached = json.loads(cache_path.read_text(encoding="utf-8"))
            text = cached.get("text", "")
        else:
            if engine is None:
                # 只有遇到尚未识别的页面才加载模型，完整缓存可直接重建索引。
                engine = RapidOCR(
                    intra_op_num_threads=max(1, args.threads),
                    inter_op_num_threads=1,
                )
            result, _ = engine(str(image_path))
            text = group_ocr_lines(result)
            cache_path.write_text(
                json.dumps({"page": number, "text": text}, ensure_ascii=False),
                encoding="utf-8",
            )
        pages.append({"p": number, "text": text, "chars": len(re.sub(r"\s+", "", text))})
        if completed % 10 == 0 or completed == len(files):
            print(f"OCR {completed}/{len(files)}，当前 PDF 第 {number} 页", flush=True)

    full_text = "\n".join(page["text"] for page in pages)
    index = {
        "schemaVersion": 1,
        "pageCount": len(pages),
        "generatedFrom": "石德珂《材料科学基础》第3版扫描页",
        "note": "OCR 用于检索，公式、上下标、图形标注及个别生僻字可能存在识别误差。",
        "keywords": extract_keywords(full_text),
        "pages": pages,
    }
    args.output.parent.mkdir(parents=True, exist_ok=True)
    args.output.write_text(
        json.dumps(index, ensure_ascii=False, separators=(",", ":")),
        encoding="utf-8",
    )
    print(f"索引已写入 {args.output}，共 {len(pages)} 页", flush=True)


if __name__ == "__main__":
    main()
