import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import { VitePWA } from "vite-plugin-pwa";
import { viteSingleFile } from "vite-plugin-singlefile";
import pkg from "./package.json" with { type: "json" };

export default defineConfig(({ mode }) => {
  const apercu = mode === "apercu";
  return {
    base: "./",
    define: {
      __VERSION__: JSON.stringify(pkg.version),
      __APERCU__: JSON.stringify(apercu),
    },
    build: {
      outDir: apercu ? "dist-apercu" : "dist",
      // Tous les fichiers à plat : le site est servi depuis la racine du dépôt.
      assetsDir: "",
      chunkSizeWarningLimit: 1000,
    },
    plugins: [
      react(),
      tailwindcss(),
      ...(apercu
        ? [viteSingleFile()]
        : [
            VitePWA({
              registerType: "autoUpdate",
              injectRegister: false,
              manifest: {
                name: "Carnet d'entraînement",
                short_name: "Carnet",
                description: "Suivi de séances : programmes, charges, progression.",
                start_url: "./",
                scope: "./",
                display: "standalone",
                background_color: "#F5F5F4",
                theme_color: "#1C1917",
                lang: "fr",
                icons: [
                  { src: "icon-192.png", sizes: "192x192", type: "image/png" },
                  { src: "icon-512.png", sizes: "512x512", type: "image/png" },
                  { src: "icon-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
                ],
              },
              workbox: {
                globPatterns: ["**/*.{js,css,html}"],
                cleanupOutdatedCaches: true,
                // La nouvelle version remplace l'ancienne dès son téléchargement, sans attendre
                // que toutes les fenêtres de l'app soient fermées.
                skipWaiting: true,
                clientsClaim: true,
                // Seuls les fichiers au nom unique se passent d'empreinte. Avec
                // assetsDir vide, la valeur par défaut couvre aussi index.html :
                // le téléphone gardait alors l'ancienne page après une mise à jour.
                dontCacheBustURLsMatching: /^index-[\w-]{8}\.(js|css)$/,
                runtimeCaching: [
                  {
                    urlPattern: /^https:\/\/fonts\.googleapis\.com\/.*/i,
                    handler: "StaleWhileRevalidate",
                    options: { cacheName: "gfonts-css" },
                  },
                  {
                    urlPattern: /^https:\/\/fonts\.gstatic\.com\/.*/i,
                    handler: "CacheFirst",
                    options: {
                      cacheName: "gfonts-files",
                      expiration: { maxEntries: 30, maxAgeSeconds: 31536000 },
                    },
                  },
                ],
              },
            }),
          ]),
    ],
  };
});
