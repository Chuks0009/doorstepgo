import { createFileRoute } from "@tanstack/react-router";
import Page from "@/pages/dashboard/Deliveries";

export const Route = createFileRoute("/dashboard/deliveries/")({
  ssr: false,
  head: () => ({
    meta: [
      { title: "My Deliveries — DoorstepGo" },
      { name: "description", content: "Your DoorstepGo deliveries." },
      { property: "og:title", content: "My Deliveries — DoorstepGo" },
      { property: "og:description", content: "Your DoorstepGo deliveries." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Page,
});
