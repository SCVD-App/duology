// Duology service worker: shows the daily sky weather notification.
// The Cloudflare worker sends a small encrypted "ping" at the person's chosen time.
// The forecast itself is worked out here on the phone, so nothing personal is ever sent to a server.
importScripts('astro.js', 'skyweather.js');

self.addEventListener('install', function () { self.skipWaiting(); });
self.addEventListener('activate', function (e) { e.waitUntil(self.clients.claim()); });

function getCfg() {
  return new Promise(function (resolve) {
    try {
      var rq = indexedDB.open('duology-push', 1);
      rq.onupgradeneeded = function () { rq.result.createObjectStore('kv'); };
      rq.onerror = function () { resolve(null); };
      rq.onsuccess = function () {
        var db = rq.result, g = db.transaction('kv', 'readonly').objectStore('kv').get('cfg');
        g.onsuccess = function () { resolve(g.result || null); db.close(); };
        g.onerror = function () { resolve(null); db.close(); };
      };
    } catch (e) { resolve(null); }
  });
}

function buildMessage(cfg, D, now) {
  var title = 'Duology', body = 'Your daily sky weather is ready.';
  if (cfg && cfg.on && typeof cfg.si === 'number' && D) {
    Astro.setZodiac(cfg.zodiac === 'sidereal' ? 'sidereal' : 'tropical');
    var w = SkyWx.pick(cfg.si, now, cfg.tone, D);
    if (w) {
      // The headline alone is the title (long titles get clipped on Android); your sign is in the in-app card.
      title = w.h;
      body = w.body;
      // use the first name roughly one day in three
      if (cfg.name && Math.floor(now / 86400000) % 3 === 0) body = 'Hey ' + cfg.name + '. ' + body;
    }
  }
  return { title: title, body: body };
}

function onPush() {
  return getCfg().then(function (cfg) {
    return fetch('daily-weather.json').then(function (r) { return r.ok ? r.json() : null; }).catch(function () { return null; })
      .then(function (D) {
        var m = buildMessage(cfg, D, Date.now());
        return self.registration.showNotification(m.title, {
          body: m.body, icon: 'icon-192.png', badge: 'favicon-32.png', tag: 'duology-daily', data: { url: './' }
        });
      });
  });
}

self.addEventListener('push', function (e) { e.waitUntil(onPush()); });

self.addEventListener('notificationclick', function (e) {
  e.notification.close();
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(function (list) {
    for (var i = 0; i < list.length; i++) if ('focus' in list[i]) {
      try { list[i].postMessage({ type: 'duology-daily' }); } catch (x) {}
      return list[i].focus();
    }
    return self.clients.openWindow('./?from=push');
  }));
});

if (typeof module !== 'undefined') module.exports = { buildMessage: buildMessage };
