import { createFileRoute } from "@tanstack/react-router";
import Page from "@/pages/auth/Register";

export const Route = createFileRoute("/register")({
  ssr: false,
  head: () => ({
    meta: [
      { title: "Create Account — DoorstepGo" },
      { name: "description", content: "Create your DoorstepGo account to book rides and deliveries." },
      { property: "og:title", content: "Create Account — DoorstepGo" },
      { property: "og:description", content: "Create your DoorstepGo account to book rides and deliveries." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Page,
});
