"""用本地 faster-whisper 对整段课堂录音做中文转写并保留时间戳。"""

from __future__ import annotations

import argparse
import json
import sys
import time
import wave
from pathlib import Path

import numpy as np
from faster_whisper import WhisperModel


def read_16k_mono_wav(path: Path) -> np.ndarray:
    """直接读取标准 PCM WAV，绕开当前 PyAV 版本与 faster-whisper 的接口差异。"""
    with wave.open(str(path), "rb") as audio:
        if audio.getnchannels() != 1 or audio.getframerate() != 16000 or audio.getsampwidth() != 2:
            raise ValueError("输入必须是 16 kHz、单声道、16 位 PCM WAV")
        samples = np.frombuffer(audio.readframes(audio.getnframes()), dtype=np.int16)
    return samples.astype(np.float32) / 32768.0


def main() -> None:
    sys.stdout.reconfigure(encoding="utf-8")
    parser = argparse.ArgumentParser()
    parser.add_argument("input", type=Path)
    parser.add_argument("output", type=Path)
    parser.add_argument("--model", default="small")
    parser.add_argument("--download-root", type=Path, required=True)
    parser.add_argument("--language", default="zh")
    parser.add_argument("--threads", type=int, default=8)
    parser.add_argument("--beam-size", type=int, default=5)
    parser.add_argument("--offset", type=float, default=0.0)
    parser.add_argument("--no-vad", action="store_true")
    parser.add_argument("--checkpoint", type=Path)
    args = parser.parse_args()

    args.download_root.mkdir(parents=True, exist_ok=True)
    args.output.parent.mkdir(parents=True, exist_ok=True)
    checkpoint_path = args.checkpoint or args.output.with_suffix(".jsonl")
    checkpoint_path.parent.mkdir(parents=True, exist_ok=True)

    started = time.time()
    model = WhisperModel(
        args.model,
        device="cpu",
        compute_type="int8",
        download_root=str(args.download_root),
        cpu_threads=args.threads,
    )
    print(f"模型已载入：{args.model}，用时 {time.time() - started:.1f}s", flush=True)
    audio_samples = read_16k_mono_wav(args.input)
    segments, info = model.transcribe(
        audio_samples,
        language=args.language,
        beam_size=args.beam_size,
        vad_filter=not args.no_vad,
        vad_parameters={"min_silence_duration_ms": 500} if not args.no_vad else None,
        initial_prompt=(
            "材料科学基础课程，晶体结构、晶向指数、晶面指数、位错、柏氏矢量、"
            "柯氏气团、相图、铁碳相图、杠杆定律、凝固、形核、扩散、Fick定律、"
            "柯肯达尔效应、塑性变形、滑移、孪生、加工硬化、回复、再结晶、"
            "固态相变、珠光体、贝氏体、马氏体。"
        ),
    )
    print(f"语言：{info.language}，检测概率：{info.language_probability:.3f}", flush=True)

    records = []
    with checkpoint_path.open("w", encoding="utf-8") as checkpoint:
        for index, segment in enumerate(segments):
            record = {
                "id": index,
                "start": round(args.offset + segment.start, 3),
                "end": round(args.offset + segment.end, 3),
                "text": segment.text.strip(),
            }
            records.append(record)
            checkpoint.write(json.dumps(record, ensure_ascii=False) + "\n")
            checkpoint.flush()
            if index % 20 == 0:
                print(
                    f"{record['start']/60:5.1f} 分钟 | {record['text'][:80]}",
                    flush=True,
                )

    payload = {
        "language": info.language,
        "languageProbability": info.language_probability,
        "model": args.model,
        "duration": info.duration,
        "segments": records,
    }
    args.output.write_text(
        json.dumps(payload, ensure_ascii=False, indent=2), encoding="utf-8"
    )
    print(
        f"转写完成：{len(records)} 段，用时 {time.time() - started:.1f}s -> {args.output}",
        flush=True,
    )


if __name__ == "__main__":
    main()
