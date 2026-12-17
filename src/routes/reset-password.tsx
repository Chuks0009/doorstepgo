import { createFileRoute } from "@tanstack/react-router";
import Page from "@/pages/auth/ResetPassword";

export const Route = createFileRoute("/reset-password")({
  ssr: false,
  head: () => ({
    meta: [
      { title: "Reset Password — DoorstepGo" },
      { name: "description", content: "Choose a new password for your DoorstepGo account." },
      { property: "og:title", content: "Reset Password — DoorstepGo" },
      { property: "og:description", content: "Choose a new password for your DoorstepGo account." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Page,
});
