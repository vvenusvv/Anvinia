import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Anvinia", short_name: "Anvinia", start_url: "/", display: "standalone",
    background_color: "#070a18", theme_color: "#070a18",
    icons: [{ src: "/icon.svg", sizes: "any", type: "image/svg+xml" }],
  };
}
