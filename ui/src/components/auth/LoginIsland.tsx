import { useState } from "react";
import { Button, Card, Icon, Input } from "../ui";
import { useLogin, useSession, useSignInForm, useWardSignIn } from "@/lib/auth";
import { nextFromSearch, withBase } from "@/lib/base";
import { Redirect } from "@/router";
import { loginMessage, sessionReasonMessage, wardSignInMessage } from "./messages";

export function LoginIsland() {
  const session = useSession();
  const { login, pending, error } = useLogin();
  const ward = useWardSignIn();

  const { username, password, setUsername, setPassword, missing, usernameRef, passwordRef, submit } = useSignInForm({
    pending,
    login: (name, secret) => {
      ward.reset();
      return login(name, secret);
    },
  });
  const [next] = useState(() => nextFromSearch(window.location.search));
  const [reason] = useState(() => new URLSearchParams(window.location.search).get("reason"));

  if (session.status === "signed_in") return <Redirect to={next} />;

  const notice =
    sessionReasonMessage(session.status === "signed_out" ? session.reason : undefined) ??
    sessionReasonMessage(reason ?? undefined);
  const wardEnabled = session.status === "signed_out" && session.ward.enabled;

  const shownMessage = error ? loginMessage(error) : ward.error ? wardSignInMessage(ward.error) : undefined;

  return (
    <div className="w-[calc(var(--spacing-unit)*14)] max-w-full">
      <h1 className="mb-[4px] font-chrome text-board-title leading-board-title font-extrabold tracking-board-title text-graphite-deep wdth-title">
        newspapper
      </h1>
      <p className="mb-card text-body leading-body font-medium text-graphite-soft">Sign in to continue.</p>

      <Card padding="md">
        <form className="flex flex-col gap-snug" onSubmit={submit}>
          {notice && !error && !ward.error && (
            <p className="font-chrome text-hint leading-hint font-medium text-graphite-soft">{notice}</p>
          )}
          {shownMessage && (
            <p
              className="flex items-start gap-half font-chrome text-hint leading-hint font-medium text-grease"
              role="alert"
            >
              <Icon name="alert" /> {shownMessage}
            </p>
          )}
          {session.status === "error" && (
            <p
              className="flex items-start gap-half font-chrome text-hint leading-hint font-medium text-grease"
              role="alert"
            >
              <Icon name="alert" /> Could not check whether you are signed in. Reload to try again.
            </p>
          )}

          <Input
            label="Username"
            id="username"
            name="username"
            autoComplete="username"
            autoFocus
            required
            ref={usernameRef}
            value={username}
            aria-invalid={missing === "username" || undefined}
            {...(missing === "username" ? { error: "Enter your username." } : {})}
            onChange={(e) => setUsername(e.target.value)}
          />

          <Input
            label="Password"
            id="password"
            name="password"
            type="password"
            autoComplete="current-password"
            required
            ref={passwordRef}
            value={password}
            aria-invalid={missing === "password" || undefined}
            {...(missing === "password" ? { error: "Enter your password." } : {})}
            onChange={(e) => setPassword(e.target.value)}
          />

          <Button className="mt-hair" type="submit" loading={pending}>
            Sign in
          </Button>
        </form>

        {wardEnabled && (
          <div className="mt-snug flex flex-col gap-snug">
            <p className="flex items-center gap-snug text-label leading-label font-semibold text-graphite-soft before:h-px before:flex-1 before:bg-rule after:h-px after:flex-1 after:bg-rule">
              or
            </p>
            <Button
              variant="secondary"
              className="mt-hair"
              type="button"
              loading={ward.pending}
              onClick={() => {
                void ward.signIn({ returnTo: withBase(next) });
              }}
            >
              Sign in with Ward
            </Button>
          </div>
        )}
      </Card>
    </div>
  );
}
