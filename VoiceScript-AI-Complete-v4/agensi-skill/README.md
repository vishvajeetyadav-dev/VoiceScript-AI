# VoiceScript Audio and Video Transcriber

Agensi Skill package for faithful audio/video transcription. It uses an available Agensi speech-to-text tool when one is suitable, or a bundled local `faster-whisper` script when the buyer's agent has terminal access.

## Local requirements

- Python 3.10+
- FFmpeg available on PATH
- Internet access for the first model download
- A shell-capable AI agent or terminal

Install and run:

```bash
python -m pip install -r requirements.txt
python transcribe.py "meeting.mp3" --model small --language en --output-dir ./transcripts
```

Outputs: `.txt`, `.srt`, `.vtt`, `.json`. Subtitle timing is based on actual Whisper segment timestamps; no synthetic timestamps are generated.

## Model choices

- `tiny` / `base`: faster, lower accuracy
- `small`: balanced default
- `medium`: slower, often better for Hindi and noisy recordings
- `large-v3`: highest resource demand

CPU example: `--device cpu --compute-type int8`. GPU users can try `--device cuda --compute-type float16`.

## Agensi submission

ZIP this folder so `SKILL.md` is at the ZIP root. Do not include a nested ZIP, virtual environment, model cache, `.git`, or `__pycache__`. In Agensi's submission form, declare Python 3.10+, terminal access, internet access for the first model download, and FFmpeg as requirements. Review the live Agensi tool catalog and add a suitable speech-to-text tool only if you have tested it; this skill does not invent tool IDs or schemas.
