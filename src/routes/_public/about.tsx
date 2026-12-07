import { createFileRoute } from "@tanstack/react-router";
import Page from "@/pages/About";

export const Route = createFileRoute("/_public/about")({
  ssr: false,
  head: () => ({
    meta: [
      { title: "About DoorstepGo" },
      { name: "description", content: "The team and story behind DoorstepGo, Awka's student mobility and delivery service." },
      { property: "og:title", content: "About DoorstepGo" },
      { property: "og:description", content: "The team and story behind DoorstepGo, Awka's student mobility and delivery service." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Page,
});
