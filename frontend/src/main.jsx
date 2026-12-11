import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { Provider } from "react-redux";
import { Toaster } from "react-hot-toast";
import App from "./App";
import { store } from "./app/store";
import "./index.css";

createRoot(document.getElementById("root")).render(
  <StrictMode>
    <Provider store={store}>
      <App />
      <Toaster
        position="top-center"
        toastOptions={{
          style: {
            maxWidth: "calc(100vw - 2rem)",
            background: "var(--c-surface)",
            color: "var(--c-ink)",
            border: "1px solid var(--c-line)",
          },
        }}
      />
    </Provider>
  </StrictMode>,
);
