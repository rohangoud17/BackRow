import { initialToasts, MAX_QUEUED_TOASTS, toastReducer, type ToastState } from "./toast";

const push = (s: ToastState, text: string) => toastReducer(s, { type: "push", text });

describe("toastReducer", () => {
  test("queues in order and dismisses by id", () => {
    let s = push(push(initialToasts, "Upvoted"), "Vote counted");
    expect(s.queue.map((t) => t.text)).toEqual(["Upvoted", "Vote counted"]);
    s = toastReducer(s, { type: "dismiss", id: s.queue[0].id });
    expect(s.queue.map((t) => t.text)).toEqual(["Vote counted"]);
  });

  test("ignores blank text and an immediate repeat", () => {
    let s = push(initialToasts, "  ");
    expect(s.queue).toHaveLength(0);
    s = push(push(s, "Posted"), "Posted");
    expect(s.queue).toHaveLength(1);
  });

  test("keeps the one showing and drops the oldest waiting ones", () => {
    let s = initialToasts;
    for (let i = 0; i < 10; i++) s = push(s, `t${i}`);
    expect(s.queue[0].text).toBe("t0");
    expect(s.queue).toHaveLength(1 + MAX_QUEUED_TOASTS);
    expect(s.queue[s.queue.length - 1].text).toBe("t9");
  });

  test("ids keep increasing after dismissals", () => {
    let s = push(initialToasts, "a");
    s = toastReducer(s, { type: "dismiss", id: 1 });
    s = push(s, "b");
    expect(s.queue[0].id).toBe(2);
  });
});
