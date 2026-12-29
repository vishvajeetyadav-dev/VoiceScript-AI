# Example session (illustrative)

**Request**

Transcribe `team-meeting.mp3` in English. Give me TXT, SRT, VTT and JSON files.

**Expected workflow**

1. Confirm the file is supplied by the user and may be processed.
2. Use a suitable connected transcription tool if one is available and its file handling, cost and output are verified. Otherwise explain the local fallback and its model download before proceeding.
3. Run the local script, for example:

   `python scripts/transcribe.py team-meeting.mp3 --model small --language en --output-dir ./transcripts`

4. Check that all four files exist and report the detected language, duration, model and segment-level timestamp limitation.

**Illustrative TXT output**

Good morning, everyone. Let's begin with the project update.

**Illustrative SRT output**

```srt
1
00:00:00,000 --> 00:00:02,400
Good morning, everyone.

2
00:00:02,500 --> 00:00:05,200
Let's begin with the project update.
```

The text and timestamps above are examples only, not a claim that a real file was processed. Actual timestamps must come from the selected transcription engine.
