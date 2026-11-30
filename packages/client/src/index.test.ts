/**
 * Client tests with a fake socket and fake timers.
 *
 * The case that matters most is resync. A reconnect that doesn't replay the
 * join leaves a socket that looks connected in the UI but receives nothing,
 * because the server has no membership edge for it — the worst kind of bug,
 * since nothing errors. Several tests below exist purely to pin that down.
 */
import { BackrowClient, createSession, lookupSession, type WebSocketLike } from "./index";
import type { ServerMessage } from "@backrow/shared";

class FakeSocket implements WebSocketLike {
  static instances: FakeSocket[] = [];
  sent: string[] = [];
  closed = false;

  onopen: ((ev?: unknown) => void) | null = null;
  onclose: ((ev?: unknown) => void) | null = null;
  onerror: ((ev?: unknown) => void) | null = null;
  onmessage: ((ev: { data: unknown }) => void) | null = null;

  constructor(public url: string) {
    FakeSocket.instances.push(this);
  }

  send(data: string): void {
    this.sent.push(data);
  }

  close(): void {
    this.closed = true;
    this.onclose?.();
  }

  /** Simulate the handshake completing. */
  open(): void {
    this.onopen?.();
  }

  /** Simulate an unexpected drop (network blip, idle timeout). */
  drop(): void {
    this.onclose?.();
  }

  deliver(message: ServerMessage): void {
    this.onmessage?.({ data: JSON.stringify(message) });
  }

  parsedSent(): unknown[] {
    return this.sent.map((s) => JSON.parse(s));
  }

  static latest(): FakeSocket {
    return FakeSocket.instances[FakeSocket.instances.length - 1];
  }

  static reset(): void {
    FakeSocket.instances = [];
  }
}

function makeClient(overrides: Partial<{ now: () => number }> = {}) {
  return new BackrowClient({
    url: "wss://example/dev",
    heartbeatMs: 1000,
    rotateAfterMs: 60_000,
    reconnectBaseMs: 100,
    reconnectMaxMs: 1000,
    socketFactory: (url) => new FakeSocket(url),
    now: overrides.now,
  });
}

beforeEach(() => {
  jest.useFakeTimers();
  FakeSocket.reset();
  // Remove jitter so backoff timings are exact in tests.
  jest.spyOn(Math, "random").mockReturnValue(0.5);
});

afterEach(() => {
  jest.useRealTimers();
  jest.restoreAllMocks();
});

describe("connection lifecycle", () => {
  test("reports connecting then open", () => {
    const client = makeClient();
    const states: string[] = [];
    client.on("state", (s) => states.push(s));

    client.connect();
    expect(states).toEqual(["connecting"]);

    FakeSocket.latest().open();
    expect(states).toEqual(["connecting", "open"]);
    expect(client.getState()).toBe("open");
  });

  test("connect() is idempotent while already open", () => {
    const client = makeClient();
    client.connect();
    FakeSocket.latest().open();
    client.connect();
    expect(FakeSocket.instances).toHaveLength(1);
  });

  test("close() prevents any reconnect", () => {
    const client = makeClient();
    client.connect();
    FakeSocket.latest().open();

    client.close();
    expect(client.getState()).toBe("closed");

    jest.advanceTimersByTime(10_000);
    expect(FakeSocket.instances).toHaveLength(1);
  });
});

