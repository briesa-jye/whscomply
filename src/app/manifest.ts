import type { MetadataRoute } from "next";
import { DEFAULT_DESCRIPTION } from "@/lib/site";

/** What a phone needs to install WHSCOMPLY like an app: a name, icons, how to open it and where it starts. */
export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/",
    name: "WHSCOMPLY",
    short_name: "WHSCOMPLY",
    description: DEFAULT_DESCRIPTION,
    lang: "en-AU",
    start_url: "/dashboard",
    scope: "/",
    display: "standalone",
    orientation: "portrait",
    background_color: "#ffffff",
    theme_color: "#ffffff",
    categories: ["business", "productivity"],
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icons/icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
      { src: "/icon.svg", sizes: "any", type: "image/svg+xml", purpose: "any" },
    ],
    // long-press the app icon for these
    shortcuts: [
      { name: "Report an incident", short_name: "Incident", url: "/dashboard/incidents", icons: [{ src: "/icons/icon-192.png", sizes: "192x192" }] },
      { name: "Capture a waste load", short_name: "Waste load", url: "/dashboard/environment/capture", icons: [{ src: "/icons/icon-192.png", sizes: "192x192" }] },
      { name: "Assistant", short_name: "Assistant", url: "/dashboard/assistant", icons: [{ src: "/icons/icon-192.png", sizes: "192x192" }] },
    ],
  };
}
