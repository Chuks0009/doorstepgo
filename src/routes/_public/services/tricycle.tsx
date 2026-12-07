import { createFileRoute } from "@tanstack/react-router";
import Page from "@/pages/services/Tricycle";

export const Route = createFileRoute("/_public/services/tricycle")({
  ssr: false,
  head: () => ({
    meta: [
      { title: "Tricycle Rides — DoorstepGo" },
      { name: "description", content: "Affordable keke rides for you and your friends around Awka." },
      { property: "og:title", content: "Tricycle Rides — DoorstepGo" },
      { property: "og:description", content: "Affordable keke rides for you and your friends around Awka." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Page,
});
