import { createFileRoute } from "@tanstack/react-router";
import Page from "@/pages/Home";

export const Route = createFileRoute("/_public/")({
  ssr: false,
  head: () => ({
    meta: [
      { title: "DoorstepGo — Campus Rides & Doorstep Delivery in Awka" },
      { name: "description", content: "Book rides, tricycles and doorstep delivery around Ifite-Awka and UNIZIK." },
      { property: "og:title", content: "DoorstepGo — Campus Rides & Doorstep Delivery in Awka" },
      { property: "og:description", content: "Book rides, tricycles and doorstep delivery around Ifite-Awka and UNIZIK." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Page,
});
