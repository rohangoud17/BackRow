import { Component, type ErrorInfo, type ReactNode } from "react";
import { Button } from "./Button";

interface Props {
  /** Which screen, for the console message. */
  screen: string;
  children: ReactNode;
}

/**
 * One per screen (main.tsx keys it by route), so a crash shows a way out
 * instead of a blank page, and moving to another route starts clean. It
 * shows no error details: they can include data from the server.
 */
export class ErrorBoundary extends Component<Props, { failed: boolean }> {
  state = { failed: false };

  static getDerivedStateFromError(): { failed: boolean } {
    return { failed: true };
  }

  componentDidCatch(error: Error, info: ErrorInfo): void {
    console.error(`[backrow] the ${this.props.screen} screen crashed`, error, info.componentStack);
  }

  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <main className="center" role="alert">
        <h1>Something went wrong</h1>
        <p>This screen hit an unexpected error. Reloading the page usually fixes it.</p>
        <div className="center-actions">
          <Button onClick={() => window.location.reload()}>Reload</Button>
          <Button variant="outline" onClick={() => window.location.assign("/")}>
            Back home
          </Button>
        </div>
      </main>
    );
  }
}
