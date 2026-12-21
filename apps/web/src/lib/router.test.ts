import { isPlainClick, parseRoute } from "./router";

describe("parseRoute", () => {
  test("the public routes", () => {
    expect(parseRoute("/")).toEqual({ name: "home" });
    expect(parseRoute("/about")).toEqual({ name: "about" });
    expect(parseRoute("/about/")).toEqual({ name: "about" });
    expect(parseRoute("/present")).toEqual({ name: "present" });
    expect(parseRoute("/present/")).toEqual({ name: "present" });
    expect(parseRoute("/present/screen")).toEqual({ name: "projector" });
    expect(parseRoute("/join/k7mxqp")).toEqual({ name: "join", code: "K7MXQP" });
  });

  test("the style guide exists only in dev builds", () => {
    expect(parseRoute("/dev/styleguide", true)).toEqual({ name: "styleguide" });
    expect(parseRoute("/dev/styleguide", false)).toEqual({ name: "notFound" });
    expect(parseRoute("/dev/styleguide")).toEqual({ name: "notFound" });
  });

  test("anything else is not found", () => {
    expect(parseRoute("/present/screen/extra")).toEqual({ name: "notFound" });
    expect(parseRoute("/join")).toEqual({ name: "notFound" });
    expect(parseRoute("/join/a/b")).toEqual({ name: "notFound" });
    expect(parseRoute("/about/team")).toEqual({ name: "notFound" });
    expect(parseRoute("/About")).toEqual({ name: "notFound" });
  });
});

describe("isPlainClick", () => {
  const click = { button: 0, metaKey: false, ctrlKey: false, shiftKey: false, altKey: false, defaultPrevented: false };
  test("a plain left click is handled in-app", () => {
    expect(isPlainClick(click)).toBe(true);
  });
  test.each(["metaKey", "ctrlKey", "shiftKey", "altKey", "defaultPrevented"] as const)("%s leaves it to the browser", (k) => {
    expect(isPlainClick({ ...click, [k]: true })).toBe(false);
  });
  test("a middle click leaves it to the browser", () => {
    expect(isPlainClick({ ...click, button: 1 })).toBe(false);
  });
});
