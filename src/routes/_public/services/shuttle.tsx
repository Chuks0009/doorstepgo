import { createFileRoute } from "@tanstack/react-router";
import Page from "@/pages/services/Shuttle";

export const Route = createFileRoute("/_public/services/shuttle")({
  ssr: false,
  head: () => ({
    meta: [
      { title: "Shuttle & Group Hire — DoorstepGo" },
      { name: "description", content: "Group and corporate shuttle hire around Awka and Anambra State." },
      { property: "og:title", content: "Shuttle & Group Hire — DoorstepGo" },
      { property: "og:description", content: "Group and corporate shuttle hire around Awka and Anambra State." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Page,
});
