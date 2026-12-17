import { createFileRoute } from "@tanstack/react-router";
import Page from "@/pages/market/Marketplace";

export const Route = createFileRoute("/_public/marketplace/")({
  ssr: false,
  head: () => ({
    meta: [
      { title: "Marketplace — DoorstepGo" },
      { name: "description", content: "Order groceries and essentials delivered to your door in Awka." },
      { property: "og:title", content: "Marketplace — DoorstepGo" },
      { property: "og:description", content: "Order groceries and essentials delivered to your door in Awka." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Page,
});