describe("heartbeat", () => {
  test("pings immediately on open, so the clock calibrates at once", () => {
    const client = makeClient();
    client.connect();
    const sock = FakeSocket.latest();
    sock.open();

    // Without this, the first delivery timestamp is uninterpretable until a
    // full heartbeat period (minutes) has elapsed.
    expect(sock.parsedSent().filter((m) => (m as { type: string }).type === "ping"))
      .toHaveLength(1);
  });

  test("sends a ping once per interval while open", () => {
    const client = makeClient();
    client.connect();
    const sock = FakeSocket.latest();
    sock.open();

    jest.advanceTimersByTime(3000);

    // One on open, plus one per interval.
    const pings = sock.parsedSent().filter((m) => (m as { type: string }).type === "ping");
    expect(pings).toHaveLength(4);
  });

  test("stops pinging once the socket closes", () => {
    const client = makeClient();
    client.connect();
    const sock = FakeSocket.latest();
    sock.open();
    jest.advanceTimersByTime(1000);
    const before = sock.sent.length;

    sock.drop();
    jest.advanceTimersByTime(5000);

    expect(sock.sent.length).toBe(before);
  });

  test("a pong yields a latency sample", () => {
    let t = 1000;
    const client = makeClient({ now: () => t });
    const samples: number[] = [];
    client.on("latency", (ms) => samples.push(ms));

    client.connect();
    const sock = FakeSocket.latest();
    sock.open();

    jest.advanceTimersByTime(1000);
    const ping = sock.parsedSent().at(-1) as { requestId: string };

    t = 1042;
    sock.deliver({ type: "pong", serverTime: 0, requestId: ping.requestId });

    expect(samples).toEqual([42]);
  });

  test("estimates clock offset from the pong, and corrects delivery timing", () => {
    // Client clock reads 10_000; server clock is 1400ms BEHIND (a laptop whose
    // clock drifted forward — exactly the case that made a ~40ms delivery
    // display as 1408ms).
    let t = 10_000;
    const SKEW = -1400;
    const client = makeClient({ now: () => t });
    client.connect();
    const sock = FakeSocket.latest();
    sock.open();

    expect(client.getClockOffsetMs()).toBeUndefined();
    // No calibration yet means no number at all, rather than a wrong one.
    expect(client.deliveryLatencyMs(0)).toBeUndefined();

    // The heartbeat fires and stamps sentAt with the clock as it reads now.
    jest.advanceTimersByTime(1000);
    const sentAt = t; // 10_000
    const ping = sock.parsedSent().at(-1) as { requestId: string };

    // 60ms round trip; the server stamped its clock at the midpoint.
    t = sentAt + 60;
    sock.deliver({
      type: "pong",
      serverTime: sentAt + 30 + SKEW,
      requestId: ping.requestId,
    });

    expect(client.getClockOffsetMs()).toBe(SKEW);

    // A message the server stamped 40ms ago, in server time.
    const serverSentAt = t + SKEW - 40;
    expect(client.deliveryLatencyMs(serverSentAt)).toBe(40);

    // The naive subtraction is exactly what produced the bogus 1408ms reading.
    expect(t - serverSentAt).toBe(1440);
  });

  test("clock offset uses the median, so one jittery sample can't skew it", () => {
    let t = 0;
    const client = makeClient({ now: () => t });
    client.connect();
    const sock = FakeSocket.latest();
    sock.open();

    // Three pongs. Two imply zero offset; the middle one arrives on a badly
    // asymmetric path and implies +300ms, which is a lie about the clock.
    for (const [rtt, serverDelta] of [
      [20, 10], // offset = 10 - 10 = 0
      [800, 700], // offset = 700 - 400 = +300  <- outlier
      [20, 10], // offset = 0
    ] as const) {
      t += 1000;
      jest.advanceTimersByTime(1000);
      const id = (sock.parsedSent().at(-1) as { requestId: string }).requestId;
      const sentAt = t;
      t = sentAt + rtt;
      sock.deliver({
        type: "pong",
        serverTime: sentAt + serverDelta,
        requestId: id,
      });
    }

    // Median rejects it. A mean would have been dragged to +100ms.
    expect(client.getClockOffsetMs()).toBe(0);
  });

  test("an unmatched pong does not emit a bogus sample", () => {
    const client = makeClient();
    const samples: number[] = [];
    client.on("latency", (ms) => samples.push(ms));

    client.connect();
    FakeSocket.latest().open();
    FakeSocket.latest().deliver({
      type: "pong",
      serverTime: 0,
      requestId: "never-sent",
    });

    expect(samples).toEqual([]);
  });
});

