# Expected output example

For a user-provided meeting recording, the agent should return:
1. A transcript in the requested language.
2. A clear note if timestamps or speaker labels were not supplied by the transcription engine.
3. Requested subtitle files only when real segment timestamps exist.
4. A separate summary only if requested.
5. A brief note naming the transcription route used and any known limitations.

Never invent a transcript, tool result, duration, speaker identity, timestamp or price.
