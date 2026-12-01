import {
  useEffect,
  useSyncExternalStore,
  type AnchorHTMLAttributes,
  type JSX,
  type MouseEvent,
  type ReactNode,
} from "react";
import { stripBase, withBase } from "./lib/base";

const listeners = new Set<() => void>();

function emit(): void {
  for (const listener of listeners) listener();
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  window.addEventListener("popstate", listener);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("popstate", listener);
  };
}

export function pathnameSnapshot(): string {
  return stripBase(window.location.pathname);
}

export function usePathname(): string {
  return useSyncExternalStore(subscribe, pathnameSnapshot);
}

export function navigate(to: string, options?: { replace?: boolean }): void {
  const url = withBase(to);
  if (options?.replace) window.history.replaceState({}, "", url);
  else window.history.pushState({}, "", url);
  emit();
}

export function Link({
  href,
  children,
  ...rest
}: { href: string; children: ReactNode } & Omit<AnchorHTMLAttributes<HTMLAnchorElement>, "href">): JSX.Element {
  function onClick(event: MouseEvent<HTMLAnchorElement>): void {
    rest.onClick?.(event);
    if (event.defaultPrevented) return;
    if (event.button !== 0) return;
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    if (rest.target && rest.target !== "_self") return;
    if (rest.download != null) return;
    if (!href.startsWith("/") || href.startsWith("//")) return;
    event.preventDefault();
    navigate(href);
  }

  return (
    <a {...rest} href={withBase(href)} onClick={onClick}>
      {children}
    </a>
  );
}

export function Redirect({ to }: { to: string }): null {
  useEffect(() => {
    if (stripBase(window.location.pathname) !== to) navigate(to, { replace: true });
  }, [to]);
  return null;
}
