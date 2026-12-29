import Stripe from 'stripe';
import { authorize, json } from './_shared/auth.mjs';
export const handler = async event => {
  if (event.httpMethod !== 'POST') return json(405, { error: 'Method not allowed.' });
  const auth = await authorize(event, false); if (auth.response) return auth.response;
  if (!process.env.STRIPE_SECRET_KEY || !process.env.STRIPE_PRICE_ID) return json(503, { error: 'Billing is not configured yet. Add Stripe secrets in Netlify.' });
  try {
    const stripe = new Stripe(process.env.STRIPE_SECRET_KEY);
    const base = process.env.SUPABASE_URL; const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
    const existing = await fetch(`${base}/rest/v1/profiles?id=eq.${auth.user.id}&select=stripe_customer_id`, { headers: { apikey:key, Authorization:`Bearer ${key}` } });
    const rows = await existing.json();
    const customerId = rows?.[0]?.stripe_customer_id || (await stripe.customers.create({ email: auth.user.email, metadata: { supabase_user_id: auth.user.id } })).id;
    const session = await stripe.checkout.sessions.create({ mode: 'subscription', customer: customerId,
      line_items: [{ price: process.env.STRIPE_PRICE_ID, quantity: 1 }],
      success_url: `${process.env.APP_URL}/?billing=success`, cancel_url: `${process.env.APP_URL}/?billing=cancelled`,
      metadata: { supabase_user_id: auth.user.id } });
    await fetch(`${base}/rest/v1/profiles?id=eq.${auth.user.id}`, { method: 'PATCH', headers: { apikey:key, Authorization:`Bearer ${key}`, 'Content-Type':'application/json', Prefer:'return=minimal' }, body: JSON.stringify({ stripe_customer_id: customerId }) });
    return json(200, { url: session.url });
  } catch (e) { console.error('Stripe checkout:', e); return json(500, { error: 'Could not start checkout.' }); }
};
