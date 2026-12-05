import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Moje lékařské zprávy",
    short_name: "Moje zprávy",
    start_url: "/",
    display: "standalone",
    background_color: "#fafaf9",
    theme_color: "#0f766e",
    icons: [{ src: "/icon.png", sizes: "512x512", type: "image/png" }],
  };
}
