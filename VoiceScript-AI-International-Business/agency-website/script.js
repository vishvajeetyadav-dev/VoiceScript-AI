const menuButton = document.querySelector('.menu-toggle');
const nav = document.querySelector('.site-header nav');
menuButton?.addEventListener('click', () => {
  const open = nav.classList.toggle('open');
  menuButton.setAttribute('aria-expanded', String(open));
});
nav?.querySelectorAll('a').forEach(link => link.addEventListener('click', () => {
  nav.classList.remove('open'); menuButton?.setAttribute('aria-expanded', 'false');
}));
document.querySelector('#year').textContent = new Date().getFullYear();
const form = document.querySelector('#lead-form');
const status = document.querySelector('#form-status');
form?.addEventListener('submit', async event => {
  event.preventDefault();
  status.className = 'form-status'; status.textContent = 'Sending your enquiry…';
  const button = form.querySelector('button[type="submit"]'); button.disabled = true;
  const payload = Object.fromEntries(new FormData(form).entries());
  try {
    const response = await fetch('/.netlify/functions/submit-lead', {
      method: 'POST', headers: {'Content-Type':'application/json'}, body: JSON.stringify(payload)
    });
    const result = await response.json();
    if (!response.ok) throw new Error(result.error || 'Could not send your enquiry.');
    form.reset(); status.className = 'form-status success';
    status.textContent = 'Thanks — your enquiry has been received. We will follow up by email if the project is a fit.';
  } catch (error) {
    status.className = 'form-status error';
    status.textContent = error instanceof Error ? error.message : 'Something went wrong. Please try again.';
  } finally { button.disabled = false; }
});
