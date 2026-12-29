# VoiceScript AI Website

React 18 + TypeScript + Vite frontend, Netlify Functions backend, Supabase authentication/cloud transcript storage and Stripe subscription integration.

See the repository root `README.md` for full setup, database migration, Netlify secrets, Stripe webhook and production checklist.

## Quick start

```bash
cp .env.example .env
npm install
npm run dev
```

Set `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` in `.env`. For full local API testing, run with Netlify CLI (`npx netlify dev`) and configure the server-only environment variables from `.env.example`.
