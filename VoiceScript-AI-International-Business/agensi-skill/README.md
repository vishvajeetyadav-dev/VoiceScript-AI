# VoiceScript Audio and Video Transcriber — Agensi package

A standalone Agensi skill for faithful audio/video transcription. The ZIP is structured with `SKILL.md` at its root.

## Included

- `SKILL.md` — agent workflow, capabilities, privacy rules and limitations.
- `scripts/transcribe.py` — local faster-whisper fallback.
- `requirements.txt` — runtime dependency declaration (dependencies are not bundled).
- `references/` — output and language guidance.
- `examples/` — sample request and illustrative output format.

## Local setup

Requires Python 3.10+ and terminal access. Install with `python -m pip install -r requirements.txt`. The first model run downloads model data.

Example: `python scripts/transcribe.py "meeting.mp3" --model small --output-dir ./transcripts`

For CPU: add `--device cpu --compute-type int8`. To set a known language, add `--language en` or `--language hi`.

## Important

The bundled script has not been validated against every codec or hardware setup. It produces segment-level timestamps, not word-level alignment. Actual transcription quality depends on recording quality, model choice and available compute.
