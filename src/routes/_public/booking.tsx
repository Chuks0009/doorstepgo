import { createFileRoute } from "@tanstack/react-router";
import Page from "@/pages/booking/RideBooking";

export const Route = createFileRoute("/_public/booking")({
  ssr: false,
  head: () => ({
    meta: [
      { title: "Book a Ride — DoorstepGo" },
      { name: "description", content: "Book a motorcycle or tricycle ride in under a minute." },
      { property: "og:title", content: "Book a Ride — DoorstepGo" },
      { property: "og:description", content: "Book a motorcycle or tricycle ride in under a minute." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Page,
});
