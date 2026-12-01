import { createRoot } from "react-dom/client";
import { initAppearance } from "./lib/appearance";
import { Routes } from "./routes";
import "./styles/index.css";

initAppearance();

const root = document.getElementById("root");
if (!root) throw new Error("#root is missing from index.html");

createRoot(root).render(<Routes />);
