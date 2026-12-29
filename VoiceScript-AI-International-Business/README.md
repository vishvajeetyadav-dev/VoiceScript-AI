# VoiceScript AI — International Product & Services Bundle

This bundle contains three related deliverables under the VoiceScript AI brand:

1. `website/` — the transcription SaaS application (React + Vite + Supabase + Netlify Functions).
2. `agensi-skill/` — a standalone agent skill package. For the marketplace upload, use the separate `VoiceScript-AI-Agensi-Skill.zip` generated from `agensi-skill/`.
3. `agency-website/` — an international AI automation studio website with a working enquiry endpoint that stores leads in Supabase.

Target positioning: USA first, then UK, Canada and Australia. The site does not target Indian customers.

## Important status

This is a rebuilt source bundle, not a claim that all integrations are live or production-certified. Provider credentials, database setup, payment configuration, deployment and end-to-end tests must be completed by the owner. The SaaS currently relies on Supabase, OpenAI and Stripe-compatible checkout functions. Confirm that your chosen payment provider can onboard your business and pay out to your country before enabling paid plans. Never commit real keys to GitHub.

## 1. SaaS setup

```bash
cd website
cp .env.example .env
npm install
npm run dev
```

Set browser-safe values in `.env`:
- `VITE_SUPABASE_URL`
- `VITE_SUPABASE_ANON_KEY`

Configure the server-only Netlify environment variables from `website/.env.example`. Apply migrations in order:
- `website/supabase/migrations/001_initial_saas.sql`
- `website/supabase/migrations/002_agency_leads.sql`

Build with `npm run build`. Deploy the `website/` directory to Netlify. The Netlify functions are in `website/netlify/functions/`.

## 2. Agensi skill setup

The standalone skill source is in `agensi-skill/`. It requires Python 3.10+ and faster-whisper for its local fallback. Review the skill instructions and run its sample workflow before uploading. YouTube URLs are not downloaded by the bundled local script; do not advertise that capability.

To make a clean upload archive from the repository root:

```bash
python tools/package-agensi.py
```

The resulting archive is `dist/VoiceScript-AI-Agensi-Skill.zip`, with `SKILL.md` at ZIP root.

## 3. Agency website setup

Deploy `agency-website/` as its own Netlify site. Configure these server-side Netlify environment variables:
- `SUPABASE_URL`
- `SUPABASE_SERVICE_ROLE_KEY`
- `APP_URL` (the exact deployed agency website origin, e.g. `https://your-domain.example`)

Apply the `002_agency_leads.sql` migration to the same Supabase project (after `001_initial_saas.sql`). The service-role key must never be prefixed with `VITE_` or exposed in browser code.

## 4. Security and launch checklist

- Replace all placeholder environment values with real credentials in provider dashboards.
- Keep `.env`, service-role keys, OpenAI keys and Stripe secrets out of Git.
- Configure Supabase Auth email confirmation and review RLS policies.
- Test transcription limits, file-size limits, link handling and error responses.
- Test Stripe checkout, webhook signature validation and customer portal in test mode before enabling payments.
- Confirm legal rights and provider terms before transcribing third-party media.
- Add privacy policy, terms, refund policy and support contact details before public paid launch.
- Test the agency enquiry form and confirm rows are stored in `agency_leads`.
- Run `npm run check` and `npm run build` in `website/` after installing dependencies.

## Folder map

```text
VoiceScript-AI-Complete-v4/
  website/          SaaS frontend, Netlify backend functions, Supabase migrations
  agensi-skill/     standalone agent skill source
  agency-website/   agency marketing site and lead intake function
  tools/            package helper
  docs/              launch and deployment notes
```
