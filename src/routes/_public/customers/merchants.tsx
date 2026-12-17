import { createFileRoute } from "@tanstack/react-router";
import Page from "@/pages/customers/Merchants";

export const Route = createFileRoute("/_public/customers/merchants")({
  ssr: false,
  head: () => ({
    meta: [
      { title: "For Merchants — DoorstepGo" },
      { name: "description", content: "Deliver to your customers with DoorstepGo merchant tools." },
      { property: "og:title", content: "For Merchants — DoorstepGo" },
      { property: "og:description", content: "Deliver to your customers with DoorstepGo merchant tools." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Page,
});
