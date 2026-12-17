import { createFileRoute } from "@tanstack/react-router";
import Page from "@/pages/tracking/TrackBooking";

export const Route = createFileRoute("/_public/track-booking")({
  ssr: false,
  head: () => ({
    meta: [
      { title: "Track a Ride — DoorstepGo" },
      { name: "description", content: "Follow your DoorstepGo ride in real time." },
      { property: "og:title", content: "Track a Ride — DoorstepGo" },
      { property: "og:description", content: "Follow your DoorstepGo ride in real time." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Page,
});