describe("reconnect and resync", () => {
  test("reconnects after an unexpected drop", () => {
    const client = makeClient();
    client.connect();
    FakeSocket.latest().open();

    FakeSocket.latest().drop();
    expect(client.getState()).toBe("reconnecting");

    jest.advanceTimersByTime(200);
    expect(FakeSocket.instances).toHaveLength(2);
  });

  test("replays the audience join on reconnect", () => {
    const client = makeClient();
    client.connect();
    FakeSocket.latest().open();
    client.join("ACDEFG", "Rohan");

    FakeSocket.latest().drop();
    jest.advanceTimersByTime(200);

    const revived = FakeSocket.latest();
    revived.open();

    // Without this the socket looks connected but receives nothing, because the
    // server has no membership edge for the new connectionId.
    expect(revived.parsedSent()).toContainEqual({
      type: "join",
      sessionCode: "ACDEFG",
      displayName: "Rohan",
    });
  });

  test("replays the presenter join, token included", () => {
    const client = makeClient();
    client.connect();
    FakeSocket.latest().open();
    client.joinAsPresenter("ACDEFG", "secret-token");

    FakeSocket.latest().drop();
    jest.advanceTimersByTime(200);
    const revived = FakeSocket.latest();
    revived.open();

    expect(revived.parsedSent()).toContainEqual({
      type: "presenterJoin",
      sessionCode: "ACDEFG",
      presenterToken: "secret-token",
    });
  });

  test("does not replay a join after an explicit close", () => {
    const client = makeClient();
    client.connect();
    FakeSocket.latest().open();
    client.join("ACDEFG");
    client.close();

    client.connect();
    FakeSocket.latest().open();

    expect(
      FakeSocket.latest()
        .parsedSent()
        .filter((m) => (m as { type: string }).type === "join")
    ).toHaveLength(0);
  });

  test("backoff grows exponentially and is capped", () => {
    const client = makeClient();
    // Jitter is pinned to zero by the Math.random mock (0.5 -> no offset).
    expect(client.backoffDelay(0)).toBe(100);
    expect(client.backoffDelay(1)).toBe(200);
    expect(client.backoffDelay(2)).toBe(400);
    expect(client.backoffDelay(10)).toBe(1000); // capped at reconnectMaxMs
  });

  test("backoff is jittered so a room doesn't retry in lockstep", () => {
    jest.spyOn(Math, "random").mockReturnValue(0);
    const client = makeClient();
    const low = client.backoffDelay(3);

    jest.spyOn(Math, "random").mockReturnValue(1);
    const high = client.backoffDelay(3);

    // Jitter must actually spread the retries; identical values would mean a
    // synchronized storm against the 500-connections/sec account quota.
    expect(low).toBeLessThan(high);
  });

  test("resets the backoff after a successful reconnect", () => {
    const client = makeClient();
    client.connect();
    FakeSocket.latest().open();

    FakeSocket.latest().drop();
    jest.advanceTimersByTime(200);
    FakeSocket.latest().open(); // success resets attempt

    FakeSocket.latest().drop();
    // Back to the base delay rather than continuing to grow.
    jest.advanceTimersByTime(100);
    expect(FakeSocket.instances).toHaveLength(3);
  });
});

describe("socket rotation", () => {
  test("rotates before API Gateway's hard connection cap", () => {
    const client = makeClient();
    client.connect();
    const first = FakeSocket.latest();
    first.open();
    client.join("ACDEFG");

    jest.advanceTimersByTime(60_000); // rotateAfterMs
    expect(first.closed).toBe(true);

    jest.advanceTimersByTime(200);
    const second = FakeSocket.latest();
    second.open();

    // Rotation must resync too, or the rotated socket is silently orphaned.
    expect(second.parsedSent()).toContainEqual({
      type: "join",
      sessionCode: "ACDEFG",
      displayName: undefined,
    });
  });
});

