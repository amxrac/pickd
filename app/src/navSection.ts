import { useLocation, useSearchParams } from "react-router";

export type Section = "lobby" | "entries";

export function useParentSection(): Section | null {
  const { pathname } = useLocation();
  const [params] = useSearchParams();
  if (pathname !== "/table") return null;
  return params.get("from") === "entries" ? "entries" : "lobby";
}
