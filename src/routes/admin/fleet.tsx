import { createFileRoute } from "@tanstack/react-router";
import Page from "@/pages/admin/Fleet";

export const Route = createFileRoute("/admin/fleet")({
  ssr: false,
  head: () => ({
    meta: [
      { title: "Riders & Fleet — DoorstepGo Admin" },
      { name: "description", content: "Manage DoorstepGo riders and fleet." },
      { property: "og:title", content: "Riders & Fleet — DoorstepGo Admin" },
      { property: "og:description", content: "Manage DoorstepGo riders and fleet." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Page,
});
