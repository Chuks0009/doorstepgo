import { createFileRoute } from "@tanstack/react-router";
import Page from "@/pages/RequestQuote";

export const Route = createFileRoute("/_public/request-quote")({
  ssr: false,
  head: () => ({
    meta: [
      { title: "Request a Quote — DoorstepGo" },
      { name: "description", content: "Get a custom quote for group transport, corporate shuttles and bulk deliveries." },
      { property: "og:title", content: "Request a Quote — DoorstepGo" },
      { property: "og:description", content: "Get a custom quote for group transport, corporate shuttles and bulk deliveries." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Page,
});
