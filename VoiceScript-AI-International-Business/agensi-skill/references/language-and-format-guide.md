# Language and format guide

- Auto-detect language unless the user specifies a language code.
- Hindi: ask whether Devanagari or Roman Hinglish is preferred when the distinction is important.
- Code-switching: preserve the words in the language spoken; do not translate unless asked.
- Verbatim: preserve repetitions and false starts when audible.
- Cleaned transcript: create a separate copy; retain the raw transcript.
- SRT/VTT: use engine-provided segment start and end times. Do not infer word-level timing.
- JSON: retain source, model, detected language, confidence, duration and segment data when available.
