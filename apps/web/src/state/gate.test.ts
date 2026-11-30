import { checkSession, type Lookup } from "./gate";

const lookup = (result: Awaited<ReturnType<Lookup>> | Error) => {
  const calls: string[] = [];
  const fn: Lookup = async (code) => {
    calls.push(code);
    if (result instanceof Error) throw result;
    return result;
  };
  return { fn, calls };
};

describe("checkSession (direct /join/<code> links)", () => {
  test("an existing, running session may connect, with its assistant flag", async () => {
    const l = lookup({ state: "active", assistant: true });
    expect(await checkSession("K7MXQP", l.fn)).toEqual({ kind: "open", assistant: true });
    expect((await checkSession("K7MXQP", lookup({ state: "lobby" }).fn))).toEqual({ kind: "open", assistant: false });
  });

  test("a 404 is 'missing', so no socket is opened", async () => {
    expect(await checkSession("K7MXQP", lookup(undefined).fn)).toEqual({ kind: "missing" });
  });

  test("a closed session is 'ended'", async () => {
    expect(await checkSession("K7MXQP", lookup({ state: "closed" }).fn)).toEqual({ kind: "ended" });
  });

  test("a malformed code is 'missing' without a request", async () => {
    for (const bad of ["abc", "K7MXQ", "K7MXQPP", "BBBBBB", ""]) {
      const l = lookup({ state: "active" });
      expect(await checkSession(bad, l.fn)).toEqual({ kind: "missing" });
      expect(l.calls).toEqual([]);
    }
  });

  test("the code is normalized before the lookup", async () => {
    const l = lookup({ state: "active" });
    await checkSession(" k7mxqp ", l.fn);
    expect(l.calls).toEqual(["K7MXQP"]);
  });

  test("a failed lookup still lets the socket try; the server has the final say", async () => {
    expect(await checkSession("K7MXQP", lookup(new TypeError("Failed to fetch")).fn)).toEqual({
      kind: "open",
      assistant: false,
    });
  });
});
