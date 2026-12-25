import { createRoot } from "react-dom/client";
import "./index.css";
import App from "./App.jsx";

if (!__APERCU__) {
  import("virtual:pwa-register").then(({ registerSW }) => registerSW({ immediate: true }));
}

createRoot(document.getElementById("root")).render(<App />);
