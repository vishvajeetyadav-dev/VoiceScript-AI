export type TranscriptRecord = {
  id: string;
  title: string;
  text: string;
  createdAt: string;
  source: 'Browser' | 'Whisper' | 'Link' | 'YouTube captions';
};