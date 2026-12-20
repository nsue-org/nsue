import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "NSUE — Digital Administration HQ",
    short_name: "NSUE HQ",
    description:
      "Nigerian Students' Union in Egypt (NSUE) Executive Workspace & Student Portal",
    start_url: "/workspace",
    display: "standalone",
    background_color: "#ffffff",
    theme_color: "#0f6220",
    icons: [
      {
        src: "/assets/website/nsue-logo-192.png",
        sizes: "192x192",
        type: "image/png",
      },
      {
        src: "/assets/website/nsue-logo.png",
        sizes: "512x512",
        type: "image/png",
      },
    ],
  };
}
