/* Ohm8 Café — vanilla JS, no libraries. */
(function () {
  'use strict';

  // EDIT: change this to your WhatsApp number (country code + number, digits only).
  var WHATSAPP_NUMBER = '916379248847';

  var reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  function waLink(text) {
    return 'https://wa.me/' + WHATSAPP_NUMBER + (text ? '?text=' + encodeURIComponent(text) : '');
  }

  /* 1. WhatsApp links with a pre-filled message */
  document.querySelectorAll('[data-wa]').forEach(function (a) {
    a.href = waLink(a.getAttribute('data-wa'));
  });

  /* 2. Mobile navigation */
  var toggle = document.querySelector('[data-menu-toggle]');
  var mobileNav = document.getElementById('mobile-nav');
  if (toggle && mobileNav) {
    toggle.addEventListener('click', function () {
      var open = toggle.getAttribute('aria-expanded') === 'true';
      toggle.setAttribute('aria-expanded', String(!open));
      toggle.querySelector('.sr-only').textContent = open ? 'Open menu' : 'Close menu';
      mobileNav.classList.toggle('hidden', open);
    });
    mobileNav.addEventListener('click', function (e) {
      if (e.target.closest('a')) { mobileNav.classList.add('hidden'); toggle.setAttribute('aria-expanded', 'false'); }
    });
  }

  /* 3. "1,000+ cakes delivered" counter */
  var counters = document.querySelectorAll('[data-counter]');
  function runCounter(el) {
    var target = parseInt(el.getAttribute('data-counter'), 10);
    if (reduceMotion) { el.textContent = target.toLocaleString('en-IN'); return; }
    var start = null, duration = 1600;
    function step(ts) {
      if (!start) start = ts;
      var p = Math.min((ts - start) / duration, 1);
      var eased = 1 - Math.pow(1 - p, 3);
      el.textContent = Math.round(target * eased).toLocaleString('en-IN');
      if (p < 1) requestAnimationFrame(step);
    }
    requestAnimationFrame(step);
  }
  if (counters.length && 'IntersectionObserver' in window && !reduceMotion) {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (entry.isIntersecting) { runCounter(entry.target); io.unobserve(entry.target); }
      });
    }, { threshold: 0.6 });
    counters.forEach(function (c) { io.observe(c); });
  }

  /* 4. Footer year */
  document.querySelectorAll('[data-year]').forEach(function (el) { el.textContent = new Date().getFullYear(); });

  /* 5. Enquiry form */
  var form = document.getElementById('enquiry-form');
  if (!form) return;

  var status = document.getElementById('form-status');
  var submitBtn = form.querySelector('button[type="submit"]');
  var btnLabel = submitBtn.textContent;
  var dateInput = form.elements.date;

  function isoDate(d) {
    return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  }
  var tomorrow = new Date(); tomorrow.setDate(tomorrow.getDate() + 1);
  var maxDate = new Date(); maxDate.setDate(maxDate.getDate() + 180);
  dateInput.min = isoDate(tomorrow);
  dateInput.max = isoDate(maxDate);

  // Pre-fill from links like custom-cake.html?item=Milk%20Mysore%20Pak
  var item = new URLSearchParams(location.search).get('item');
  if (item && form.elements.message && !form.elements.message.value) {
    form.elements.message.value = 'I\'d like: ' + item.slice(0, 80) + '. ';
  }

  var rules = {
    name: function (v) {
      if (v.trim().length < 2) return 'Please tell us your name.';
      if (!/^[\p{L}\p{M} .'-]+$/u.test(v.trim())) return 'Please use letters only in your name.';
    },
    phone: function (v) {
      if (!v.trim()) return 'We need your phone number to confirm the order.';
      if (!/^(?:\+?91|0)?[6-9]\d{9}$/.test(v.replace(/[\s()-]/g, ''))) return 'Please enter a valid 10-digit mobile number.';
    },
    occasion: function (v) { if (!v) return 'Please choose an occasion.'; },
    date: function (v) {
      if (!v) return 'Please pick the date you need the cake.';
      if (v < dateInput.min) return 'Please pick tomorrow or a later date.';
      if (v > dateInput.max) return 'We take bookings up to 6 months ahead.';
    },
    size: function (v) { if (!v) return 'Please choose a cake size or order type.'; },
    message: function (v) { if (v.length > 500) return 'Please keep your message under 500 characters.'; },
  };

  function setError(name, msg) {
    var field = form.elements[name];
    var err = document.getElementById(name + '-error');
    if (!field || !err) return;
    err.textContent = msg || '';
    if (msg) field.setAttribute('aria-invalid', 'true'); else field.removeAttribute('aria-invalid');
  }

  function validateField(name) {
    var msg = rules[name](form.elements[name].value) || '';
    setError(name, msg);
    return !msg;
  }

  Object.keys(rules).forEach(function (name) {
    var el = form.elements[name];
    el.addEventListener('blur', function () { if (el.value || el.hasAttribute('aria-invalid')) validateField(name); });
    el.addEventListener('input', function () { if (el.hasAttribute('aria-invalid')) validateField(name); });
  });

  function showStatus(type, html) {
    var styles = {
      success: 'rounded-2xl border-2 border-pista bg-pista-soft p-4 text-choc animate-pop',
      error: 'rounded-2xl border-2 border-pink-ink bg-pink-soft p-4 text-choc animate-pop',
    };
    status.className = 'mt-4 ' + styles[type];
    status.innerHTML = html;
  }

  function escapeHtml(s) {
    return String(s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; });
  }

  form.addEventListener('submit', function (e) {
    e.preventDefault();
    status.className = 'mt-4'; status.textContent = '';

    var firstInvalid = null;
    Object.keys(rules).forEach(function (name) {
      if (!validateField(name) && !firstInvalid) firstInvalid = form.elements[name];
    });
    if (firstInvalid) {
      showStatus('error', '<strong>Almost there!</strong> Please fix the highlighted fields.');
      firstInvalid.focus();
      return;
    }

    var payload = {};
    new FormData(form).forEach(function (v, k) { payload[k] = v; });

    submitBtn.disabled = true;
    submitBtn.textContent = 'Sending your order…';

    fetch(form.action, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify(payload),
    })
      .then(function (res) { return res.json().catch(function () { return { ok: false }; }); })
      .then(function (data) {
        if (data.ok) {
          var waText = 'Hi Ohm8! I just sent an order request: ' + payload.occasion + ' on ' + payload.date + ', ' + payload.size + '. Name: ' + payload.name + '.';
          showStatus('success',
            '<p class="font-heading text-xl font-bold">Order request received!</p>' +
            '<p class="mt-1">' + escapeHtml(data.message) + '</p>' +
            '<p class="mt-2">In a hurry? <a class="font-semibold text-violet-ink underline" target="_blank" rel="noopener" href="' + waLink(waText) + '">Send the same details on WhatsApp</a>.</p>');
          form.reset();
          Object.keys(rules).forEach(function (n) { setError(n, ''); });
          status.setAttribute('tabindex', '-1');
          status.focus();
        } else {
          if (data.errors) Object.keys(data.errors).forEach(function (n) { setError(n, data.errors[n]); });
          showStatus('error', escapeHtml(data.message || 'Sorry, something went wrong.') +
            ' You can also <a class="font-semibold text-violet-ink underline" target="_blank" rel="noopener" href="' + waLink('Hi Ohm8! I would like to place an order.') + '">order on WhatsApp</a>.');
        }
      })
      .catch(function () {
        showStatus('error', 'We couldn\'t reach our server. Please check your connection, or <a class="font-semibold text-violet-ink underline" target="_blank" rel="noopener" href="' +
          waLink('Hi Ohm8! I would like to place an order.') + '">order on WhatsApp</a>.');
      })
      .finally(function () {
        submitBtn.disabled = false;
        submitBtn.textContent = btnLabel;
      });
  });
})();