describe("sending", () => {
  test("broadcast fails cleanly when not open", () => {
    const client = makeClient();
    expect(client.broadcast("hi")).toBe(false);
  });

  test("broadcast succeeds when open", () => {
    const client = makeClient();
    client.connect();
    FakeSocket.latest().open();
    expect(client.broadcast("hi")).toBe(true);
    expect(FakeSocket.latest().parsedSent()).toContainEqual({
      type: "broadcast",
      text: "hi",
    });
  });
});

describe("course assistant", () => {
  test("askAssistant sends the question with its request id", () => {
    const client = makeClient();
    client.connect();
    FakeSocket.latest().open();
    expect(client.askAssistant("What is DP?", "r1")).toBe(true);
    expect(FakeSocket.latest().parsedSent()).toContainEqual({
      type: "askAssistant",
      text: "What is DP?",
      requestId: "r1",
    });
  });

  test("getAssistantInsights sends the presenter request", () => {
    const client = makeClient();
    client.connect();
    FakeSocket.latest().open();
    expect(client.getAssistantInsights("r2")).toBe(true);
    expect(FakeSocket.latest().parsedSent()).toContainEqual({
      type: "getAssistantInsights",
      requestId: "r2",
    });
  });

  test("both fail cleanly when the socket isn't open", () => {
    const client = makeClient();
    expect(client.askAssistant("x")).toBe(false);
    expect(client.getAssistantInsights()).toBe(false);
  });
});

describe("HTTP helpers", () => {
  const realFetch = global.fetch;
  afterEach(() => {
    global.fetch = realFetch;
  });

  function mockFetch(status: number, body: unknown) {
    const calls: { url: string; init?: RequestInit }[] = [];
    global.fetch = (async (url: string, init?: RequestInit) => {
      calls.push({ url, init });
      return {
        ok: status >= 200 && status < 300,
        status,
        json: async () => body,
      };
    }) as unknown as typeof fetch;
    return calls;
  }

  test("createSession attaches a course when given one", async () => {
    const calls = mockFetch(201, { sessionCode: "ACDEFG", state: "lobby", presenterToken: "t", courseId: "c1" });
    const res = await createSession("https://api", { courseId: "c1", courseToken: "tok" });
    expect(res.courseId).toBe("c1");
    expect(calls[0].url).toBe("https://api/sessions");
    expect(JSON.parse(String(calls[0].init?.body))).toEqual({ courseId: "c1", courseToken: "tok" });
  });

  test("createSession without a course sends an empty body", async () => {
    const calls = mockFetch(201, { sessionCode: "ACDEFG", state: "lobby", presenterToken: "t" });
    await createSession("https://api");
    expect(JSON.parse(String(calls[0].init?.body))).toEqual({});
  });

  test("createSession surfaces the server's error code", async () => {
    mockFetch(403, { error: "unknown course or invalid course token", code: "INVALID_COURSE_TOKEN" });
    await expect(createSession("https://api", { courseId: "c1", courseToken: "bad" })).rejects.toMatchObject({
      name: "HttpError",
      status: 403,
      code: "INVALID_COURSE_TOKEN",
    });
  });

  test("lookupSession returns undefined for an unknown code", async () => {
    mockFetch(404, { error: "session not found" });
    expect(await lookupSession("https://api", "ACDEFG")).toBeUndefined();
  });
});

describe("receiving", () => {
  test("forwards parsed server messages", () => {
    const client = makeClient();
    const got: ServerMessage[] = [];
    client.on("message", (m) => got.push(m));

    client.connect();
    FakeSocket.latest().open();
    FakeSocket.latest().deliver({
      type: "presence",
      sessionCode: "ACDEFG",
      memberCount: 3,
    });

    expect(got).toEqual([
      { type: "presence", sessionCode: "ACDEFG", memberCount: 3 },
    ]);
  });

  test("an unparseable frame emits an error instead of throwing", () => {
    const client = makeClient();
    const errors: Error[] = [];
    client.on("error", (e) => errors.push(e));

    client.connect();
    FakeSocket.latest().open();
    FakeSocket.latest().onmessage?.({ data: "<html>gateway error</html>" });

    expect(errors).toHaveLength(1);
    expect(client.getState()).toBe("open"); // survives it
  });

  test("a throwing listener does not break delivery to others", () => {
    const client = makeClient();
    const seen: string[] = [];
    client.on("message", () => {
      throw new Error("bad listener");
    });
    client.on("message", (m) => seen.push(m.type));

    client.connect();
    FakeSocket.latest().open();
    FakeSocket.latest().deliver({
      type: "presence",
      sessionCode: "A",
      memberCount: 1,
    });

    expect(seen).toEqual(["presence"]);
  });
});

