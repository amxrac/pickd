import { useLocation, useSearchParams } from "react-router";

export type Section = "lobby" | "entries" | "notifications";

export function useParentSection(): Section | null {
  const { pathname } = useLocation();
  const [params] = useSearchParams();
  if (pathname !== "/table") return null;
  const from = params.get("from");
  return from === "entries" || from === "notifications" ? from : "lobby";
}
