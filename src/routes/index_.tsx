import { Navigate, createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/index_")({
  ssr: false,
  component: () => <Navigate to="/" replace />,
});