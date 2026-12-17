import { createFileRoute } from "@tanstack/react-router";
import Page from "@/pages/services/DeliveryServices";

export const Route = createFileRoute("/_public/services/delivery")({
  ssr: false,
  head: () => ({
    meta: [
      { title: "Doorstep Delivery — DoorstepGo" },
      { name: "description", content: "Send and receive packages to your hostel or doorstep in Awka." },
      { property: "og:title", content: "Doorstep Delivery — DoorstepGo" },
      { property: "og:description", content: "Send and receive packages to your hostel or doorstep in Awka." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Page,
});
