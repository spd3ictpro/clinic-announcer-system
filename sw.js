const CACHE_NAME = 'clinic-queue-v128';
const urlsToCache = [
  './',
  './index.html',
  './settings.html',
  './privacy.html',
  './terms.html',
  './legal.js',
  './display.html',
  './display.css',
  './display.js',
  './assets/fonts/inter-latin.woff2',
  './assets/fontawesome/css/all.min.css',
  './assets/fontawesome/webfonts/fa-solid-900.woff2',
  './assets/fontawesome/webfonts/fa-regular-400.woff2',
  './config.js',
  './style.css',
  './speaker.html',
  './script.js',
  './manifest.json',
  './assets/chimes.mp3',
  './assets/voice-yasmin/0_kosong.mp3',
  './assets/voice-yasmin/1_satu.mp3',
  './assets/voice-yasmin/2_dua.mp3',
  './assets/voice-yasmin/3_tiga.mp3',
  './assets/voice-yasmin/4_empat.mp3',
  './assets/voice-yasmin/5_lima.mp3',
  './assets/voice-yasmin/6_enam.mp3',
  './assets/voice-yasmin/7_tujuh.mp3',
  './assets/voice-yasmin/8_lapan.mp3',
  './assets/voice-yasmin/9_sembilan.mp3',
  './assets/voice-yasmin/bilik.mp3',
  './assets/voice-yasmin/farmasi.mp3',
  './assets/voice-yasmin/kaunter.mp3',
  './assets/voice-yasmin/makmal.mp3',
  './assets/voice-yasmin/pembayaran.mp3',
  './assets/voice-yasmin/pendaftaran.mp3',
  './assets/voice-yasmin/sila_ke.mp3',
  './assets/voice-yasmin/stesen.mp3',
  './assets/voice-yasmin/tingkat.mp3',
  './assets/voice-emma/0_zero.mp3',
  './assets/voice-emma/1_one.mp3',
  './assets/voice-emma/2_two.mp3',
  './assets/voice-emma/3_three.mp3',
  './assets/voice-emma/4_four.mp3',
  './assets/voice-emma/5_five.mp3',
  './assets/voice-emma/6_six.mp3',
  './assets/voice-emma/7_seven.mp3',
  './assets/voice-emma/8_eight.mp3',
  './assets/voice-emma/9_nine.mp3',
  './assets/voice-emma/counter.mp3',
  './assets/voice-emma/lab.mp3',
  './assets/voice-emma/level.mp3',
  './assets/voice-emma/payment.mp3',
  './assets/voice-emma/pharmacy.mp3',
  './assets/voice-emma/please_go_to.mp3',
  './assets/voice-emma/registration.mp3',
  './assets/voice-emma/room.mp3',
  './assets/voice-emma/station.mp3',
  './assets/icon.png',
  './assets/logo.svg',
  './assets/icon-192.png',
  './assets/icon-512.png'
];

self.addEventListener('install', event => {
  self.skipWaiting();
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then(cache => cache.addAll(urlsToCache))
  );
});

// Remove caches from older versions so updated files are served
self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys().then(names => Promise.all(
      names.filter(name => name !== CACHE_NAME).map(name => caches.delete(name))
    )).then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', event => {
  const request = event.request;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);

  // Voice helper (server.py) and shared queue endpoints are never cached
  if (url.origin === self.location.origin && /\/(tts|api)(\/|$)/.test(url.pathname)) return;

  // The app's own files: network first (always up to date), cache when offline
  if (url.origin === self.location.origin) {
    event.respondWith(
      fetch(request).then(response => {
        if (response.ok) {
          const copy = response.clone();
          caches.open(CACHE_NAME).then(cache => cache.put(request, copy));
        }
        return response;
      }).catch(() => caches.match(request))
    );
  }
});
