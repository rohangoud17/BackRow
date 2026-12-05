import { navigate } from "../lib/router";
import { Button } from "../components/ui";

/** Placeholder until the projector view is built (redesign session 8). */
export function Projector() {
  return (
    <main className="center">
      <h1>Projector view</h1>
      <p>The projector view isn't available yet.</p>
      <Button variant="outline" onClick={() => navigate("/present")}>
        Back to the console
      </Button>
    </main>
  );
}
