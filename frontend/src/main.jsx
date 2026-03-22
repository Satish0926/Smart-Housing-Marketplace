import React from "react";
import ReactDOM from "react-dom/client";
import { BrowserRouter } from "react-router-dom";
import App from "./App";
import ErrorBoundary from "./components/ErrorBoundary";
import GlobalErrorListener from "./components/GlobalErrorListener";
import { AuthProvider } from "./context/AuthContext";
import "./styles/index.css";

ReactDOM.createRoot(document.getElementById("root")).render(
  <React.StrictMode>
    <BrowserRouter>
      <AuthProvider>
        <GlobalErrorListener>
          <ErrorBoundary>
            <App />
          </ErrorBoundary>
        </GlobalErrorListener>
      </AuthProvider>
    </BrowserRouter>
  </React.StrictMode>
);
