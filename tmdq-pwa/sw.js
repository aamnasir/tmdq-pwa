// =====================================================
// SERVICE WORKER — Tahfizh Mutiara Darul Quran
// =====================================================

const CACHE_NAME = "tmdq-pwa-v1";

// Asset yang di-cache saat install
const PRECACHE_URLS = [
  "./",
  "./index.html",
  "https://cdn.tailwindcss.com",
  "https://cdn.jsdelivr.net/npm/chart.js",
  "https://cdnjs.cloudflare.com/ajax/libs/font-awesome/6.5.0/css/all.min.css",
  "https://fonts.googleapis.com/css2?family=Playfair+Display:wght@400;600;700;800;900&family=Plus+Jakarta+Sans:wght@300;400;500;600;700&display=swap",
];

// Install: cache asset utama
self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => {
      // Cache apa yang bisa, abaikan yang gagal (CDN mungkin blocking)
      return cache.addAll(PRECACHE_URLS).catch((err) => {
        console.log("Beberapa asset gagal di-cache:", err);
        // Tetap lanjut meski ada yang gagal
        return Promise.resolve();
      });
    }),
  );
  // Langsung aktifkan tanpa menunggu SW lama selesai
  self.skipWaiting();
});

// Activate: hapus cache versi lama
self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((key) => key !== CACHE_NAME)
            .map((key) => caches.delete(key)),
        ),
      ),
  );
  self.clients.claim();
});

// Fetch: Network First, fallback ke cache
self.addEventListener("fetch", (event) => {
  // Hanya tangani GET request
  if (event.request.method !== "GET") return;

  // Skip non-http(s) requests
  const url = new URL(event.request.url);
  if (url.protocol !== "http:" && url.protocol !== "https:") return;

  event.respondWith(
    fetch(event.request)
      .then((response) => {
        // Jika online & response valid, simpan ke cache
        if (response && response.status === 200) {
          const responseClone = response.clone();
          caches.open(CACHE_NAME).then((cache) => {
            cache.put(event.request, responseClone);
          });
        }
        return response;
      })
      .catch(() => {
        // Jika offline, ambil dari cache
        return caches.match(event.request).then((cachedResponse) => {
          if (cachedResponse) return cachedResponse;

          // Untuk navigasi (HTML pages), kembalikan index.html dari cache
          if (event.request.mode === "navigate") {
            return caches.match("./index.html");
          }

          return new Response("Offline — Resource tidak tersedia", {
            status: 503,
            statusText: "Service Unavailable",
            headers: { "Content-Type": "text/plain" },
          });
        });
      }),
  );
});

// Handle pesan dari main thread
self.addEventListener("message", (event) => {
  if (event.data && event.data.type === "SKIP_WAITING") {
    self.skipWaiting();
  }
});

// Notifikasi push (siap untuk integrasi backend)
self.addEventListener("push", (event) => {
  const data = event.data ? event.data.json() : {};
  const title = data.title || "Tahfizh Mutiara Darul Quran";
  const options = {
    body: data.body || "Ada notifikasi baru dari pesantren",
    icon: data.icon || "./icon-192.png",
    badge: "./icon-192.png",
    vibrate: [100, 50, 100],
    data: { url: data.url || "./" },
    actions: [
      { action: "open", title: "Buka Aplikasi" },
      { action: "close", title: "Tutup" },
    ],
  };
  event.waitUntil(self.registration.showNotification(title, options));
});

// Klik notifikasi
self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  if (event.action === "open" || !event.action) {
    event.waitUntil(clients.openWindow(event.notification.data.url || "./"));
  }
});
