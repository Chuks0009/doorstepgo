import { createFileRoute } from "@tanstack/react-router";
import Page from "@/pages/admin/Merchants";

export const Route = createFileRoute("/admin/merchants")({
  ssr: false,
  head: () => ({
    meta: [
      { title: "Merchants — DoorstepGo Admin" },
      { name: "description", content: "Manage DoorstepGo merchants." },
      { property: "og:title", content: "Merchants — DoorstepGo Admin" },
      { property: "og:description", content: "Manage DoorstepGo merchants." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Page,
});
