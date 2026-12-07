import { createFileRoute } from "@tanstack/react-router";
import Page from "@/pages/dashboard/DeliveryDetail";

export const Route = createFileRoute("/dashboard/deliveries/$id")({
  ssr: false,
  head: () => ({
    meta: [
      { title: "Delivery Details — DoorstepGo" },
      { name: "description", content: "Details of your DoorstepGo delivery." },
      { property: "og:title", content: "Delivery Details — DoorstepGo" },
      { property: "og:description", content: "Details of your DoorstepGo delivery." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Page,
});