describe("reactions", () => {
  /** A client whose clock we drive, so the local throttle is testable. */
  function reactive() {
    let clock = 10_000;
    const client = makeClient({ now: () => clock });
    client.connect();
    FakeSocket.latest().open();
    return { client, advance: (ms: number) => { clock += ms; } };
  }

  const totals = (m: number[]) => ({
    type: "reactions" as const,
    sessionCode: "ACDEFG",
    totals: m,
    sentAt: 1,
  });

  test("the first frame is a baseline, not an event", () => {
    // Someone joining an hour into a lecture must not be met by a screenful of
    // floating hearts for reactions that happened before they arrived.
    const { client } = reactive();
    const seen: Array<{ totals: number[]; deltas: number[] }> = [];
    client.on("reactions", (t, d) => seen.push({ totals: t, deltas: d }));

    FakeSocket.latest().deliver(totals([40, 12, 0, 0, 0, 0]));

    expect(seen[0].totals).toEqual([40, 12, 0, 0, 0, 0]);
    expect(seen[0].deltas.every((n) => n === 0)).toBe(true);
  });

  test("later frames animate only the difference", () => {
    const { client } = reactive();
    const deltas: number[][] = [];
    client.on("reactions", (_t, d) => deltas.push(d));

    FakeSocket.latest().deliver(totals([5, 0, 0, 0, 0, 0]));
    FakeSocket.latest().deliver(totals([8, 2, 0, 0, 0, 0]));

    expect(deltas[1]).toEqual([3, 2, 0, 0, 0, 0]);
  });

  test("a stale frame can't make the totals go backwards", () => {
    // Totals are monotonic by construction, so a lower value is an out-of-order
    // frame. Accepting it would tick the counter down and then manufacture a
    // phantom delta on the next frame.
    const { client } = reactive();
    FakeSocket.latest().deliver(totals([9, 0, 0, 0, 0, 0]));
    FakeSocket.latest().deliver(totals([4, 0, 0, 0, 0, 0]));

    expect(client.getReactionTotals()?.[0]).toBe(9);

    const deltas: number[][] = [];
    client.on("reactions", (_t, d) => deltas.push(d));
    FakeSocket.latest().deliver(totals([10, 0, 0, 0, 0, 0]));
    expect(deltas[0][0]).toBe(1);
  });

  test("totals are copied out, so a caller can't mutate client state", () => {
    const { client } = reactive();
    FakeSocket.latest().deliver(totals([3, 0, 0, 0, 0, 0]));

    const snapshot = client.getReactionTotals()!;
    snapshot[0] = 999;
    expect(client.getReactionTotals()?.[0]).toBe(3);
  });

  test("sends a reaction as an index, never an emoji", () => {
    const { client } = reactive();
    expect(client.react(2)).toBe(true);
    expect(FakeSocket.latest().parsedSent()).toContainEqual({
      type: "react",
      reaction: 2,
    });
  });

  test("throttles locally to the server's cooldown", () => {
    // Not a substitute for the server limit — a client can always be modified.
    // It just stops a held-down button generating frames faster than the network
    // can clear them, all of which the server would discard anyway.
    const { client, advance } = reactive();
    expect(client.react(0)).toBe(true);
    expect(client.react(0)).toBe(false);

    advance(499);
    expect(client.react(0)).toBe(false);

    advance(1);
    expect(client.react(0)).toBe(true);

    const sent = FakeSocket.latest().parsedSent().filter(
      (m) => (m as { type: string }).type === "react"
    );
    expect(sent).toHaveLength(2);
  });

  test("reacting while disconnected fails cleanly", () => {
    const client = makeClient();
    expect(client.react(0)).toBe(false);
  });

  test("the baseline survives a reconnect", () => {
    // The server resends totals on rejoin. Discarding the baseline would make
    // that snapshot look like a fresh burst of activity.
    const { client } = reactive();
    client.join("ACDEFG");
    FakeSocket.latest().deliver(totals([7, 0, 0, 0, 0, 0]));

    FakeSocket.latest().drop();
    jest.advanceTimersByTime(1000);
    FakeSocket.latest().open();

    const deltas: number[][] = [];
    client.on("reactions", (_t, d) => deltas.push(d));
    FakeSocket.latest().deliver(totals([7, 0, 0, 0, 0, 0]));

    expect(deltas[0].every((n) => n === 0)).toBe(true);
    expect(client.getReactionTotals()?.[0]).toBe(7);
  });
});

