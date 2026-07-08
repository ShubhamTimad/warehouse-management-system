import React from "react";
import ReactDOM from "react-dom/client";
import { BrowserRouter } from "react-router-dom";
import App from "./App";
import { AppToaster } from "./components/app-toaster";
import { AuthProvider } from "./context/auth-context";
import "./index.css";
import "./styles.css";
import "./styles/workspace-legacy-bridge.css";

interface StartupErrorBoundaryState {
  error: Error | null;
}

class StartupErrorBoundary extends React.Component<React.PropsWithChildren, StartupErrorBoundaryState> {
  state: StartupErrorBoundaryState = { error: null };

  static getDerivedStateFromError(error: Error): StartupErrorBoundaryState {
    return { error };
  }

  componentDidCatch(error: Error) {
    console.error("Frontend startup error", error);
  }

  render() {
    if (this.state.error) {
      return (
        <main className="screen-center">
          <div className="loading-panel">
            <div className="form-error">
              <strong>Application failed to start.</strong>
              <div>{this.state.error.message}</div>
            </div>
          </div>
        </main>
      );
    }

    return this.props.children;
  }
}

const rootElement = document.getElementById("root");

if (!rootElement) {
  throw new Error("Root element #root was not found.");
}

ReactDOM.createRoot(rootElement).render(
  <React.StrictMode>
    <StartupErrorBoundary>
      <BrowserRouter>
        <AuthProvider>
          <App />
          <AppToaster />
        </AuthProvider>
      </BrowserRouter>
    </StartupErrorBoundary>
  </React.StrictMode>,
);
