import { createContext, useContext } from "react";
import type { IconName } from "./Icon";

export type ToastLink = { href: string; label: string };

export type ToastAlert = {
  title: string;
  detail: string;
  icon: IconName;
  tone: "up" | "accent" | "gold";
  href: string;
  onOpen: () => void;
};

export type ToastApi = {
  show: (message: string, icon?: IconName, link?: ToastLink) => void;
  error: (message: string, raw: unknown, link?: ToastLink) => void;
  alert: (alert: ToastAlert) => void;
};

export const ToastContext = createContext<ToastApi | null>(null);

export function useToast(): ToastApi {
  const api = useContext(ToastContext);
  if (!api) throw new Error("useToast must be used inside <ToastProvider>");
  return api;
}
