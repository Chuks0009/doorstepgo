import { createFileRoute } from "@tanstack/react-router";
import Page from "@/pages/dashboard/Addresses";

export const Route = createFileRoute("/dashboard/addresses")({
  ssr: false,
  head: () => ({
    meta: [
      { title: "Saved Places — DoorstepGo" },
      { name: "description", content: "Your saved pickup and drop-off places." },
      { property: "og:title", content: "Saved Places — DoorstepGo" },
      { property: "og:description", content: "Your saved pickup and drop-off places." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Page,
});