describe("recovering from lost membership", () => {
  const notJoined = () => ({
    type: "error" as const,
    code: "NOT_JOINED" as const,
    message: "join a session first",
  });

  test("NOT_JOINED triggers a rejoin, because the socket never dropped", () => {
    // Every fan-out prunes connections that return 410 Gone. A wrong or stale
    // 410 deletes a live client's membership while its socket stays open — one
    // client in a 200-client load test — and nothing else would ever resync it.
    const client = makeClient();
    client.connect();
    FakeSocket.latest().open();
    client.join("ACDEFG", "Rohan");

    const before = FakeSocket.latest().parsedSent().length;
    FakeSocket.latest().deliver(notJoined());

    const sent = FakeSocket.latest().parsedSent();
    expect(sent.length).toBe(before + 1);
    expect(sent[sent.length - 1]).toMatchObject({
      type: "join",
      sessionCode: "ACDEFG",
      displayName: "Rohan",
    });
  });

  test("a presenter rejoins with its token, not as audience", () => {
    const client = makeClient();
    client.connect();
    FakeSocket.latest().open();
    client.joinAsPresenter("ACDEFG", "tok");

    FakeSocket.latest().deliver(notJoined());

    const sent = FakeSocket.latest().parsedSent();
    expect(sent[sent.length - 1]).toMatchObject({
      type: "presenterJoin",
      presenterToken: "tok",
    });
  });

  test("rejoins are throttled, so a refusing server can't become a hot loop", () => {
    let clock = 10_000;
    const client = makeClient({ now: () => clock });
    client.connect();
    FakeSocket.latest().open();
    client.join("ACDEFG");

    const before = FakeSocket.latest().parsedSent().length;
    FakeSocket.latest().deliver(notJoined());
    FakeSocket.latest().deliver(notJoined());
    FakeSocket.latest().deliver(notJoined());
    expect(FakeSocket.latest().parsedSent().length).toBe(before + 1);

    clock += 2000;
    FakeSocket.latest().deliver(notJoined());
    expect(FakeSocket.latest().parsedSent().length).toBe(before + 2);
  });

  test("NOT_JOINED before any join attempt does nothing", () => {
    const client = makeClient();
    client.connect();
    FakeSocket.latest().open();

    const before = FakeSocket.latest().parsedSent().length;
    FakeSocket.latest().deliver(notJoined());
    expect(FakeSocket.latest().parsedSent().length).toBe(before);
  });

  test("other error codes do not trigger a rejoin", () => {
    const client = makeClient();
    client.connect();
    FakeSocket.latest().open();
    client.join("ACDEFG");

    const before = FakeSocket.latest().parsedSent().length;
    FakeSocket.latest().deliver({
      type: "error",
      code: "ALREADY_VOTED",
      message: "no",
    });
    expect(FakeSocket.latest().parsedSent().length).toBe(before);
  });
});
