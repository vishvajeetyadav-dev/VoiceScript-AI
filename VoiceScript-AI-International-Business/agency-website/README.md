# VoiceScript AI Agency Website

Responsive static marketing site for international AI workflow enquiries, with a Netlify Function that stores submissions in Supabase.

## Deploy

1. Create a separate Netlify site and deploy this directory (`agency-website/`) as the site root.
2. Apply `website/supabase/migrations/002_agency_leads.sql` to the Supabase project used by the SaaS (after the initial SaaS migration).
3. Configure Netlify environment variables: `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, and `APP_URL` (the deployed site's exact origin).
4. Submit a test enquiry and verify a row appears in `public.agency_leads`.

The service-role key is used only by the serverless function. Never place it in `script.js`, HTML or any `VITE_` variable.
