const json = (statusCode, payload) => ({ statusCode, headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' }, body: JSON.stringify(payload) });
export async function authorize(event, consumeQuota = true) {
  const token = (event.headers?.authorization || event.headers?.Authorization || '').replace(/^Bearer\s+/i, '');
  const url = process.env.SUPABASE_URL;
  const service = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!token || !url || !service) return { response: json(401, { error: 'Please sign in to use cloud transcription.' }) };
  const userResponse = await fetch(`${url}/auth/v1/user`, { headers: { apikey: service, Authorization: `Bearer ${token}` } });
  if (!userResponse.ok) return { response: json(401, { error: 'Your session expired. Please sign in again.' }) };
  const user = await userResponse.json();
  if (consumeQuota) {
    const quotaResponse = await fetch(`${url}/rest/v1/rpc/consume_transcription_quota`, {
      method: 'POST', headers: { apikey: service, Authorization: `Bearer ${service}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ p_user_id: user.id })
    });
    if (!quotaResponse.ok) return { response: json(503, { error: 'Usage limit service is temporarily unavailable.' }) };
    const quota = await quotaResponse.json();
    if (!quota.allowed) return { response: json(429, { error: `Daily transcription limit reached (${quota.used}/${quota.limit}). Upgrade your plan or try again later.`, quota }) };
    return { user, quota };
  }
  return { user };
}
export { json };
