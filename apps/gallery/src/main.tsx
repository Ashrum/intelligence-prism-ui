import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { App } from "./gallery-app.js";
import "./styles.css";
import "./gallery-harness.css";
import "./gallery-shell.css";

const root = document.getElementById("root");
if (!root) throw new Error("Missing gallery root.");

createRoot(root).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
