import { createFileRoute } from "@tanstack/react-router";
import Page from "@/pages/dashboard/BookingDetail";

export const Route = createFileRoute("/dashboard/bookings/$id")({
  ssr: false,
  head: () => ({
    meta: [
      { title: "Booking Details — DoorstepGo" },
      { name: "description", content: "Details of your DoorstepGo booking." },
      { property: "og:title", content: "Booking Details — DoorstepGo" },
      { property: "og:description", content: "Details of your DoorstepGo booking." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Page,
});
