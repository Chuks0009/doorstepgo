import { createFileRoute } from "@tanstack/react-router";
import Page from "@/pages/Faq";

export const Route = createFileRoute("/_public/faq")({
  ssr: false,
  head: () => ({
    meta: [
      { title: "FAQ — DoorstepGo" },
      { name: "description", content: "Answers to common questions about DoorstepGo rides and deliveries." },
      { property: "og:title", content: "FAQ — DoorstepGo" },
      { property: "og:description", content: "Answers to common questions about DoorstepGo rides and deliveries." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Page,
});
