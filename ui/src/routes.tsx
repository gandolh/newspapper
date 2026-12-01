import type { ComponentType } from "react";
import ProofSheet from "./proofSheet";
import { App } from "./layouts/App";
import { EditorIsland } from "./components/editor/EditorIsland";
import { PostsIsland } from "./components/posts/PostsIsland";
import { ReaderIsland } from "./components/reader/ReaderIsland";
import { SettingsIsland } from "./components/settings/SettingsIsland";
import { Redirect, usePathname } from "./router";
import { LoginPage } from "./pages/Login";

type Sheet = { title: string; width?: "default" | "fluid"; Island: ComponentType };

const sheets: Record<string, Sheet> = {
  "/": { title: "Editor", width: "fluid", Island: EditorIsland },
  "/posts": { title: "Posts", Island: PostsIsland },
  "/reader": { title: "Reader", width: "fluid", Island: ReaderIsland },
  "/settings": { title: "Settings", Island: SettingsIsland },
  ...(ProofSheet ? { "/kitchen-sink": { title: "Kitchen Sink", Island: ProofSheet } } : {}),
};

export function Routes() {
  const path = usePathname();

  if (path === "/login") return <LoginPage />;

  const sheet = sheets[path];
  if (!sheet) {
    if (path === "/history") return <Redirect to="/posts" />;
    if (path === "/articles") return <Redirect to="/reader" />;
    return <Redirect to="/" />;
  }

  const { title, width, Island } = sheet;
  return (
    <App title={title} width={width}>
      <Island />
    </App>
  );
}
