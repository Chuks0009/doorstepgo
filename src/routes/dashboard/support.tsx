import { createFileRoute } from "@tanstack/react-router";
import Page from "@/pages/dashboard/Support";

export const Route = createFileRoute("/dashboard/support")({
  ssr: false,
  head: () => ({
    meta: [
      { title: "Support — DoorstepGo" },
      { name: "description", content: "Get help with your DoorstepGo bookings." },
      { property: "og:title", content: "Support — DoorstepGo" },
      { property: "og:description", content: "Get help with your DoorstepGo bookings." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Page,
});
