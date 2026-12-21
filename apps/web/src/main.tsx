import { StrictMode, Suspense, lazy } from "react";
import { createRoot } from "react-dom/client";
// Global styles first: each screen imports its own stylesheet, and those must
// come after these in the bundle so they win ties with the primitives.
import "./styles/fonts.css";
import "./styles/tokens.css";
import "./styles/base.css";
import "./styles/motion.css";
import "./styles/ui.css";
import { useRoute, navigate } from "./lib/router";
import { configError } from "./lib/config";
import { ThemeProvider } from "./theme/ThemeProvider";
import { PROJECTOR_THEME_KEY, THEME_KEY } from "./theme/theme";
import { Button, Dots, ErrorBoundary, ToastProvider } from "./components/ui";

// Each screen is its own chunk, so a phone joining a session doesn't download
// the presenter console, and the projector (one machine per room) stays out
// of everyone else's bundle.
const Home = lazy(() => import("./screens/Home").then((m) => ({ default: m.Home })));
const About = lazy(() => import("./screens/About").then((m) => ({ default: m.About })));
const Audience = lazy(() => import("./screens/Audience").then((m) => ({ default: m.Audience })));
const Presenter = lazy(() => import("./screens/Presenter").then((m) => ({ default: m.Presenter })));
const Projector = lazy(() => import("./screens/Projector").then((m) => ({ default: m.Projector })));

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
        {/* One boundary per screen: keyed by route, so leaving a crashed screen starts clean. */}
        <ErrorBoundary key={route.name === "join" ? `join:${route.code}` : route.name} screen={route.name}>
          <Suspense fallback={<Loading />}>
            <Screen route={route} />
          </Suspense>
        </ErrorBoundary>
      </ToastProvider>
    </ThemeProvider>
  );
}

/** Shown while a screen's chunk loads: usually too briefly to notice. */
function Loading() {
  return (
    <main className="center">
      <p role="status">
        Loading <Dots />
      </p>
    </main>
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
  // The about page is static: it talks to no backend, so it works even where
  // the stack outputs aren't configured.
  if (route.name === "about") return <About />;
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
          <Button variant="outline" onClick={() => navigate("/")}>
            Back home
          </Button>
        </main>
      );
  }
}

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App />
  </StrictMode>
);
