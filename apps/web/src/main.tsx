import { StrictMode, Suspense, lazy } from "react";
import { createRoot } from "react-dom/client";
// Global styles first: each screen imports its own stylesheet, and those must
// come after these in the bundle so they win ties with the primitives.
import "./styles/fonts.css";
import "./styles/tokens.css";
import "./styles/base.css";
// The pre-redesign styles, kept until each screen is ported (sessions 3–7).
// Before ui.css, so where their class names collide (.card, .pill, .tag) the
// new primitives win.
import "./styles.css";
import "./styles/motion.css";
import "./styles/ui.css";
import { useRoute, navigate } from "./lib/router";
import { configError } from "./lib/config";
import { ThemeProvider } from "./theme/ThemeProvider";
import { PROJECTOR_THEME_KEY, THEME_KEY } from "./theme/theme";
import { ToastProvider } from "./components/ui";
import { Home } from "./screens/Home";
import { Audience } from "./screens/Audience";
import { Presenter } from "./screens/Presenter";
import { Projector } from "./screens/Projector";

// Vite replaces import.meta.env.DEV with `false` in production, so this branch
// and the dynamic import inside it are dropped from the production bundle.
const Styleguide = import.meta.env.DEV
  ? lazy(() => import("./screens/Styleguide").then((m) => ({ default: m.Styleguide })))
  : null;

function App() {
  const route = useRoute(import.meta.env.DEV);
  return (
    <ThemeProvider key={route.name === "projector" ? "projector" : "app"} storageKey={route.name === "projector" ? PROJECTOR_THEME_KEY : THEME_KEY}>
      <ToastProvider>
        <Screen route={route} />
      </ToastProvider>
    </ThemeProvider>
  );
}

function Screen({ route }: { route: ReturnType<typeof useRoute> }) {
  const missing = configError();
  if (route.name === "styleguide" && Styleguide) {
    return (
      <Suspense fallback={null}>
        <Styleguide />
      </Suspense>
    );
  }
  if (missing) {
    return (
      <main className="center">
        <h1>Not configured</h1>
        <p>{missing}</p>
      </main>
    );
  }
  switch (route.name) {
    case "home":
      return <Home />;
    case "join":
      return <Audience key={route.code} code={route.code} />;
    case "present":
      return <Presenter />;
    case "projector":
      return <Projector />;
    case "styleguide":
    case "notFound":
      return (
        <main className="center">
          <h1>Page not found</h1>
          <button onClick={() => navigate("/")}>Back home</button>
        </main>
      );
  }
}

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App />
  </StrictMode>
);
