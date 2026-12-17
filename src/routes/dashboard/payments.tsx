import { createFileRoute } from "@tanstack/react-router";
import Page from "@/pages/dashboard/Payments";

export const Route = createFileRoute("/dashboard/payments")({
  ssr: false,
  head: () => ({
    meta: [
      { title: "Payments — DoorstepGo" },
      { name: "description", content: "Your DoorstepGo payment history." },
      { property: "og:title", content: "Payments — DoorstepGo" },
      { property: "og:description", content: "Your DoorstepGo payment history." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Page,
});
