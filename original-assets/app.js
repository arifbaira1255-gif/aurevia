/* ASA — site behaviour */
(function () {
  'use strict';

  /* ---- sticky nav shadow ---- */
  var nav = document.querySelector('.nav');
  if (nav) {
    var onScroll = function () {
      if (window.scrollY > 8) nav.classList.add('scrolled');
      else nav.classList.remove('scrolled');
    };
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
  }

  /* ---- mobile menu ---- */
  var toggle = document.querySelector('.nav-toggle');
  var links = document.querySelector('.nav-links');
  if (toggle && links) {
    toggle.addEventListener('click', function () {
      var open = links.classList.toggle('open');
      toggle.setAttribute('aria-expanded', open ? 'true' : 'false');
    });
    links.addEventListener('click', function (e) {
      if (e.target.tagName === 'A') {
        links.classList.remove('open');
        toggle.setAttribute('aria-expanded', 'false');
      }
    });
  }

  /* ---- reveal on scroll ---- */
  var reveals = document.querySelectorAll('.reveal');
  if (reveals.length) {
    if ('IntersectionObserver' in window) {
      var io = new IntersectionObserver(function (entries) {
        entries.forEach(function (en) {
          if (en.isIntersecting) {
            en.target.classList.add('in');
            io.unobserve(en.target);
          }
        });
      }, { rootMargin: '0px 0px -8% 0px', threshold: 0.06 });
      reveals.forEach(function (el) { io.observe(el); });
    } else {
      reveals.forEach(function (el) { el.classList.add('in'); });
    }
  }

  /* ---- year ---- */
  document.querySelectorAll('[data-year]').forEach(function (el) {
    el.textContent = new Date().getFullYear();
  });

  /* ---- form handling ---- */
  document.querySelectorAll('form[data-ajax]').forEach(function (form) {
    var status = form.querySelector('.form-status');
    var btn = form.querySelector('button[type=submit]');
    var original = btn ? btn.innerHTML : '';

    form.addEventListener('submit', function (e) {
      e.preventDefault();
      if (status) { status.className = 'form-status'; status.textContent = ''; }

      // native validation
      if (!form.checkValidity()) {
        form.reportValidity();
        return;
      }

      var data = {};
      new FormData(form).forEach(function (v, k) {
        if (data[k] === undefined) data[k] = v;
        else if (Array.isArray(data[k])) data[k].push(v);
        else data[k] = [data[k], v];
      });

      if (btn) { btn.disabled = true; btn.innerHTML = 'Sending…'; }

      fetch(form.getAttribute('action'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' },
        body: JSON.stringify(data)
      })
        .then(function (r) { return r.json().then(function (j) { return { ok: r.ok, body: j }; }); })
        .then(function (res) {
          if (res.ok && res.body && res.body.ok) {
            if (status) {
              status.className = 'form-status ok show';
              status.innerHTML = res.body.message || 'Thank you — your submission has been received.';
            }
            form.reset();
            if (status) status.scrollIntoView({ behavior: 'smooth', block: 'center' });
            // Email notification is relayed from the visitor's browser (FormSubmit),
            // because Cloudflare's shared egress IPs are rate-limited by the relay.
            // The submission is already stored server-side, so this is best-effort.
            try {
              var payload = { _subject: (res.body.id ? 'ASA ' + res.body.id : 'ASA submission'), _template: 'table', _captcha: 'false', Reference: res.body.id || '' };
              Object.keys(data).forEach(function (k) { if (k !== 'consent' && k !== '_honey') payload[k] = data[k]; });
              fetch('https://formsubmit.co/ajax/arifbaira4@gmail.com', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' },
                body: JSON.stringify(payload),
                keepalive: true
              }).catch(function () {});
            } catch (e) {}
          } else {
            throw new Error((res.body && res.body.error) || 'Something went wrong.');
          }
        })
        .catch(function (err) {
          if (status) {
            status.className = 'form-status err show';
            status.textContent = err.message || 'We could not send your submission. Please try again, or email us directly.';
          }
        })
        .finally(function () {
          if (btn) { btn.disabled = false; btn.innerHTML = original; }
        });
    });
  });
})();
