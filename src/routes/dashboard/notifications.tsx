import { createFileRoute } from "@tanstack/react-router";
import Page from "@/pages/dashboard/Notifications";

export const Route = createFileRoute("/dashboard/notifications")({
  ssr: false,
  head: () => ({
    meta: [
      { title: "Notifications — DoorstepGo" },
      { name: "description", content: "Your DoorstepGo notifications." },
      { property: "og:title", content: "Notifications — DoorstepGo" },
      { property: "og:description", content: "Your DoorstepGo notifications." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Page,
});
