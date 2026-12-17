import { createFileRoute } from "@tanstack/react-router";
import Page from "@/pages/dashboard/Bookings";

export const Route = createFileRoute("/dashboard/bookings/")({
  ssr: false,
  head: () => ({
    meta: [
      { title: "My Bookings — DoorstepGo" },
      { name: "description", content: "Your DoorstepGo ride bookings." },
      { property: "og:title", content: "My Bookings — DoorstepGo" },
      { property: "og:description", content: "Your DoorstepGo ride bookings." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Page,
});
