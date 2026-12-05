import { parseRoute } from "./router";

describe("parseRoute", () => {
  test("the public routes", () => {
    expect(parseRoute("/")).toEqual({ name: "home" });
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
  });
});
