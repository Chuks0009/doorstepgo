import { createFileRoute } from "@tanstack/react-router";
import Page from "@/pages/admin/Bookings";

export const Route = createFileRoute("/admin/bookings")({
  ssr: false,
  head: () => ({
    meta: [
      { title: "Ride Bookings — DoorstepGo Admin" },
      { name: "description", content: "Manage DoorstepGo ride bookings." },
      { property: "og:title", content: "Ride Bookings — DoorstepGo Admin" },
      { property: "og:description", content: "Manage DoorstepGo ride bookings." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Page,
});
