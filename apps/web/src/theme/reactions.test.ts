import { REACTION_COUNT, REACTION_EMOJI } from "@backrow/shared";
import { CONFUSED_INDEX, REACTIONS } from "./reactions";
import { ICONS } from "./icons";

describe("reaction looks", () => {
  test("one look per backend reaction, in the backend's order", () => {
    expect(REACTIONS).toHaveLength(REACTION_COUNT);
    expect(REACTIONS.map((r) => r.emoji)).toEqual([...REACTION_EMOJI]);
  });

  test("labels and colors are distinct, and every icon exists", () => {
    expect(new Set(REACTIONS.map((r) => r.label)).size).toBe(REACTIONS.length);
    expect(new Set(REACTIONS.map((r) => r.color)).size).toBe(REACTIONS.length);
    for (const r of REACTIONS) expect(ICONS[r.icon]).toBeTruthy();
  });

  test("Confused is the thinking-face reaction and is amber", () => {
    expect(REACTION_EMOJI[CONFUSED_INDEX]).toBe("🤔");
    expect(REACTIONS[CONFUSED_INDEX].color).toBe("var(--react-confused)");
  });
});
