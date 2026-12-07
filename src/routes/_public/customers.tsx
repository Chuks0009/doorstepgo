import { createFileRoute } from "@tanstack/react-router";
import Page from "@/pages/customers/Customers";

export const Route = createFileRoute("/_public/customers")({
  ssr: false,
  head: () => ({
    meta: [
      { title: "For Customers — DoorstepGo" },
      { name: "description", content: "How DoorstepGo works for students and residents of Awka." },
      { property: "og:title", content: "For Customers — DoorstepGo" },
      { property: "og:description", content: "How DoorstepGo works for students and residents of Awka." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Page,
});
