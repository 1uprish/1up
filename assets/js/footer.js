/* Footer copy-email button. */
(function () {
  'use strict';
  var buttons = document.querySelectorAll('[data-copy-email]');
  if (!buttons.length) return;
  function fallbackCopy(text) {
    var ta = document.createElement('textarea');
    ta.value = text;
    ta.setAttribute('readonly', '');
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    ta.style.pointerEvents = 'none';
    document.body.appendChild(ta);
    ta.select();
    var ok = false;
    try { ok = document.execCommand('copy'); } catch (e) {}
    document.body.removeChild(ta);
    return ok;
  }
  function toast(msg) {
    if (window.UP && typeof window.UP.toast === 'function') window.UP.toast(msg);
  }
  buttons.forEach(function (btn) {
    btn.addEventListener('click', function () {
      var email = btn.getAttribute('data-copy-email') || '';
      var baseLabel = btn.getAttribute('aria-label') || 'Copy email address';
      function done(ok) {
        if (!ok) {
          toast('Copy failed. Select the email address instead.');
          return;
        }
        toast('Email copied');
        btn.classList.add('is-copied');
        btn.setAttribute('aria-label', 'Email address copied');
        setTimeout(function () {
          btn.classList.remove('is-copied');
          btn.setAttribute('aria-label', baseLabel);
        }, 1600);
      }
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(email).then(function () { done(true); }).catch(function () { done(fallbackCopy(email)); });
      } else {
        done(fallbackCopy(email));
      }
    });
  });
})();
