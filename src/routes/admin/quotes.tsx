import { createFileRoute } from "@tanstack/react-router";
import Page from "@/pages/admin/Quotes";

export const Route = createFileRoute("/admin/quotes")({
  ssr: false,
  head: () => ({
    meta: [
      { title: "Quote Requests — DoorstepGo Admin" },
      { name: "description", content: "Manage DoorstepGo quote requests." },
      { property: "og:title", content: "Quote Requests — DoorstepGo Admin" },
      { property: "og:description", content: "Manage DoorstepGo quote requests." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Page,
});
