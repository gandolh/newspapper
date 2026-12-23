import { useEffect, type ReactNode } from "react";
import { BottomBar, Sidebar } from "../components/Sidebar";
import { BandProvider, useBandSlot } from "../components/ui";
import { cn } from "../lib/cn";

export function App({
  title = "newspapper",
  width = "default",
  children,
}: {
  title?: string;
  width?: "default" | "fluid";
  children: ReactNode;
}) {
  useEffect(() => {
    document.title = `${title} · newspapper`;
  }, [title]);

  const [slot, setSlot] = useBandSlot();

  return (
    <div className={cn("flex min-h-dvh flex-col", width === "fluid" && "h-dvh min-h-[max(720px,100dvh)] phone:h-auto")}>
      <header className="relative z-sticky border-b border-rule bg-paper text-graphite shadow-waxed">
        <Sidebar />
        <div ref={setSlot} />
      </header>

      <BandProvider slot={slot}>
        <main
          className={cn("min-h-0 min-w-0 flex-1", width === "fluid" ? "flex flex-col" : "mx-auto w-full max-w-content")}
        >
          {children}
        </main>
      </BandProvider>

      <BottomBar />
    </div>
  );
}
