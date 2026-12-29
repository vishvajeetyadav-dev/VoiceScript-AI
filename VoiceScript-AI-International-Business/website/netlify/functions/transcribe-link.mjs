import { lookup } from 'node:dns/promises';
import { isIP } from 'node:net';
import { authorize } from './_shared/auth.mjs';
const MAX_BYTES = 20 * 1024 * 1024;
const json = (statusCode, payload) => ({
  statusCode,
  headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' },
  body: JSON.stringify(payload)
});

function privateAddress(address) {
  if (isIP(address) === 4) {
    const a = address.split('.').map(Number);
    return a[0] === 0 || a[0] === 10 || a[0] === 127 || a[0] >= 224 ||
      (a[0] === 169 && a[1] === 254) || (a[0] === 172 && a[1] >= 16 && a[1] <= 31) ||
      (a[0] === 192 && a[1] === 168) || (a[0] === 100 && a[1] >= 64 && a[1] <= 127);
  }
  if (isIP(address) === 6) {
    const value = address.toLowerCase();
    return value === '::' || value === '::1' || value.startsWith('fc') || value.startsWith('fd') ||
      value.startsWith('fe8') || value.startsWith('fe9') || value.startsWith('fea') || value.startsWith('feb') || value.startsWith('::ffff:');
  }
  return true;
}

const allowedExtensions = /\.(mp3|wav|m4a|webm|ogg|flac|aac)(\?.*)?$/i;

export const handler = async (event) => {
  if (event.httpMethod !== 'POST') return json(405, { error: 'Method not allowed.' });
  const auth = await authorize(event, true);
  if (auth.response) return auth.response;
  const key = process.env.OPENAI_API_KEY;
  if (!key) return json(503, { error: 'The transcription service is not configured. Add OPENAI_API_KEY in Netlify environment variables.' });
  try {
    const { url, language } = JSON.parse(event.body || '{}');
    let parsed;
    try { parsed = new URL(url); } catch { return json(400, { error: 'Please enter a valid audio URL.' }); }
    if (parsed.protocol !== 'https:' || (parsed.port && parsed.port !== '443')) return json(400, { error: 'Only standard HTTPS audio links are accepted.' });
    if (parsed.username || parsed.password) return json(400, { error: 'URLs containing credentials are not accepted.' });
    const host = parsed.hostname.toLowerCase();
    if (host === 'localhost' || host.endsWith('.localhost') || host.endsWith('.local')) return json(400, { error: 'Private or local network addresses are not accepted.' });
    const resolved = isIP(host) ? [{ address: host }] : await lookup(host, { all: true, verbatim: true });
    if (!resolved.length || resolved.some(item => privateAddress(item.address))) return json(400, { error: 'Private, local or reserved network addresses are not accepted.' });
    if (!allowedExtensions.test(parsed.pathname + parsed.search)) return json(400, { error: 'Use a direct audio file URL ending in MP3, WAV, M4A, WEBM, OGG, FLAC or AAC. Video platform pages are not supported.' });
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 25000);
    let audioResponse;
    try { audioResponse = await fetch(parsed.toString(), { signal: controller.signal, redirect: 'error' }); }
    finally { clearTimeout(timeout); }
    if (!audioResponse.ok) return json(400, { error: `The audio host returned HTTP ${audioResponse.status}. Make sure the file is public.` });
    const contentType = (audioResponse.headers.get('content-type') || '').toLowerCase();
    if (contentType && !contentType.startsWith('audio/') && !contentType.includes('octet-stream')) return json(415, { error: 'The link did not return an audio file.' });
    const declaredSize = Number(audioResponse.headers.get('content-length') || 0);
    if (declaredSize > MAX_BYTES) return json(413, { error: 'The linked audio file is larger than 20 MB.' });
    const bytes = Buffer.from(await audioResponse.arrayBuffer());
    if (!bytes.length || bytes.length > MAX_BYTES) return json(413, { error: 'The linked audio file is empty or larger than 20 MB.' });
    const filename = parsed.pathname.split('/').pop() || 'linked-audio.mp3';
    const form = new FormData();
    form.append('file', new Blob([bytes]), filename);
    form.append('model', 'whisper-1');
    if (typeof language === 'string' && /^[a-z]{2}(-[A-Z]{2})?$/.test(language)) form.append('language', language.split('-')[0]);
    const response = await fetch('https://api.openai.com/v1/audio/transcriptions', {
      method: 'POST', headers: { Authorization: `Bearer ${key}` }, body: form
    });
    const result = await response.json();
    if (!response.ok) return json(response.status, { error: result.error?.message || 'OpenAI transcription request failed.' });
    return json(200, { text: result.text || '' });
  } catch (error) {
    console.error('Link transcription error:', error);
    return json(500, { error: 'Unable to fetch or transcribe this link. The host may block server requests.' });
  }
};