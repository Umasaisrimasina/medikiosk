import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter } from "react-router-dom";
import App from "./App";
import { LangProvider } from "./LangContext";
import { EmergencyProvider } from "./emergency/EmergencyContext";
import { IntakeProvider } from "./IntakeContext";
import "./index.css";

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <BrowserRouter>
      <LangProvider>
        <EmergencyProvider>
          <IntakeProvider>
            <App />
          </IntakeProvider>
        </EmergencyProvider>
      </LangProvider>
    </BrowserRouter>
  </StrictMode>,
);
