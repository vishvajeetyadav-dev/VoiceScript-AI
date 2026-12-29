import { authorize, json } from './_shared/auth.mjs';
export const handler = async event => {
  if (event.httpMethod !== 'GET') return json(405, { error: 'Method not allowed.' });
  const auth=await authorize(event,false); if(auth.response) return auth.response;
  const admins=(process.env.ADMIN_EMAILS||'').split(',').map(x=>x.trim().toLowerCase()).filter(Boolean);
  if(!admins.includes((auth.user.email||'').toLowerCase())) return json(403,{error:'Admin access required.'});
  const base=process.env.SUPABASE_URL,key=process.env.SUPABASE_SERVICE_ROLE_KEY;
  const headers={apikey:key,Authorization:`Bearer ${key}`};
  const [profiles,transcripts,usage]=await Promise.all([
    fetch(`${base}/rest/v1/profiles?select=id,plan,subscription_status,created_at`,{headers}),
    fetch(`${base}/rest/v1/transcripts?select=id,created_at`,{headers}),
    fetch(`${base}/rest/v1/usage_events?select=id,created_at`,{headers})
  ]);
  if(!profiles.ok||!transcripts.ok||!usage.ok) return json(503,{error:'Could not load admin analytics.'});
  const [p,t,u]=await Promise.all([profiles.json(),transcripts.json(),usage.json()]);
  return json(200,{users:p.length,proUsers:p.filter(x=>x.plan==='pro').length,transcripts:t.length,transcriptions:u.length});
};
