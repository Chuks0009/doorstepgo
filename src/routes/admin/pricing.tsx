import { createFileRoute } from "@tanstack/react-router";
import Page from "@/pages/admin/Pricing";

export const Route = createFileRoute("/admin/pricing")({
  ssr: false,
  head: () => ({
    meta: [
      { title: "Prices — DoorstepGo Admin" },
      { name: "description", content: "Edit DoorstepGo fares, fees and product prices." },
      { property: "og:title", content: "Prices — DoorstepGo Admin" },
      { property: "og:description", content: "Edit DoorstepGo fares, fees and product prices." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Page,
});
