import { createRoot } from "react-dom/client";
import App from "./App.tsx";
import "./index.css";
import { installApiReadinessGate, ensureApiReady, API_BASE_URL } from "./lib/api";

// Hold backend calls until the Render free tier instance is awake (sleeps after 15 min)
installApiReadinessGate();
// Start the wake-up while the page paints so the first data load is not delayed
void ensureApiReady(API_BASE_URL);

// Light mode by default (remove dark class)
// document.documentElement.classList.add("dark");

createRoot(document.getElementById("root")!).render(<App />);
