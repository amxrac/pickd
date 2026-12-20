import { createContext, useContext } from "react";
import type { IconName } from "./Icon";

export type ToastApi = {
  show: (message: string, icon?: IconName) => void;
  error: (message: string, raw: unknown) => void;
};

export const ToastContext = createContext<ToastApi | null>(null);

export function useToast(): ToastApi {
  const api = useContext(ToastContext);
  if (!api) throw new Error("useToast must be used inside <ToastProvider>");
  return api;
}
