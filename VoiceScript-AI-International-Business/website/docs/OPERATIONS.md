# Operations checklist

## Supabase

- Apply `supabase/migrations/001_initial_saas.sql`.
- Configure Auth email confirmations, SMTP sender, site URL and allowed redirect URLs.
- Keep the service-role key in Netlify only. The SQL policies intentionally do not let browser clients read usage events or edit profile plans.
- Configure backups and a deletion/retention process before storing customer recordings/transcripts.

## Stripe

- Create a recurring Price and put its `price_...` identifier in `STRIPE_PRICE_ID`.
- Configure the webhook endpoint at `/.netlify/functions/stripe-webhook` for checkout completion and subscription updated/deleted events.
- Test with Stripe test keys and test cards before switching to live keys.
- Verify tax, invoices, refunds, customer support and country eligibility with Stripe before charging customers.

## Security notes

- Transcription functions require a valid Supabase access token and consume a per-user quota in the database.
- The direct-link fetcher rejects private/reserved DNS answers and redirects. DNS can change between validation and fetch; use a network egress proxy with IP pinning or disable direct-link transcription if you need stronger SSRF guarantees.
- Netlify request body and execution limits apply. The upload endpoint buffers audio in memory and is intended for short recordings within the configured 20 MB cap.
- Admin access is controlled by the server-side `ADMIN_EMAILS` allowlist, not a client-side role field.
- The app sends uploaded media to OpenAI when the Whisper endpoint is used. Disclose this clearly in your privacy notice and obtain consent.
