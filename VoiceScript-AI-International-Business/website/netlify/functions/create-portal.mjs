import Stripe from 'stripe';
import { authorize, json } from './_shared/auth.mjs';
export const handler = async event => {
  if (event.httpMethod !== 'POST') return json(405, { error: 'Method not allowed.' });
  const auth=await authorize(event,false); if(auth.response) return auth.response;
  const base=process.env.SUPABASE_URL,key=process.env.SUPABASE_SERVICE_ROLE_KEY;
  const p=await fetch(`${base}/rest/v1/profiles?id=eq.${auth.user.id}&select=stripe_customer_id`,{headers:{apikey:key,Authorization:`Bearer ${key}`}});
  const rows=await p.json(); const customer=rows?.[0]?.stripe_customer_id;
  if(!customer) return json(400,{error:'No billing customer found for this account.'});
  try { const stripe=new Stripe(process.env.STRIPE_SECRET_KEY); const session=await stripe.billingPortal.sessions.create({customer,return_url:process.env.APP_URL}); return json(200,{url:session.url}); }
  catch(e){console.error('Stripe portal:',e);return json(500,{error:'Could not open billing portal.'});}
};
