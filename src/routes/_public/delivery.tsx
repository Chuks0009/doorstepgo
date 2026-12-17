import { createFileRoute } from "@tanstack/react-router";
import Page from "@/pages/booking/DeliveryBooking";

export const Route = createFileRoute("/_public/delivery")({
  ssr: false,
  head: () => ({
    meta: [
      { title: "Book a Delivery — DoorstepGo" },
      { name: "description", content: "Schedule a doorstep pickup and delivery around Awka." },
      { property: "og:title", content: "Book a Delivery — DoorstepGo" },
      { property: "og:description", content: "Schedule a doorstep pickup and delivery around Awka." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Page,
});
