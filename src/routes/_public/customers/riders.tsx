import { createFileRoute } from "@tanstack/react-router";
import Page from "@/pages/customers/Riders";

export const Route = createFileRoute("/_public/customers/riders")({
  ssr: false,
  head: () => ({
    meta: [
      { title: "Ride With Us — DoorstepGo" },
      { name: "description", content: "Earn as a DoorstepGo rider around Ifite-Awka and UNIZIK." },
      { property: "og:title", content: "Ride With Us — DoorstepGo" },
      { property: "og:description", content: "Earn as a DoorstepGo rider around Ifite-Awka and UNIZIK." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Page,
});
