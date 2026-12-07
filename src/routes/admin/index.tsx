import { createFileRoute } from "@tanstack/react-router";
import Page from "@/pages/admin/Overview";

export const Route = createFileRoute("/admin/")({
  ssr: false,
  head: () => ({
    meta: [
      { title: "Admin Overview — DoorstepGo" },
      { name: "description", content: "DoorstepGo operations overview." },
      { property: "og:title", content: "Admin Overview — DoorstepGo" },
      { property: "og:description", content: "DoorstepGo operations overview." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Page,
});
