---
name: VoiceScript Audio and Video Transcriber
description: Transcribe audio and video files into faithful TXT, SRT, VTT and JSON outputs with timestamps, language-aware formatting and Hinglish support.
summary: Turn recordings into editable transcripts and subtitle files without inventing words or timestamps.
version: 2.0.0
tags:
  - transcription
  - speech-to-text
  - subtitles
  - audio
  - video
keywords:
  - Whisper transcription
  - Hindi transcription
  - Hinglish transcript
  - SRT captions
  - VTT captions
use_cases:
  - Transcribe meetings, interviews, lectures and voice notes
  - Create timed subtitles for videos and social clips
  - Convert podcasts and recordings into searchable text
  - Transcribe English, Hindi and multilingual recordings
---

# VoiceScript Audio and Video Transcriber

## What this skill does

Turn a user-provided audio or video file into a faithful transcript. When timestamps are available, also create SRT, WebVTT and structured JSON files. Preserve the source language, names, numbers and code-switching.

## Workflow

1. Identify the input file and confirm the user has the right to process it. Accept common audio/video formats supported by FFmpeg and faster-whisper.
2. Ask for output preferences only when needed: language (auto-detect by default), Hindi script (Devanagari or Roman/Hinglish), verbatim or lightly cleaned text, and requested formats.
3. If the connected Agensi catalog offers a suitable speech-to-text tool, inspect it with Agensi `find_tools` using the job "transcribe this uploaded audio/video file with speech recognition and return segment timestamps". Check the actual tool description and accepted file input. Do not guess a tool ID or parameter schema.
4. If using an Agensi tool, upload the file through Agensi `upload_file` when required, quote the exact price with `quote_tool`, and run only after the agent's normal approval flow. Use `run_tool` with the quoted request. Follow asynchronous work with `check_job` and read large results with `read_result` if required. Never ask the buyer for an API key for a capability supplied by the Agensi tool.
5. If no suitable Agensi speech-to-text tool is available, use the bundled local Whisper script only when the agent has terminal access, Python 3.10+, internet for first-time model download, and FFmpeg. Explain that the model download is large and ask before installing dependencies or downloading a model. Run the script from the skill's own directory; it is self-contained and does not need a creator-hosted server.
6. Preserve an untouched raw transcript. Apply optional punctuation/paragraph cleanup to a separate copy only. Do not summarize unless requested.
7. Produce requested `.txt`, `.srt`, `.vtt` and `.json` files. SRT/VTT timestamps must come from real model segment timestamps. Never fabricate word-level timing when only segment timing exists.
8. For Hindi-English code-switching, preserve the spoken language. If the user requests Roman Hinglish, do not translate Hindi words into English; write the Hindi speech in Roman letters. If script preference is unclear and materially affects the result, ask one concise question.
9. Mark genuinely uncertain audio as `[unclear]` only when it cannot be resolved from context. Do not guess names, figures, dates or technical terms.
10. Report detected language, model/tool used, duration when available, output files, and any limitations.

## Privacy and safety

- Process only files the user provides or has permission to use.
- Do not upload media to unrelated services. For an Agensi tool, explain that the file is sent to the provider operating that tool and use its normal approval/consent flow.
- Do not claim that the creator can see or store the buyer's media.
- Do not impersonate speakers or clone voices. This skill is for transcription only.
- Do not claim legal, medical or financial transcription accuracy.

## Limitations

- Local mode requires a shell-capable agent, Python 3.10+, FFmpeg and model download access. It may be slow on CPU-only machines.
- Agensi tool availability and accepted file formats can change. Inspect the live catalog instead of assuming a fixed provider or schema.
- Word-level timestamps are only included if the engine actually returns them. The bundled local script writes segment timestamps.
- YouTube links are not downloaded by this skill. Ask the user for a media file or use an Agensi tool that explicitly supports public URLs.

## Example requests

- "Transcribe this Hindi voice note in Devanagari and create TXT and SRT files."
- "Make a verbatim Roman Hinglish transcript from this interview. Keep the English words in English."
- "Transcribe this podcast and export TXT, SRT, VTT and JSON with real segment timestamps."
- "Transcribe this lecture, preserve technical terms, and then create a separate summary."
