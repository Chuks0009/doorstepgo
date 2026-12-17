import { createFileRoute } from "@tanstack/react-router";
import Page from "@/pages/auth/Login";

export const Route = createFileRoute("/login")({
  ssr: false,
  head: () => ({
    meta: [
      { title: "Sign In — DoorstepGo" },
      { name: "description", content: "Sign in to your DoorstepGo account." },
      { property: "og:title", content: "Sign In — DoorstepGo" },
      { property: "og:description", content: "Sign in to your DoorstepGo account." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Page,
});
