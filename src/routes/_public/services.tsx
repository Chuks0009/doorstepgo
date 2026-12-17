import { createFileRoute } from "@tanstack/react-router";
import Page from "@/pages/services/ServicesOverview";

export const Route = createFileRoute("/_public/services")({
  ssr: false,
  head: () => ({
    meta: [
      { title: "Services — DoorstepGo" },
      { name: "description", content: "Motorcycle rides, tricycle rides, shuttle hire and doorstep delivery in Awka." },
      { property: "og:title", content: "Services — DoorstepGo" },
      { property: "og:description", content: "Motorcycle rides, tricycle rides, shuttle hire and doorstep delivery in Awka." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Page,
});
