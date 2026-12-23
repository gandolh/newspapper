import { cn } from "../../lib/cn";
import { leavePage, Link } from "@/router";
import { useLogout, useSession } from "@/lib/auth";
import { ToastProvider, useToast } from "../ui";
import { withBase } from "@/lib/base";

const SESSION =
  "flex items-center gap-[18px] font-chrome text-body leading-body font-semibold phone:gap-snug phone:text-hint";
const LINK =
  "shrink-0 cursor-pointer border-none bg-transparent p-0 [font:inherit] text-graphite underline decoration-1 underline-offset-[3px] hover:not-disabled:text-graphite-deep phone:flex phone:min-h-[44px] phone:items-center";

export function SessionMenu() {
  return (
    <ToastProvider>
      <SessionLinks />
    </ToastProvider>
  );
}

function SessionLinks() {
  const { addToast } = useToast();
  const session = useSession();
  const { logout, pending } = useLogout();

  if (session.status !== "signed_in") {
    if (session.status === "loading") return null;
    return (
      <span className={SESSION}>
        <Link className={LINK} href="/login">
          Sign in
        </Link>
      </span>
    );
  }

  async function signOut() {
    const ended = await logout();
    if (ended) window.location.assign(withBase("/login"));
    else addToast("Couldn't sign out. You are still signed in.", "error");
    return ended;
  }

  return (
    <span className={SESSION}>
      <span
        className="overflow-hidden text-ellipsis whitespace-nowrap text-graphite-soft phone:hidden"
        title={session.user.username}
      >
        {session.user.username}
      </span>
      <button
        type="button"
        className={cn(LINK, "disabled:cursor-default disabled:text-graphite-soft")}
        disabled={pending}
        onClick={() => leavePage(signOut)}
      >
        Sign out
      </button>
    </span>
  );
}
