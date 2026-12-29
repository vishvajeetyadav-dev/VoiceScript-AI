#!/usr/bin/env python3
"""Local VoiceScript transcription using faster-whisper. Outputs TXT/SRT/VTT/JSON."""
import argparse, json, re, sys
from pathlib import Path


def stamp(seconds: float, comma: bool = True) -> str:
    ms = max(0, round(seconds * 1000))
    h, ms = divmod(ms, 3_600_000); m, ms = divmod(ms, 60_000); s, ms = divmod(ms, 1000)
    sep = "," if comma else "."
    return f"{h:02d}:{m:02d}:{s:02d}{sep}{ms:03d}"


def main():
    ap = argparse.ArgumentParser(description="Transcribe audio/video with local Whisper.")
    ap.add_argument("input", help="Path to audio/video file")
    ap.add_argument("--model", default="small", choices=["tiny", "base", "small", "medium", "large-v3"])
    ap.add_argument("--language", default=None, help="Language code, e.g. en, hi; omit for auto-detection")
    ap.add_argument("--device", default="auto", choices=["auto", "cpu", "cuda"])
    ap.add_argument("--compute-type", default="default", help="e.g. int8 for CPU, float16 for CUDA")
    ap.add_argument("--output-dir", default=".")
    ap.add_argument("--prefix", default=None)
    ap.add_argument("--prompt", default=None, help="Names/technical terms to help recognition")
    ap.add_argument("--vad-filter", action="store_true", help="Filter long silences")
    args = ap.parse_args()
    source = Path(args.input).expanduser().resolve()
    if not source.is_file(): ap.error(f"Input file not found: {source}")
    outdir = Path(args.output_dir).expanduser().resolve(); outdir.mkdir(parents=True, exist_ok=True)
    prefix = args.prefix or source.stem
    try:
        from faster_whisper import WhisperModel
    except ImportError:
        print("Missing dependency. Install with: python -m pip install -r requirements.txt", file=sys.stderr); return 2
    try:
        model = WhisperModel(args.model, device=args.device, compute_type=args.compute_type)
        segments, info = model.transcribe(str(source), language=args.language, initial_prompt=args.prompt,
            vad_filter=args.vad_filter, beam_size=5, word_timestamps=False)
        rows = []
        for seg in segments:
            rows.append({"start": round(float(seg.start), 3), "end": round(float(seg.end), 3),
                         "text": seg.text.strip()})
        text = "\n".join(x["text"] for x in rows).strip()
        if not text: print("No speech was recognized.", file=sys.stderr); return 1
        (outdir / f"{prefix}.txt").write_text(text + "\n", encoding="utf-8")
        srt = []; vtt = ["WEBVTT", ""]
        for i, row in enumerate(rows, 1):
            line = row["text"]
            srt.extend([str(i), f"{stamp(row['start'])} --> {stamp(row['end'])}", line, ""])
            vtt.extend([f"{stamp(row['start'], False)} --> {stamp(row['end'], False)}", line, ""])
        (outdir / f"{prefix}.srt").write_text("\n".join(srt), encoding="utf-8")
        (outdir / f"{prefix}.vtt").write_text("\n".join(vtt), encoding="utf-8")
        metadata = {"source": source.name, "model": args.model, "language": info.language,
                    "language_probability": round(float(info.language_probability), 4),
                    "duration_seconds": round(float(info.duration), 3), "segments": rows}
        (outdir / f"{prefix}.json").write_text(json.dumps(metadata, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
        print(f"Language: {info.language} ({info.language_probability:.0%} confidence)")
        print(f"Duration: {info.duration:.1f}s | Segments: {len(rows)}")
        print("Created: " + ", ".join(str(outdir / f"{prefix}.{ext}") for ext in ["txt", "srt", "vtt", "json"]))
        return 0
    except Exception as exc:
        print(f"Transcription failed: {exc}", file=sys.stderr); return 1

if __name__ == "__main__": raise SystemExit(main())
