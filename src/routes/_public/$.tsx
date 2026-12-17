import { createFileRoute } from "@tanstack/react-router";
import NotFoundPage from "@/pages/NotFound";

export const Route = createFileRoute("/_public/$")({
  ssr: false,
  head: () => ({
    meta: [
      { title: "Page not found · DoorstepGo" },
      {
        name: "description",
        content: "That page could not be found. Search DoorstepGo for rides, shuttles and doorstep delivery.",
      },
    ],
  }),
  component: NotFoundPage,
});
