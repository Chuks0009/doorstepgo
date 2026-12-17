import { createFileRoute } from "@tanstack/react-router";
import Page from "@/pages/Contact";

export const Route = createFileRoute("/_public/contact")({
  ssr: false,
  head: () => ({
    meta: [
      { title: "Contact Us — DoorstepGo" },
      { name: "description", content: "Reach the DoorstepGo team for help with rides and deliveries." },
      { property: "og:title", content: "Contact Us — DoorstepGo" },
      { property: "og:description", content: "Reach the DoorstepGo team for help with rides and deliveries." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Page,
});
