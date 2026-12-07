import { createFileRoute } from "@tanstack/react-router";
import Page from "@/pages/dashboard/Profile";

export const Route = createFileRoute("/dashboard/profile")({
  ssr: false,
  head: () => ({
    meta: [
      { title: "Profile — DoorstepGo" },
      { name: "description", content: "Your DoorstepGo profile and settings." },
      { property: "og:title", content: "Profile — DoorstepGo" },
      { property: "og:description", content: "Your DoorstepGo profile and settings." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Page,
});