/* Real-photo slots: if a photo in /images/photos/ hasn't been added yet,
   fall back to the illustration named in data-fallback. */
(function () {
  function useFallback(img) {
    var fb = img.getAttribute('data-fallback');
    if (fb && img.getAttribute('src') !== fb) img.src = fb;
  }
  document.querySelectorAll('img[data-fallback]').forEach(function (img) {
    img.addEventListener('error', function () { useFallback(img); }, { once: true });
    if (img.complete && img.naturalWidth === 0) useFallback(img);
  });
})();

/* Opening intro: once per browser session; tap, click or Esc skips it. */
(function () {
  var intro = document.getElementById('intro');
  if (!intro) return;
  var root = document.documentElement;
  var KEY = 'ohm8-intro-seen';
  function finish() {
    if (intro.classList.contains('is-done')) return;
    intro.classList.add('is-done');
    root.classList.add('intro-seen');
    try { sessionStorage.setItem(KEY, '1'); } catch (e) {}
  }
  var seen = false;
  try { seen = sessionStorage.getItem(KEY) === '1'; } catch (e) {}
  if (seen || window.matchMedia('(prefers-reduced-motion: reduce)').matches) { finish(); return; }
  intro.addEventListener('click', finish);
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape') finish(); });
  intro.addEventListener('animationend', function (e) { if (e.animationName === 'intro-out') finish(); });
})();
