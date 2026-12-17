import { createFileRoute } from "@tanstack/react-router";
import Page from "@/pages/dashboard/MarketOrders";

export const Route = createFileRoute("/dashboard/market-orders")({
  ssr: false,
  head: () => ({
    meta: [
      { title: "Market Orders — DoorstepGo" },
      { name: "description", content: "Your DoorstepGo market orders." },
      { property: "og:title", content: "Market Orders — DoorstepGo" },
      { property: "og:description", content: "Your DoorstepGo market orders." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Page,
});
