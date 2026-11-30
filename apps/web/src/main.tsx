import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { useRoute, navigate } from "./lib/router";
import { configError } from "./lib/config";
import { Home } from "./screens/Home";
import { Audience } from "./screens/Audience";
import { Presenter } from "./screens/Presenter";
import "./styles.css";

function App() {
  const route = useRoute();
  const missing = configError();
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
