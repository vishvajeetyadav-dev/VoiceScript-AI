# Rebuild notes

- Preserved the existing VoiceScript AI SaaS application and its Supabase/Netlify architecture.
- Added a separate international agency website with responsive layout and Supabase-backed enquiry intake.
- Added an `agency_leads` migration with row-level security enabled and public access revoked.
- Replaced the embedded Agensi skill folder with the separately maintained v2.1.0 skill package in this rebuild.
- Added root setup documentation and a helper to package the skill with `SKILL.md` at the archive root.

Validation performed for this archive: ZIP integrity, JSON syntax, JavaScript syntax for Netlify functions, Python compilation and packaging structure. Full frontend dependency installation/build and live provider integrations were not completed in this environment; follow the launch checklist before accepting customers or payments.
