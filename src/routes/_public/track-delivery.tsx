import { createFileRoute } from "@tanstack/react-router";
import Page from "@/pages/tracking/TrackDelivery";

export const Route = createFileRoute("/_public/track-delivery")({
  ssr: false,
  head: () => ({
    meta: [
      { title: "Track a Delivery — DoorstepGo" },
      { name: "description", content: "Follow your DoorstepGo delivery to your doorstep." },
      { property: "og:title", content: "Track a Delivery — DoorstepGo" },
      { property: "og:description", content: "Follow your DoorstepGo delivery to your doorstep." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Page,
});
