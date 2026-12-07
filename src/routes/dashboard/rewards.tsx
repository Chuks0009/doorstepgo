import { createFileRoute } from "@tanstack/react-router";
import Page from "@/pages/dashboard/Rewards";

export const Route = createFileRoute("/dashboard/rewards")({
  ssr: false,
  head: () => ({
    meta: [
      { title: "Rewards — DoorstepGo" },
      { name: "description", content: "Your DoorstepGo rewards and referrals." },
      { property: "og:title", content: "Rewards — DoorstepGo" },
      { property: "og:description", content: "Your DoorstepGo rewards and referrals." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Page,
});
