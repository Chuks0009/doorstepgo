import { createFileRoute } from "@tanstack/react-router";
import Page from "@/pages/market/MarketCheckout";

export const Route = createFileRoute("/_public/marketplace/checkout")({
  ssr: false,
  head: () => ({
    meta: [
      { title: "Market Checkout — DoorstepGo" },
      { name: "description", content: "Confirm your DoorstepGo market order." },
      { property: "og:title", content: "Market Checkout — DoorstepGo" },
      { property: "og:description", content: "Confirm your DoorstepGo market order." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Page,
});
