import { createRoot } from "react-dom/client";
import App from "./App";
import { loadReport } from "./state";
import "./style.css";
import "./exhibition.css";
import "./presentation-theme.css";
createRoot(document.getElementById("root")!).render(<App />);
void loadReport();
if (import.meta.env.PROD && "serviceWorker" in navigator)
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("./sw.js").catch(() => {});
  });

const dsn = import.meta.env.VITE_SENTRY_DSN;
if (import.meta.env.PROD && dsn) {
  import("@sentry/browser")
    .then((Sentry) =>
      Sentry.init({
        dsn,
        sendDefaultPii: false,
        integrations: [Sentry.browserTracingIntegration()],
        tracesSampleRate: 0.05,
        tracePropagationTargets: [location.origin],
      }),
    )
    .catch(() => {});
}
