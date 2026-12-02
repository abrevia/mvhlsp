// Human verification for dispatch (Cloudflare Turnstile).
// Loaded as an external file because the site CSP forbids inline scripts.
// Flow: the worker returns 403 {code:"turnstile_required"} the first time; this
// module reveals the widget, renders it once, and exposes the token to dialer.js.
// A successful dispatch sets a 15-minute signed HttpOnly pass cookie server-side,
// so clinicians are asked only once per session.
(function () {
    'use strict';

    var wrap = document.getElementById('turnstile-wrap');
    var container = document.getElementById('cf-turnstile-container');
    if (!wrap || !container) return;

    var sitekey = container.getAttribute('data-sitekey') || '';
    var widgetId = null;
    var token = '';
    var scriptPromise = null;

    function loadScript() {
        if (window.turnstile) return Promise.resolve(window.turnstile);
        if (scriptPromise) return scriptPromise;
        scriptPromise = new Promise(function (resolve, reject) {
            var s = document.createElement('script');
            s.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
            s.async = true;
            s.defer = true;
            s.onload = function () { resolve(window.turnstile); };
            s.onerror = function () { reject(new Error('turnstile script failed')); };
            document.head.appendChild(s);
        });
        return scriptPromise;
    }

    function render() {
        if (widgetId !== null || !window.turnstile) return;
        widgetId = window.turnstile.render(container, {
            sitekey: sitekey,
            theme: 'light',
            size: 'normal',
            callback: function (t) { token = t; },
            'expired-callback': function () { token = ''; },
            'error-callback': function () { token = ''; }
        });
    }

    function ensure() {
        wrap.classList.remove('hidden');
        if (!sitekey) return Promise.resolve('');
        return loadScript().then(function () {
            render();
            try { window.turnstile.execute(widgetId); } catch (e) { /* widget may auto-run */ }
            wrap.scrollIntoView({ block: 'center', behavior: 'smooth' });
            return token;
        }).catch(function () { return ''; });
    }

    window.mvHuman = {
        token: function () { return token; },
        ensure: ensure
    };

    // Preload the script so the first 403 reveals the widget quickly, but do not
    // render or run it until the switchboard actually asks for verification.
    if (sitekey) { loadScript().catch(function () {}); }
})();