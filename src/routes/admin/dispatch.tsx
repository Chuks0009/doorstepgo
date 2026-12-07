import { createFileRoute } from "@tanstack/react-router";
import Page from "@/pages/admin/Dispatch";

export const Route = createFileRoute("/admin/dispatch")({
  ssr: false,
  head: () => ({
    meta: [
      { title: "Delivery Dispatch — DoorstepGo Admin" },
      { name: "description", content: "Dispatch DoorstepGo deliveries." },
      { property: "og:title", content: "Delivery Dispatch — DoorstepGo Admin" },
      { property: "og:description", content: "Dispatch DoorstepGo deliveries." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Page,
});
