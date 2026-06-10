import React from "react";
import ReactDOM from "react-dom/client";
import { SaltProvider } from "@salt-ds/core";
import "@salt-ds/theme/index.css";
import { App } from "./App.js";
import "./styles.css";

ReactDOM.createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <SaltProvider mode="dark" density="medium">
      <App />
    </SaltProvider>
  </React.StrictMode>,
);
