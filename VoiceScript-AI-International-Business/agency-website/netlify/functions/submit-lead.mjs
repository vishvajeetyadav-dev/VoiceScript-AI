const json = (statusCode, payload) => ({
  statusCode,
  headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' },
  body: JSON.stringify(payload)
});
const clean = (value, max) => typeof value === 'string' ? value.trim().slice(0, max) : '';

export const handler = async event => {
  if (event.httpMethod !== 'POST') return json(405, { error: 'Method not allowed.' });
  const origin = event.headers.origin;
  const appUrl = process.env.APP_URL;
  if (origin && appUrl) {
    try { if (new URL(origin).host !== new URL(appUrl).host) return json(403, { error: 'Request origin not allowed.' }); }
    catch { return json(403, { error: 'Request origin not allowed.' }); }
  }
  try {
    const body = JSON.parse(event.body || '{}');
    if (clean(body.website, 300)) return json(200, { ok: true }); // honeypot
    const name = clean(body.name, 100);
    const email = clean(body.email, 200).toLowerCase();
    const company = clean(body.company, 180);
    const service = clean(body.service, 100);
    const message = clean(body.message, 4000);
    if (name.length < 2 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || message.length < 20 || !service) {
      return json(400, { error: 'Please provide a valid name, work email, service and project description.' });
    }
    const supabaseUrl = process.env.SUPABASE_URL;
    const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
    if (!supabaseUrl || !serviceKey) return json(503, { error: 'The enquiry service is not configured yet. Please try again later.' });
    const response = await fetch(`${supabaseUrl.replace(/\/$/, '')}/rest/v1/agency_leads`, {
      method: 'POST',
      headers: { apikey: serviceKey, Authorization: `Bearer ${serviceKey}`, 'Content-Type': 'application/json', Prefer: 'return=minimal' },
      body: JSON.stringify({ name, email, company: company || null, service, message, status: 'new' })
    });
    if (!response.ok) {
      const detail = await response.text(); console.error('Lead storage failed:', response.status, detail);
      return json(502, { error: 'We could not save your enquiry. Please try again later.' });
    }
    return json(200, { ok: true });
  } catch (error) {
    console.error('Lead submission error:', error);
    return json(400, { error: 'Invalid request. Please check your form and try again.' });
  }
};
