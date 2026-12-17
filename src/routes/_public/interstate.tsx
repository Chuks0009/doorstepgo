import { createFileRoute } from "@tanstack/react-router";
import Page from "@/pages/services/Interstate";

export const Route = createFileRoute("/_public/interstate")({
  ssr: false,
  head: () => ({
    meta: [
      { title: "Interstate Travel — DoorstepGo" },
      { name: "description", content: "Book interstate trips from UNIZIK and Awka with DoorstepGo." },
      { property: "og:title", content: "Interstate Travel — DoorstepGo" },
      { property: "og:description", content: "Book interstate trips from UNIZIK and Awka with DoorstepGo." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Page,
});
