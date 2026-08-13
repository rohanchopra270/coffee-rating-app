import { RouteLoading } from "@/components/spinner";

// Safe to use a route-level fallback here: unlike the Map/Feed/Profile tabs,
// this page doesn't render its own TabBar, so replacing it with a spinner
// doesn't make navigation chrome flicker out of existence.
export default function Loading() {
  return <RouteLoading label="Loading clubs…" />;
}
