import { authorize } from './_shared/auth.mjs';
const MAX_BYTES = 20 * 1024 * 1024;
const json = (statusCode, payload) => ({
  statusCode,
  headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' },
  body: JSON.stringify(payload)
});

export const handler = async (event) => {
  if (event.httpMethod !== 'POST') return json(405, { error: 'Method not allowed.' });
  const auth = await authorize(event, true);
  if (auth.response) return auth.response;
  const key = process.env.OPENAI_API_KEY;
  if (!key) return json(503, { error: 'The transcription service is not configured. Add OPENAI_API_KEY in your Netlify environment variables.' });
  try {
    const body = JSON.parse(event.body || '{}');
    if (typeof body.audio !== 'string' || !body.audio) return json(400, { error: 'Audio data is missing.' });
    const buffer = Buffer.from(body.audio, 'base64');
    if (!buffer.length || buffer.length > MAX_BYTES) return json(413, { error: 'Audio must be smaller than 20 MB.' });
    const filename = typeof body.filename === 'string' ? body.filename.replace(/[^a-zA-Z0-9._-]/g, '_').slice(0, 100) : 'recording.webm';
    const form = new FormData();
    form.append('file', new Blob([buffer]), filename);
    form.append('model', 'whisper-1');
    if (typeof body.language === 'string' && /^[a-z]{2}(-[A-Z]{2})?$/.test(body.language)) form.append('language', body.language.split('-')[0]);
    const response = await fetch('https://api.openai.com/v1/audio/transcriptions', {
      method: 'POST', headers: { Authorization: `Bearer ${key}` }, body: form
    });
    const result = await response.json();
    if (!response.ok) return json(response.status, { error: result.error?.message || 'OpenAI transcription request failed.' });
    return json(200, { text: result.text || '' });
  } catch (error) {
    console.error('Transcription error:', error);
    return json(500, { error: 'Unable to process this audio. Please try again.' });
  }
};