"use strict";

const CACHE_NAME = "phrase-context-v12";
const APP_SHELL = [
  "./",
  "./index.html",
  "./app.css",
  "./data.js",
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
  "./scenes/alpine.jpg",
  "./scenes/harbor.jpg",
  "./scenes/bloom.jpg",
  "./scenes/moonlit.jpg",
  "./scenes/glimmer.jpg",
  "./scenes/snowfall.jpg",
  "./scenes/sanctuary.jpg",
  "./scenes/moonrise.jpg",
  "./scenes/reflection.jpg",
  "./scenes/luminous.jpg",
  "./scenes/solitude.jpg",
  "./scenes/aurora.jpg",
  "./scenes/twilight.jpg",
  "./scenes/beacon.jpg",
  "./scenes/petrichor.jpg",
  "./scenes/mist.jpg",
  "./scenes/voyage.jpg",
  "./scenes/cliffside.jpg",
  "./scenes/starlight.jpg",
  "./scenes/surge.jpg",
  "./scenes/meadow.jpg",
  "./scenes/autumn.jpg"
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
