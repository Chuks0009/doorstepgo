import { createFileRoute } from "@tanstack/react-router";
import Page from "@/pages/dashboard/Overview";

export const Route = createFileRoute("/dashboard/")({
  ssr: false,
  head: () => ({
    meta: [
      { title: "Dashboard — DoorstepGo" },
      { name: "description", content: "Your DoorstepGo trips, deliveries and account at a glance." },
      { property: "og:title", content: "Dashboard — DoorstepGo" },
      { property: "og:description", content: "Your DoorstepGo trips, deliveries and account at a glance." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Page,
});
