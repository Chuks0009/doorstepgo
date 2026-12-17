import { createFileRoute } from "@tanstack/react-router";
import Page from "@/pages/market/MarketTrack";

export const Route = createFileRoute("/_public/marketplace/track/$reference")({
  ssr: false,
  head: () => ({
    meta: [
      { title: "Track Market Order — DoorstepGo" },
      { name: "description", content: "Track your DoorstepGo market order." },
      { property: "og:title", content: "Track Market Order — DoorstepGo" },
      { property: "og:description", content: "Track your DoorstepGo market order." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Page,
});
