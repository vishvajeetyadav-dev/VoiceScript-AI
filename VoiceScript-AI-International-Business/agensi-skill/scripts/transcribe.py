#!/usr/bin/env python3
"""Local VoiceScript transcription with faster-whisper; writes TXT/SRT/VTT/JSON."""
from __future__ import annotations
import argparse
import json
import re
import sys
from pathlib import Path


def timestamp(seconds: float, srt: bool = True) -> str:
    milliseconds = max(0, round(float(seconds) * 1000))
    hours, milliseconds = divmod(milliseconds, 3_600_000)
    minutes, milliseconds = divmod(milliseconds, 60_000)
    secs, milliseconds = divmod(milliseconds, 1_000)
    separator = "," if srt else "."
    return f"{hours:02d}:{minutes:02d}:{secs:02d}{separator}{milliseconds:03d}"


def safe_prefix(value: str) -> str:
    """Return a filename stem; prevent path traversal via --prefix."""
    cleaned = re.sub(r"[^A-Za-z0-9._-]+", "_", value).strip("._-")
    if not cleaned or cleaned in {".", ".."}:
        raise ValueError("Prefix must contain at least one letter or number.")
    return cleaned[:100]


def main() -> int:
    parser = argparse.ArgumentParser(description="Transcribe audio/video locally with faster-whisper.")
    parser.add_argument("input", help="Path to an audio or video file")
    parser.add_argument("--model", default="small", choices=["tiny", "base", "small", "medium", "large-v3"])
    parser.add_argument("--language", default=None, help="Language code such as en or hi; omit to auto-detect")
    parser.add_argument("--device", default="auto", choices=["auto", "cpu", "cuda"])
    parser.add_argument("--compute-type", default="default", help="For example int8 on CPU or float16 on CUDA")
    parser.add_argument("--output-dir", default=".", help="Directory for generated files")
    parser.add_argument("--prefix", default=None, help="Optional output filename prefix")
    parser.add_argument("--prompt", default=None, help="Names or technical terms to guide recognition")
    parser.add_argument("--vad-filter", action="store_true", help="Filter long silences")
    args = parser.parse_args()

    source = Path(args.input).expanduser().resolve()
    if not source.is_file():
        parser.error(f"Input file not found: {source}")
    try:
        prefix = safe_prefix(args.prefix or source.stem)
    except ValueError as exc:
        parser.error(str(exc))
    output_dir = Path(args.output_dir).expanduser().resolve()
    output_dir.mkdir(parents=True, exist_ok=True)

    try:
        from faster_whisper import WhisperModel
    except ImportError:
        print("Missing dependency. Install with: python -m pip install -r requirements.txt", file=sys.stderr)
        return 2

    try:
        model = WhisperModel(args.model, device=args.device, compute_type=args.compute_type)
        segments, info = model.transcribe(
            str(source), language=args.language, initial_prompt=args.prompt,
            vad_filter=args.vad_filter, beam_size=5, word_timestamps=False,
        )
        rows = []
        for segment in segments:
            text = segment.text.strip()
            if text:
                rows.append({"start": round(float(segment.start), 3),
                             "end": round(float(segment.end), 3), "text": text})
        if not rows:
            print("No speech was recognized; no output files were written.", file=sys.stderr)
            return 1

        (output_dir / f"{prefix}.txt").write_text("\n".join(row["text"] for row in rows) + "\n", encoding="utf-8")
        srt_lines, vtt_lines = [], ["WEBVTT", ""]
        for index, row in enumerate(rows, 1):
            timing_srt = f"{timestamp(row['start'])} --> {timestamp(row['end'])}"
            timing_vtt = f"{timestamp(row['start'], False)} --> {timestamp(row['end'], False)}"
            srt_lines.extend([str(index), timing_srt, row["text"], ""])
            vtt_lines.extend([timing_vtt, row["text"], ""])
        (output_dir / f"{prefix}.srt").write_text("\n".join(srt_lines), encoding="utf-8")
        (output_dir / f"{prefix}.vtt").write_text("\n".join(vtt_lines), encoding="utf-8")
        metadata = {
            "source": source.name, "model": args.model, "language": info.language,
            "language_probability": round(float(info.language_probability), 4),
            "duration_seconds": round(float(info.duration), 3), "timestamp_level": "segment",
            "segments": rows,
        }
        (output_dir / f"{prefix}.json").write_text(
            json.dumps(metadata, ensure_ascii=False, indent=2) + "\n", encoding="utf-8"
        )
        print(f"Language: {info.language} ({info.language_probability:.0%} confidence)")
        print(f"Duration: {info.duration:.1f}s | Segments: {len(rows)}")
        print("Created: " + ", ".join(str(output_dir / f"{prefix}.{ext}") for ext in ["txt", "srt", "vtt", "json"]))
        return 0
    except Exception as exc:
        print(f"Transcription failed: {type(exc).__name__}: {exc}", file=sys.stderr)
        return 1


if __name__ == "__main__":
    raise SystemExit(main())
