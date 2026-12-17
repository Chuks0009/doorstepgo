import { createFileRoute } from "@tanstack/react-router";
import Page from "@/pages/auth/AdminLogin";

export const Route = createFileRoute("/admin_/login")({
  ssr: false,
  head: () => ({
    meta: [
      { title: "Staff Sign In — DoorstepGo Admin" },
      { name: "description", content: "Sign in to the DoorstepGo admin console." },
      { property: "og:title", content: "Staff Sign In — DoorstepGo Admin" },
      { property: "og:description", content: "Sign in to the DoorstepGo admin console." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Page,
});
