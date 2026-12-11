import { useEffect } from "react";
import { LoginIsland } from "../components/auth/LoginIsland";

export function LoginPage() {
  useEffect(() => {
    document.title = "Sign in · newspapper";
  }, []);

  return (
    <main className="flex min-h-dvh items-center justify-center p-card">
      <LoginIsland />
    </main>
  );
}
