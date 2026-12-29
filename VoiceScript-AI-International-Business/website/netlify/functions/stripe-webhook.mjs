import Stripe from 'stripe';
const reply = (statusCode, body='') => ({ statusCode, body });
export const handler = async event => {
  if (event.httpMethod !== 'POST') return reply(405);
  if (!process.env.STRIPE_SECRET_KEY || !process.env.STRIPE_WEBHOOK_SECRET) return reply(503);
  const stripe = new Stripe(process.env.STRIPE_SECRET_KEY);
  let eventData;
  try { eventData = stripe.webhooks.constructEvent(event.body || '', event.headers['stripe-signature'], process.env.STRIPE_WEBHOOK_SECRET); }
  catch { return reply(400, 'Invalid signature'); }
  const obj = eventData.data.object;
  let customerId = typeof obj.customer === 'string' ? obj.customer : obj.customer?.id;
  let status = 'inactive'; let subId = null;
  if (eventData.type === 'checkout.session.completed') { status = (obj.payment_status === 'paid' || obj.payment_status === 'no_payment_required') ? 'active' : 'inactive'; subId = obj.subscription; }
  else if (eventData.type === 'customer.subscription.updated' || eventData.type === 'customer.subscription.deleted') { status = obj.status === 'active' || obj.status === 'trialing' ? 'active' : 'inactive'; subId = obj.id; }
  else return reply(200, 'ignored');
  const base=process.env.SUPABASE_URL, key=process.env.SUPABASE_SERVICE_ROLE_KEY;
  const r=await fetch(`${base}/rest/v1/profiles?stripe_customer_id=eq.${customerId}`, { method:'PATCH', headers:{ apikey:key, Authorization:`Bearer ${key}`, 'Content-Type':'application/json', Prefer:'return=minimal' }, body:JSON.stringify({ subscription_status:status, stripe_subscription_id:subId, plan:status==='active'?'pro':'free' }) });
  if (!r.ok) { console.error('Could not sync Stripe subscription', await r.text()); return reply(500); }
  return reply(200, 'ok');
};
