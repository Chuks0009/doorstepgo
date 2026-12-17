import { createFileRoute } from "@tanstack/react-router";
import Page from "@/pages/admin/MarketOrders";

export const Route = createFileRoute("/admin/market")({
  ssr: false,
  head: () => ({
    meta: [
      { title: "Market Orders — DoorstepGo Admin" },
      { name: "description", content: "Manage DoorstepGo market orders." },
      { property: "og:title", content: "Market Orders — DoorstepGo Admin" },
      { property: "og:description", content: "Manage DoorstepGo market orders." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Page,
});
