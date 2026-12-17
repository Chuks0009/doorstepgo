import { createFileRoute } from "@tanstack/react-router";
import Page from "@/pages/booking/Checkout";

export const Route = createFileRoute("/_public/checkout/$reference")({
  ssr: false,
  head: () => ({
    meta: [
      { title: "Checkout — DoorstepGo" },
      { name: "description", content: "Review and confirm your DoorstepGo booking." },
      { property: "og:title", content: "Checkout — DoorstepGo" },
      { property: "og:description", content: "Review and confirm your DoorstepGo booking." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Page,
});
