import { createFileRoute } from "@tanstack/react-router";
import Page from "@/pages/Legal";

export const Route = createFileRoute("/_public/legal/$doc")({
  ssr: false,
  head: () => ({
    meta: [
      { title: "Legal — DoorstepGo" },
      { name: "description", content: "DoorstepGo terms, privacy policy and legal documents." },
      { property: "og:title", content: "Legal — DoorstepGo" },
      { property: "og:description", content: "DoorstepGo terms, privacy policy and legal documents." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Page,
});
