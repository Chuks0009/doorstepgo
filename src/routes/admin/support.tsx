import { createFileRoute } from "@tanstack/react-router";
import Page from "@/pages/admin/Support";

export const Route = createFileRoute("/admin/support")({
  ssr: false,
  head: () => ({
    meta: [
      { title: "Support Inbox — DoorstepGo Admin" },
      { name: "description", content: "DoorstepGo support inbox." },
      { property: "og:title", content: "Support Inbox — DoorstepGo Admin" },
      { property: "og:description", content: "DoorstepGo support inbox." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Page,
});
