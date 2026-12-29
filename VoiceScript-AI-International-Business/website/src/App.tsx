import { useEffect, useRef, useState } from 'react';
import {
  AudioLines, AudioWaveform, Check, Clock3, Copy, Download,
  FileAudio, FileText, Globe2, History, Link2, LoaderCircle,
  Mic, Moon, Plus, ShieldCheck, Sparkles, Square, Sun,
  Trash2, Upload, WandSparkles, X
} from 'lucide-react';
import type { TranscriptRecord } from './types';
import { supabase, supabaseConfigured } from './lib-supabase';
import type { User } from '@supabase/supabase-js';

type SpeechRecognitionResultLike = { [index: number]: { transcript: string }; isFinal: boolean };
type SpeechRecognitionEventLike = { resultIndex: number; results: ArrayLike<SpeechRecognitionResultLike> };
type SpeechRecognitionLike = {
  lang: string; continuous: boolean; interimResults: boolean;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: ((event: { error: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void; stop: () => void;
};
type SpeechWindow = Window & {
  SpeechRecognition?: new () => SpeechRecognitionLike;
  webkitSpeechRecognition?: new () => SpeechRecognitionLike;
};

const HISTORY_KEY = 'voicescript-history-v2';
const MAX_FILE_BYTES = 20 * 1024 * 1024;

function readHistory(): TranscriptRecord[] {
  try { return JSON.parse(localStorage.getItem(HISTORY_KEY) || '[]') as TranscriptRecord[]; }
  catch { return []; }
}
function formatDate(value: string) {
  return new Date(value).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
}
function App() {
  const [history, setHistory] = useState<TranscriptRecord[]>(readHistory);
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [authMode, setAuthMode] = useState<'signin'|'signup'>('signin');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [authError, setAuthError] = useState('');
  const [authBusy, setAuthBusy] = useState(false);
  const [adminStats, setAdminStats] = useState<{users:number;proUsers:number;transcripts:number;transcriptions:number}|null>(null);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [transcript, setTranscript] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const [source, setSource] = useState<'browser' | 'whisper'>('whisper');
  const [busy, setBusy] = useState(false);
  const [recording, setRecording] = useState(false);
  const [interim, setInterim] = useState('');
  const [url, setUrl] = useState('');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [dark, setDark] = useState(true);
  const [tab, setTab] = useState<'upload' | 'link' | 'record'>('upload');
  const [language, setLanguage] = useState('en-US');
  const fileRef = useRef<HTMLInputElement>(null);
  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);

  useEffect(() => {
    if (!supabase) { setAuthReady(true); return; }
    supabase.auth.getSession().then(async ({ data }) => {
      const current = data.session?.user ?? null; setUser(current);
      if (current) await loadCloudHistory();
      setAuthReady(true);
    });
    const { data: listener } = supabase.auth.onAuthStateChange((_event, session) => {
      const current = session?.user ?? null; setUser(current);
      if (!current) { setHistory([]); setActiveId(null); setTranscript(''); }
      else { window.setTimeout(() => { void loadCloudHistory(); }, 0); }
    });
    return () => listener.subscription.unsubscribe();
  }, []);
  const loadCloudHistory = async () => {
    if (!supabase) return;
    const { data, error } = await supabase.from('transcripts').select('*').order('created_at', { ascending: false }).limit(100);
    if (!error && data) setHistory(data.map((r: any) => ({ id:r.id, title:r.title, text:r.content, createdAt:r.created_at, source:r.source })));
  };
  const submitAuth = async () => {
    if (!supabase) return; setAuthError(''); setAuthBusy(true);
    try {
      const result = authMode === 'signup' ? await supabase.auth.signUp({ email:email.trim(), password }) : await supabase.auth.signInWithPassword({ email:email.trim(), password });
      if (result.error) throw result.error;
      if (authMode === 'signup' && !result.data.session) setAuthError('Check your email to confirm your account, then sign in.');
    } catch (e) { setAuthError(e instanceof Error ? e.message : 'Authentication failed.'); } finally { setAuthBusy(false); }
  };
  const signOut = async () => { if (supabase) await supabase.auth.signOut(); };
  useEffect(() => { if (!user) localStorage.setItem(HISTORY_KEY, JSON.stringify(history)); }, [history, user]);
  useEffect(() => {
    if (notice) { const timer = window.setTimeout(() => setNotice(''), 3200); return () => window.clearTimeout(timer); }
  }, [notice]);

  const saveRecord = (text: string, title: string, via: TranscriptRecord['source']) => {
    const item: TranscriptRecord = { id: crypto.randomUUID(), title, text, createdAt: new Date().toISOString(), source: via };
    setHistory(prev => [item, ...prev].slice(0, 100));
    if (supabase && user) void supabase.from('transcripts').upsert({ id:item.id, user_id:user.id, title:item.title, content:item.text, source:item.source, created_at:item.createdAt });
    setActiveId(item.id);
    setTranscript(text);
  };
  const chooseFile = (chosen?: File) => {
    if (!chosen) return;
    setError(''); setNotice('');
    if (chosen.size > MAX_FILE_BYTES) { setError('This file is larger than 20 MB. Please choose a smaller audio file.'); return; }
    if (!chosen.type.startsWith('audio/') && !/\.(mp3|wav|m4a|webm|ogg|flac|aac)$/i.test(chosen.name)) {
      setError('Please select a supported audio file (MP3, WAV, M4A, WEBM, OGG, FLAC or AAC).'); return;
    }
    setFile(chosen); setTab('upload');
  };
  const transcribeFile = async () => {
    if (!file) { setError('Choose an audio file first.'); return; }
    setError(''); setBusy(true);
    try {
      const base64 = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result).split(',')[1] || '');
        reader.onerror = () => reject(new Error('Could not read this audio file.'));
        reader.readAsDataURL(file);
      });
      const { data: sessionData } = await supabase!.auth.getSession();
      const response = await fetch('/.netlify/functions/transcribe', {
        method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${sessionData.session?.access_token || ''}` },
        body: JSON.stringify({ audio: base64, filename: file.name, language })
      });
      const data = await response.json() as { text?: string; error?: string };
      if (!response.ok) throw new Error(data.error || 'Transcription failed. Check your API configuration.');
      const result = data.text?.trim();
      if (!result) throw new Error('No speech was detected in this audio.');
      saveRecord(result, file.name, 'Whisper');
      setNotice('Transcription completed successfully.');
    } catch (e) { setError(e instanceof Error ? e.message : 'Something went wrong.'); }
    finally { setBusy(false); }
  };
  const transcribeLink = async () => {
    if (!url.trim()) { setError('Paste a YouTube video URL or a direct HTTPS audio file URL first.'); return; }
    setError(''); setBusy(true);
    try {
      let isYouTube = false;
      try { const parsed = new URL(url.trim()); isYouTube = parsed.protocol === 'https:' && /(^|\.)((youtube\.com)|(youtu\.be))$/i.test(parsed.hostname.replace(/^www\./i, '')); } catch { throw new Error('Please enter a valid HTTPS URL.'); }
      const endpoint = isYouTube ? '/.netlify/functions/transcribe-youtube' : '/.netlify/functions/transcribe-link';
      const { data: sessionData } = await supabase!.auth.getSession();
      const response = await fetch(endpoint, {
        method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${sessionData.session?.access_token || ''}` }, body: JSON.stringify({ url: url.trim(), language })
      });
      const data = await response.json() as { text?: string; error?: string };
      if (!response.ok) throw new Error(data.error || 'Could not transcribe this link.');
      const result = data.text?.trim();
      if (!result) throw new Error('No speech was detected.');
      saveRecord(result, isYouTube ? 'YouTube video transcript' : (url.trim().split('/').pop()?.split('?')[0] || 'Audio from link'), isYouTube ? 'YouTube captions' : 'Link');
      setNotice('Link transcription completed.');
    } catch (e) { setError(e instanceof Error ? e.message : 'Something went wrong.'); }
    finally { setBusy(false); }
  };
  const startRecording = () => {
    setError(''); setTranscript(''); setInterim('');
    const Constructor = (window as SpeechWindow).SpeechRecognition || (window as SpeechWindow).webkitSpeechRecognition;
    if (!Constructor) { setError('Browser speech recognition is not supported here. Try Chrome or Edge, or upload audio for Whisper transcription.'); return; }
    const recognition = new Constructor();
    recognition.lang = language; recognition.continuous = true; recognition.interimResults = true;
    recognition.onresult = event => {
      let finalText = ''; let interimText = '';
      for (let i = event.resultIndex; i < event.results.length; i++) {
        const segment = event.results[i][0]?.transcript || '';
        if (event.results[i].isFinal) finalText += segment + ' '; else interimText += segment;
      }
      if (finalText) setTranscript(prev => `${prev}${finalText}`);
      setInterim(interimText);
    };
    recognition.onerror = event => { setError(`Microphone recognition error: ${event.error}. Check microphone permission and try again.`); setRecording(false); };
    recognition.onend = () => setRecording(false);
    recognitionRef.current = recognition;
    try { recognition.start(); setRecording(true); setTab('record'); }
    catch { setError('Could not start recording. Please check microphone permission.'); }
  };
  const stopRecording = () => {
    recognitionRef.current?.stop();
    setRecording(false);
    setInterim('');
    const finalText = transcript.trim();
    if (finalText) {
      saveRecord(finalText, `Recording ${new Date().toLocaleString()}`, 'Browser');
      setNotice('Recording saved to your cloud workspace.');
    } else {
      setNotice('Recording stopped. No speech was captured.');
    }
  };
  const openRecord = (item: TranscriptRecord) => { setActiveId(item.id); setTranscript(item.text); setFile(null); setError(''); };
  const deleteRecord = (id: string) => {
    setHistory(prev => prev.filter(item => item.id !== id));
    if (supabase && user) void supabase.from('transcripts').delete().eq('id', id);
    if (activeId === id) { setActiveId(null); setTranscript(''); }
  };
  const copyText = async () => {
    if (!transcript.trim()) return;
    try { await navigator.clipboard.writeText(transcript); setNotice('Copied to clipboard.'); }
    catch { setError('Clipboard access was blocked by your browser. Select and copy the text manually.'); }
  };
  const downloadText = () => {
    if (!transcript.trim()) return;
    const blob = new Blob([transcript], { type: 'text/plain;charset=utf-8' });
    const href = URL.createObjectURL(blob); const a = document.createElement('a');
    a.href = href; a.download = 'voicescript-transcript.txt'; a.click(); URL.revokeObjectURL(href);
  };
  const newTranscript = () => { setActiveId(null); setTranscript(''); setFile(null); setError(''); setTab('upload'); };
  const activeRecord = history.find(item => item.id === activeId);
  const filteredHistory = history;
  const words = transcript.trim() ? transcript.trim().split(/\s+/).length : 0;

  if (!authReady) return <div className="auth-screen"><div className="auth-card">Loading your workspace…</div></div>;
  if (!supabaseConfigured || !supabase) return <div className="auth-screen"><div className="auth-card"><div className="brand"><div className="brand-mark"><AudioWaveform size={21}/></div><span>VoiceScript<span className="brand-ai"> AI</span></span></div><h1>Connect your workspace</h1><p>Add your Supabase project URL and anon key to the Netlify environment and local <code>.env</code> file. Then run the SQL migration in <code>supabase/migrations/001_initial_saas.sql</code>.</p></div></div>;
  if (!user) return <div className="auth-screen"><div className="auth-card"><div className="brand"><div className="brand-mark"><AudioWaveform size={21}/></div><span>VoiceScript<span className="brand-ai"> AI</span></span></div><h1>{authMode === 'signin' ? 'Welcome back' : 'Create your account'}</h1><p>Sign in to securely save transcripts and access your workspace across devices.</p><label>Email<input type="email" value={email} onChange={e=>setEmail(e.target.value)} placeholder="you@example.com"/></label><label>Password<input type="password" value={password} onChange={e=>setPassword(e.target.value)} placeholder="At least 8 characters"/></label>{authError && <p className="auth-error">{authError}</p>}<button className="primary-button full" disabled={authBusy || !email || password.length < 8} onClick={()=>void submitAuth()}>{authBusy ? 'Please wait…' : authMode === 'signin' ? 'Sign in' : 'Create account'}</button><button className="auth-switch" onClick={()=>{setAuthMode(authMode==='signin'?'signup':'signin');setAuthError('');}}>{authMode === 'signin' ? 'New here? Create an account' : 'Already registered? Sign in'}</button></div></div>;

  return (
    <div className={dark ? 'app dark' : 'app light'}>
      <aside className="sidebar">
        <div className="brand"><div className="brand-mark"><AudioWaveform size={21}/></div><span>VoiceScript<span className="brand-ai"> AI</span></span></div>
        <button className="new-button" onClick={newTranscript}><Plus size={17}/> New transcription</button>
        <div className="side-label">WORKSPACE</div>
        <button className="nav-item selected"><AudioLines size={17}/> Transcribe <span className="nav-dot"/></button>
        <div className="history-heading"><span className="side-label">RECENT HISTORY</span><History size={15}/></div>
        <div className="history-list">
          {filteredHistory.length ? filteredHistory.slice(0, 12).map(item => (
            <button key={item.id} className={`history-item ${activeId === item.id ? 'active' : ''}`} onClick={() => openRecord(item)}>
              <FileText size={15}/><span><strong>{item.title}</strong><small>{formatDate(item.createdAt)} · {item.source}</small></span>
              <span className="delete-mini" onClick={e => { e.stopPropagation(); deleteRecord(item.id); }}><Trash2 size={13}/></span>
            </button>
          )) : <p className="empty-history">Your transcripts will appear here.</p>}
        </div>
        <div className="sidebar-bottom">
          <div className="privacy-note"><ShieldCheck size={16}/><span><b>Your work stays yours</b><small>Your transcripts sync securely to your account.</small></span></div>
          <div className="profile"><div className="avatar">{(user.email||'VS').slice(0,2).toUpperCase()}</div><span><b>{user.email}</b><small>Cloud account</small></span><button className="signout-mini" onClick={()=>void signOut()}>Sign out</button></div>
        </div>
      </aside>

      <main className="main">
        <header className="topbar">
          <div className="breadcrumb">Workspace <span>/</span> <b>Transcribe</b></div>
          <div className="top-actions"><span className="secure-label"><span/> All systems ready</span><button className="icon-button" title="Toggle theme" onClick={() => setDark(!dark)}>{dark ? <Sun size={18}/> : <Moon size={18}/>}</button><button className="billing-button" onClick={async()=>{const {data}=await supabase!.auth.getSession();const r=await fetch('/.netlify/functions/create-checkout',{method:'POST',headers:{Authorization:`Bearer ${data.session?.access_token||''}`}});const j=await r.json();if(j.url)window.location.href=j.url;else setError(j.error||'Billing unavailable');}}>Upgrade</button><button className="admin-button" onClick={async()=>{const {data}=await supabase!.auth.getSession();const r=await fetch('/.netlify/functions/admin-stats',{headers:{Authorization:`Bearer ${data.session?.access_token||''}`}});const j=await r.json();if(r.ok)setAdminStats(j);else setError(j.error||'Admin access unavailable');}}>Admin</button><button className="admin-button" onClick={async()=>{const {data}=await supabase!.auth.getSession();const r=await fetch('/.netlify/functions/create-portal',{method:'POST',headers:{Authorization:`Bearer ${data.session?.access_token||''}`}});const j=await r.json();if(j.url)window.location.href=j.url;else setError(j.error||'Billing portal unavailable');}}>Billing</button><div className="avatar small">{(user.email||'VS').slice(0,2).toUpperCase()}</div></div>
        </header>
        <div className="content">
          <section className="welcome">
            <div><div className="eyebrow"><Sparkles size={14}/> YOUR PERSONAL AI TRANSCRIBER</div><h1>Turn your audio into <span>words.</span></h1><p>Capture ideas, convert recordings, and make every word searchable.</p></div>
            <div className="welcome-art"><div className="art-circle"><AudioWaveform size={42}/></div><span className="art-dot dot-one"/><span className="art-dot dot-two"/></div>
          </section>
          {adminStats && <section className="admin-overview"><div><b>Admin overview</b><button onClick={()=>setAdminStats(null)}>Close</button></div><span>Users <strong>{adminStats.users}</strong></span><span>Pro users <strong>{adminStats.proUsers}</strong></span><span>Transcripts <strong>{adminStats.transcripts}</strong></span><span>Transcription runs <strong>{adminStats.transcriptions}</strong></span></section>}
          <section className="workspace-grid">
            <div className="left-column">
              <div className="panel input-panel">
                <div className="panel-head"><div><h2>Start transcribing</h2><p>Choose how you want to bring in your audio.</p></div><span className="step-pill">STEP 01</span></div>
                <div className="tabs">
                  <button className={tab === 'upload' ? 'tab active' : 'tab'} onClick={() => { setTab('upload'); setError(''); }}><Upload size={16}/> Upload file</button>
                  <button className={tab === 'link' ? 'tab active' : 'tab'} onClick={() => { setTab('link'); setError(''); }}><Link2 size={16}/> Paste link</button>
                  <button className={tab === 'record' ? 'tab active' : 'tab'} onClick={() => { setTab('record'); setError(''); }}><Mic size={16}/> Record</button>
                </div>
                {tab === 'upload' && <div className="tab-content">
                  <button className={`dropzone ${file ? 'has-file' : ''}`} onClick={() => fileRef.current?.click()} onDragOver={e => e.preventDefault()} onDrop={e => { e.preventDefault(); chooseFile(e.dataTransfer.files[0]); }}>
                    <input ref={fileRef} type="file" accept="audio/*,.mp3,.wav,.m4a,.webm,.ogg,.flac,.aac" hidden onChange={e => chooseFile(e.target.files?.[0])}/>
                    <span className="upload-icon"><FileAudio size={23}/></span>
                    <strong>{file ? file.name : 'Drop your audio file here'}</strong>
                    <span>{file ? `${(file.size / 1024 / 1024).toFixed(2)} MB · Click to change` : 'or click to browse from your device'}</span>
                    <small>MP3, WAV, M4A, WEBM, OGG · Max 20 MB</small>
                  </button>
                  <div className="options-row"><label>Transcription engine<select value={source} onChange={e => setSource(e.target.value as 'browser' | 'whisper')}><option value="whisper">OpenAI Whisper · High accuracy</option><option value="browser">Browser speech recognition</option></select></label><label>Language<select value={language} onChange={e => setLanguage(e.target.value)}><option value="en-US">English (US)</option><option value="en-GB">English (UK)</option><option value="hi-IN">Hindi</option><option value="es-ES">Spanish</option><option value="fr-FR">French</option><option value="de-DE">German</option><option value="pt-BR">Portuguese</option><option value="ja-JP">Japanese</option></select></label></div>
                  <button className="primary-button full" disabled={!file || busy} onClick={() => source === 'whisper' ? void transcribeFile() : setError('For browser recognition, use the Record tab and speak into your microphone.')} >{busy ? <><LoaderCircle className="spin" size={17}/> Transcribing...</> : <><WandSparkles size={17}/> Transcribe audio <span>→</span></>}</button>
                  {source === 'browser' && <p className="hint">Browser speech recognition works with live microphone input. Use the Record tab to start.</p>}
                </div>}
                {tab === 'link' && <div className="tab-content link-content">
                  <div className="link-symbol"><Globe2 size={22}/></div><h3>Transcribe from a URL</h3><p>Paste a YouTube video URL (public captions required) or a direct HTTPS audio-file URL.</p>
                  <label className="url-label">AUDIO FILE URL</label><div className="url-input"><Link2 size={17}/><input value={url} onChange={e => setUrl(e.target.value)} placeholder="https://www.youtube.com/watch?v=... or https://example.com/podcast.mp3"/></div>
                  <div className="options-row"><label>Language<select value={language} onChange={e => setLanguage(e.target.value)}><option value="en-US">English (US)</option><option value="hi-IN">Hindi</option><option value="en-GB">English (UK)</option><option value="es-ES">Spanish</option><option value="fr-FR">French</option></select></label></div>
                  <button className="primary-button full" disabled={!url.trim() || busy} onClick={() => void transcribeLink()}>{busy ? <><LoaderCircle className="spin" size={17}/> Fetching & transcribing...</> : <><Sparkles size={17}/> Transcribe link <span>→</span></>}</button>
                  <p className="hint">YouTube: works only when captions are publicly available. Other sites: use a direct public audio-file URL (MP3, WAV, M4A, WEBM, OGG, FLAC or AAC). This does not download video files.</p>
                </div>}
                {tab === 'record' && <div className="tab-content record-content">
                  <div className={`record-orb ${recording ? 'recording' : ''}`}><div><Mic size={28}/></div></div>
                  <h3>{recording ? 'Listening to you...' : 'Record with your microphone'}</h3><p>{recording ? 'Speak naturally. Your words will appear in the transcript panel.' : 'Allow microphone access and start speaking. Browser speech recognition is used.'}</p>
                  <label className="language-inline">Recognition language <select value={language} onChange={e => setLanguage(e.target.value)}><option value="en-US">English (US)</option><option value="hi-IN">Hindi</option><option value="en-GB">English (UK)</option><option value="es-ES">Spanish</option></select></label>
                  {!recording ? <button className="primary-button record-button" onClick={startRecording}><Mic size={17}/> Start recording</button> : <button className="stop-button" onClick={stopRecording}><Square size={15} fill="currentColor"/> Stop recording</button>}
                  {recording && <div className="live-indicator"><span/> LIVE RECORDING</div>}
                </div>}
                {error && <div className="error-message"><X size={15}/>{error}</div>}
              </div>
              <div className="tip-card"><div className="tip-icon"><Sparkles size={18}/></div><div><b>A little tip for better results</b><p>Use a clear audio recording with minimal background noise. For long files, split them into smaller parts for smoother processing.</p></div></div>
            </div>
            <div className="right-column">
              <div className="panel transcript-panel">
                <div className="panel-head transcript-head"><div><h2>Your transcript</h2><p>{activeRecord ? activeRecord.title : 'Your converted text will appear here.'}</p></div><span className="live-badge"><span/> {recording ? 'LIVE' : 'READY'}</span></div>
                <div className="transcript-toolbar"><div className="word-count"><FileText size={14}/>{words} words <span>·</span> {transcript.length} characters</div><div className="toolbar-actions"><button title="Copy text" disabled={!transcript.trim()} onClick={() => void copyText()}><Copy size={15}/></button><button title="Download text" disabled={!transcript.trim()} onClick={downloadText}><Download size={15}/></button></div></div>
                <textarea className="transcript-editor" value={transcript + (interim ? `${transcript ? ' ' : ''}${interim}` : '')} onChange={e => { setTranscript(e.target.value); setActiveId(null); }} placeholder="Your transcript will appear here...

Upload an audio file, paste a direct audio link, or record your voice to get started." />
                <div className="transcript-footer"><span><span className="status-dot"/> Cloud workspace</span><button disabled={!transcript.trim()} onClick={() => { saveRecord(transcript, `Edited transcript ${new Date().toLocaleString()}`, 'Browser'); setNotice('Transcript saved to history.'); }}>Save to history <Check size={14}/></button></div>
              </div>
              <div className="stats-row">
                <div className="stat-card"><div className="stat-icon purple"><FileText size={17}/></div><div><small>TOTAL TRANSCRIPTS</small><b>{history.length}</b></div></div>
                <div className="stat-card"><div className="stat-icon blue"><Clock3 size={17}/></div><div><small>WORDS WRITTEN</small><b>{history.reduce((sum, item) => sum + (item.text.trim() ? item.text.trim().split(/\s+/).length : 0), 0).toLocaleString()}</b></div></div>
              </div>
            </div>
          </section>
          <footer className="footer"><span>© 2026 VoiceScript AI</span><span>Made for your ideas <span className="heart">✦</span></span><span>Private workspace · Cloud sync enabled</span></footer>
        </div>
      </main>
      {notice && <div className="toast"><Check size={16}/>{notice}</div>}
    </div>
  );
}
export default App;