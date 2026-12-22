import {
  useEffect,
  useSyncExternalStore,
  type AnchorHTMLAttributes,
  type JSX,
  type MouseEvent,
  type ReactNode,
} from "react";
import { stripBase, withBase } from "./lib/base";

export type Go = () => boolean | Promise<boolean>;
type LeaveGuard = (go: Go) => void;

const listeners = new Set<() => void>();
let guard: LeaveGuard | null = null;
let address = "";
let letThrough = false;

function arrive(): void {
  address = window.location.href;
  for (const listener of listeners) listener();
}

function subscribe(listener: () => void): () => void {
  if (listeners.size === 0) window.addEventListener("popstate", onPopState);
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
    if (listeners.size === 0) window.removeEventListener("popstate", onPopState);
  };
}

export function pathnameSnapshot(): string {
  return stripBase(window.location.pathname);
}

export function usePathname(): string {
  return useSyncExternalStore(subscribe, pathnameSnapshot);
}

export function guardLeaving(next: LeaveGuard): () => void {
  guard = next;
  address = window.location.href;
  return () => {
    if (guard === next) guard = null;
  };
}

export function leavePage(go: Go): void {
  if (guard) guard(go);
  else void go();
}

function onPopState(): void {
  const samePage = () => stripBase(new URL(address).pathname) === pathnameSnapshot();
  if (!guard || letThrough || samePage()) {
    letThrough = false;
    arrive();
    return;
  }
  window.history.pushState({}, "", address);
  guard(() => {
    letThrough = true;
    window.history.back();
    return true;
  });
}

export function navigate(to: string, options?: { replace?: boolean }): void {
  const url = withBase(to);
  const go = () => {
    if (options?.replace) window.history.replaceState({}, "", url);
    else window.history.pushState({}, "", url);
    arrive();
    return true;
  };
  if (to.split(/[?#]/, 1)[0] === pathnameSnapshot()) go();
  else leavePage(go);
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
