import { createFileRoute } from "@tanstack/react-router";
import Page from "@/pages/services/Motorcycle";

export const Route = createFileRoute("/_public/services/motorcycle")({
  ssr: false,
  head: () => ({
    meta: [
      { title: "Motorcycle Rides — DoorstepGo" },
      { name: "description", content: "Fast motorcycle rides across Ifite-Awka and UNIZIK campus." },
      { property: "og:title", content: "Motorcycle Rides — DoorstepGo" },
      { property: "og:description", content: "Fast motorcycle rides across Ifite-Awka and UNIZIK campus." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Page,
});
