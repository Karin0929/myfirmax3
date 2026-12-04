(function () {
// ====== SETTINGS ======
// Paste your Google Apps Script web app URL (ends in /exec) here.
const ENDPOINT_URL = 'https://script.google.com/macros/s/AKfycbwtmACCBmjBq4PPaqwBYSZrLkXsA-Yn-VFUBhGfrkQ-rKgkyWL8UnRgX5kPSQNhakRJlQ/exec';

const PRICES = { '1 Jar': 4900, '2 Jars': 6380 };
const MIN_FILL_MS = 3000;      // faster than this = probably a bot
const COOLDOWN_MS = 60000;     // one order per browser per minute

const form   = document.getElementById('orderForm');
const msg    = document.getElementById('orderMsg');
const btn    = document.getElementById('orderBtn');
const boxes  = document.querySelectorAll('.crmbgprchsbx[data-package]');
const checks = document.querySelectorAll('input[name="package"]');
const honeypot = form.elements['website']; // hidden trap field (may be missing)
const loadedAt = Date.now();

function showMsg(text, type) {
  msg.textContent = text;
  msg.className = type || '';
}

// Returns the ticked package, or '' if none is ticked
function getPackage() {
  const c = document.querySelector('input[name="package"]:checked');
  return c ? c.value : '';
}

// Keep price boxes and checkboxes in sync (only one package at a time)
function selectPackage(value) {
  checks.forEach(c => { c.checked = (value !== '' && c.value === value); });
  boxes.forEach(b => b.classList.toggle('selected', value !== '' && b.dataset.package === value));
}

boxes.forEach(box =>
  box.addEventListener('click', () => selectPackage(box.dataset.package))
);
checks.forEach(c =>
  c.addEventListener('change', () => selectPackage(c.checked ? c.value : ''))
);
selectPackage(getPackage()); // initial highlight

// Submit
form.addEventListener('submit', async (e) => {
  e.preventDefault();

  // Honeypot filled = bot. Pretend success, send nothing.
  if (honeypot && honeypot.value) {
    showMsg('Thank you! Your order was received.', 'ok');
    return;
  }

  const elapsed = Date.now() - loadedAt;
  if (elapsed < MIN_FILL_MS) return showMsg('Please wait a moment, then try again.', 'error');

  // Per-browser cooldown (stops accidental double clicks and casual spamming)
  try {
    const last = Number(localStorage.getItem('firmaxLastOrder') || 0);
    if (Date.now() - last < COOLDOWN_MS)
      return showMsg('Your order was just sent. Please wait a minute before ordering again.', 'error');
  } catch (err) { /* storage blocked: skip cooldown */ }

  const name    = form.fullname.value.trim();
  const phone   = form.phone.value.replace(/[\s-]/g, '');
  const address = form.address.value.trim();
  const pkg     = getPackage();

  if (!pkg) return showMsg('Please choose a package (1 Jar or 2 Jars).', 'error');
  if (name.length < 2) return showMsg('Please enter your full name.', 'error');
  if (!/^(09\d{9}|\+639\d{9})$/.test(phone))
    return showMsg('Enter a valid PH mobile number (e.g. 09171234567).', 'error');
  if (address.length < 10) return showMsg('Please enter your complete address.', 'error');

  const order = {
    fullname: name,
    phone: phone,
    address: address,
    package: pkg,
    total: PRICES[pkg],
    website: honeypot ? honeypot.value : '', // honeypot, always empty for humans
    elapsed: elapsed             // ms spent on the page, checked by the server
  };

  if (ENDPOINT_URL === 'YOUR_ENDPOINT_URL') {
    console.log('ORDER (no endpoint set yet):', order);
    return showMsg('Form works! Now set ENDPOINT_URL in order.js to receive orders.', 'ok');
  }

  btn.disabled = true;
  btn.textContent = 'SENDING...';
  try {
    await fetch(ENDPOINT_URL, {
      method: 'POST',
      mode: 'no-cors', // needed for Google Apps Script
      body: new URLSearchParams(order)
    });
    try { localStorage.setItem('firmaxLastOrder', String(Date.now())); } catch (err) {}
    showMsg('Thank you! Your order was received. We will contact you shortly.', 'ok');
    form.reset();
    selectPackage('1 Jar');
  } catch (err) {
    showMsg('Something went wrong. Please try again.', 'error');
  } finally {
    btn.disabled = false;
    btn.textContent = 'ORDER NOW';
  }
});

})();