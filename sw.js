"use strict";

const CACHE_NAME = "phrase-context-v18";
const APP_SHELL = [
  "./",
  "./index.html",
  "./app.css",
  "./data.js",
  "./voice-sprite.js",
  "./voice-sprite.wav",
  "./examples.js",
  "./app.js",
  "./manifest.webmanifest",
  "./icon.svg",
  "./icon-192.png",
  "./icon-512.png",
  "./apple-touch-icon.png",
  "./bg-meadow.svg",
  "./bg-mountain.svg",
  "./bg-snow.svg",
  "./bg-coast.svg",
  "./bg-forest.svg",
  "./bg-spring.svg",
  "./bg-night.svg",
  "./alpine.jpg",
  "./harbor.jpg",
  "./bloom.jpg",
  "./moonlit.jpg",
  "./glimmer.jpg",
  "./snowfall.jpg",
  "./sanctuary.jpg",
  "./moonrise.jpg",
  "./reflection.jpg",
  "./luminous.jpg",
  "./solitude.jpg",
  "./aurora.jpg",
  "./twilight.jpg",
  "./beacon.jpg",
  "./petrichor.jpg",
  "./mist.jpg",
  "./voyage.jpg",
  "./cliffside.jpg",
  "./starlight.jpg",
  "./surge.jpg",
  "./meadow.jpg",
  "./autumn.jpg"
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(APP_SHELL)).then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(keys.filter((key) => key !== CACHE_NAME).map((key) => caches.delete(key)))
      )
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (event) => {
  if (event.request.method !== "GET") return;
  const url = new URL(event.request.url);
  if (url.origin !== self.location.origin) return;

  if (event.request.mode === "navigate") {
    event.respondWith(
      fetch(event.request)
        .then((response) => {
          const copy = response.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put("./index.html", copy));
          return response;
        })
        .catch(() => caches.match("./index.html"))
    );
    return;
  }

  event.respondWith(
    caches.match(event.request).then((cached) => {
      if (cached) return cached;
      return fetch(event.request).then((response) => {
        if (!response || response.status !== 200 || response.type !== "basic") return response;
        const copy = response.clone();
        caches.open(CACHE_NAME).then((cache) => cache.put(event.request, copy));
        return response;
      });
    })
  );
});
