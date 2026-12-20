"""只读提取旧版 Word/PPT 的文本，并在临时目录导出 PDF 供公式核对。"""

from __future__ import annotations

import argparse
import json
import sys
from pathlib import Path

import win32com.client
import win32com.client.dynamic
import pythoncom
from win32com.client import gencache


def extract_word(source: Path, output_dir: Path) -> None:
    word = win32com.client.DispatchEx("Word.Application")
    word.Visible = False
    word.DisplayAlerts = 0
    document = None
    try:
        document = word.Documents.Open(
            str(source),
            ReadOnly=True,
            ConfirmConversions=False,
            AddToRecentFiles=False,
            Visible=False,
        )
        text = document.Content.Text
        (output_dir / f"{source.stem}.txt").write_text(text, encoding="utf-8")
        document.ExportAsFixedFormat(str(output_dir / f"{source.stem}.pdf"), 17)
    finally:
        if document is not None:
            document.Close(False)
        word.Quit()


def shape_texts(shape) -> list[str]:
    """递归读取组合图形中的文本，保证习题页面不漏题。"""
    texts: list[str] = []
    try:
        if shape.HasTextFrame and shape.TextFrame.TextRange.Text.strip():
            texts.append(shape.TextFrame.TextRange.Text.strip())
    except Exception:
        pass
    try:
        if shape.HasTable:
            table = shape.Table
            for row in range(1, table.Rows.Count + 1):
                cells = []
                for column in range(1, table.Columns.Count + 1):
                    try:
                        cells.append(table.Cell(row, column).Shape.TextFrame.TextRange.Text.strip())
                    except Exception:
                        cells.append("")
                texts.append("\t".join(cells))
    except Exception:
        pass
    try:
        if shape.Type == 6:
            for item in shape.GroupItems:
                texts.extend(shape_texts(item))
    except Exception:
        pass
    return texts


def extract_powerpoint(source: Path, output_dir: Path) -> None:
    # 使用动态分发，避免本机 WPS 的旧类型库缓存导致 gen_py 模块冲突。
    gencache.is_readonly = True
    powerpoint = win32com.client.dynamic.Dispatch(
        "PowerPoint.Application", clsctx=pythoncom.CLSCTX_LOCAL_SERVER
    )
    presentation = None
    try:
        presentation = powerpoint.Presentations.Open(
            str(source), ReadOnly=True, Untitled=False, WithWindow=False
        )
        slides = []
        for index, slide in enumerate(presentation.Slides, start=1):
            texts = []
            for shape in slide.Shapes:
                texts.extend(shape_texts(shape))
            slides.append({"slide": index, "texts": texts})
        (output_dir / f"{source.stem}.json").write_text(
            json.dumps(slides, ensure_ascii=False, indent=2), encoding="utf-8"
        )
        presentation.SaveAs(str(output_dir / f"{source.stem}.pdf"), 32)
    finally:
        if presentation is not None:
            presentation.Close()
        powerpoint.Quit()


def main() -> None:
    sys.stdout.reconfigure(encoding="utf-8")
    parser = argparse.ArgumentParser()
    parser.add_argument("source", type=Path)
    parser.add_argument("output_dir", type=Path)
    args = parser.parse_args()
    args.output_dir.mkdir(parents=True, exist_ok=True)
    if args.source.suffix.lower() == ".doc":
        extract_word(args.source, args.output_dir)
    elif args.source.suffix.lower() == ".ppt":
        extract_powerpoint(args.source, args.output_dir)
    else:
        raise SystemExit("只支持旧版 .doc 和 .ppt")
    print(f"已提取：{args.source.name}")


if __name__ == "__main__":
    main()
