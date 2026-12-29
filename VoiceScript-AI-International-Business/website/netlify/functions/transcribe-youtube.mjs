import { authorize } from './_shared/auth.mjs';
const json = (statusCode, payload) => ({
  statusCode,
  headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' },
  body: JSON.stringify(payload)
});
const decode = (value = '') => value
  .replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#39;/g, "'")
  .replace(/&lt;/g, '<').replace(/&gt;/g, '>');
function videoId(input) {
  const u = new URL(input);
  if (u.protocol !== 'https:') throw new Error('Only HTTPS YouTube URLs are accepted.');
  if (u.hostname === 'youtu.be') return u.pathname.split('/').filter(Boolean)[0] || '';
  if (!/(^|\.)youtube\.com$/i.test(u.hostname)) throw new Error('Use a YouTube or youtu.be URL.');
  if (u.pathname === '/watch') return u.searchParams.get('v') || '';
  const parts = u.pathname.split('/').filter(Boolean);
  return ['shorts','embed','live'].includes(parts[0]) ? (parts[1] || '') : '';
}
function extractJson(html) {
  const marker = 'ytInitialPlayerResponse =';
  const at = html.indexOf(marker);
  if (at < 0) return null;
  const start = html.indexOf('{', at + marker.length);
  if (start < 0) return null;
  let depth = 0, inString = false, escaped = false;
  for (let i = start; i < html.length; i++) {
    const c = html[i];
    if (inString) { if (escaped) escaped = false; else if (c === '\\') escaped = true; else if (c === '"') inString = false; continue; }
    if (c === '"') inString = true;
    else if (c === '{') depth++;
    else if (c === '}' && --depth === 0) return JSON.parse(html.slice(start, i + 1));
  }
  return null;
}
export const handler = async (event) => {
  if (event.httpMethod !== 'POST') return json(405, { error: 'Method not allowed.' });
  const auth = await authorize(event, true);
  if (auth.response) return auth.response;
  try {
    const body = JSON.parse(event.body || '{}');
    if (typeof body.url !== 'string') return json(400, { error: 'YouTube URL is missing.' });
    let id;
    try { id = videoId(body.url.trim()); } catch (e) { return json(400, { error: e.message }); }
    if (!/^[A-Za-z0-9_-]{11}$/.test(id)) return json(400, { error: 'This does not look like a valid YouTube video URL.' });
    const page = await fetch(`https://www.youtube.com/watch?v=${id}`, { headers: { 'User-Agent': 'Mozilla/5.0 VoiceScriptAI/3.0' }, redirect: 'error', signal: AbortSignal.timeout(15000) });
    if (!page.ok) return json(400, { error: 'YouTube could not provide this video page. It may be private, age-restricted or unavailable.' });
    const player = extractJson(await page.text());
    const tracks = player?.captions?.playerCaptionsTracklistRenderer?.captionTracks || [];
    if (!tracks.length) return json(422, { error: 'No publicly accessible captions were found for this video. Try an audio upload or a direct audio link instead.' });
    const wanted = typeof body.language === 'string' ? body.language.split('-')[0].toLowerCase() : 'en';
    const track = tracks.find(t => (t.languageCode || '').toLowerCase().startsWith(wanted)) || tracks.find(t => !t.kind) || tracks[0];
    const captionUrl = new URL(track.baseUrl);
    if (captionUrl.hostname !== 'www.youtube.com' && captionUrl.hostname !== 'youtube.com') return json(400, { error: 'Unexpected caption host.' });
    captionUrl.searchParams.set('fmt', 'srv3');
    const cap = await fetch(captionUrl, { redirect: 'error', signal: AbortSignal.timeout(15000) });
    if (!cap.ok) return json(502, { error: 'YouTube captions could not be retrieved right now.' });
    const xml = await cap.text();
    const chunks = [...xml.matchAll(/<text\b[^>]*>([\s\S]*?)<\/text>/g)].map(m => decode(m[1].replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim())).filter(Boolean);
    const text = chunks.join(' ').trim();
    if (!text) return json(422, { error: 'The caption track was empty.' });
    return json(200, { text, source: 'YouTube captions', language: track.languageCode || 'unknown', note: 'Transcript is based on captions already made available by the video publisher or YouTube.' });
  } catch (error) {
    console.error('YouTube captions error:', error);
    return json(500, { error: 'Unable to retrieve captions. The video may be restricted or YouTube may have changed its page format.' });
  }
};
