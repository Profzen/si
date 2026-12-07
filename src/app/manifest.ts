import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Soirée d’intégration 2026–2027 · AEEMT-FSS",
    short_name: "AEEMT-FSS",
    description:
      "Soirée d’intégration AEEMT-FSS 2026–2027 — Dimanche 27 décembre 2026 à 14h00 à la Maison du bien-être, Djidjolé.",
    start_url: "/",
    display: "standalone",
    background_color: "#fbf8f4",
    theme_color: "#fbf8f4",
    lang: "fr",
    icons: [
      {
        src: "/icon.svg",
        sizes: "any",
        type: "image/svg+xml",
      },
    ],
  };
}
