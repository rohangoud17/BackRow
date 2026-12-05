/**
 * Toast queue: one message on screen at a time, the rest wait their turn.
 *
 * Pure, so it is tested without React. The provider shows the head of the
 * queue and dismisses it on a timer rather than on animationend, which never
 * fires under prefers-reduced-motion.
 */

export interface Toast {
  id: number;
  text: string;
}

export interface ToastState {
  queue: Toast[];
  seq: number;
}

export type ToastAction = { type: "push"; text: string } | { type: "dismiss"; id: number };

/** Waiting toasts beyond this are dropped: old news by the time they'd show. */
export const MAX_QUEUED_TOASTS = 3;

/** How long a toast stays up. */
export const TOAST_MS = 2600;

export const initialToasts: ToastState = { queue: [], seq: 0 };

export function toastReducer(state: ToastState, action: ToastAction): ToastState {
  switch (action.type) {
    case "push": {
      const text = action.text.trim();
      if (!text) return state;
      const last = state.queue[state.queue.length - 1];
      // The same message twice in a row is one message.
      if (last?.text === text) return state;
      const id = state.seq + 1;
      const [head, ...waiting] = [...state.queue, { id, text }];
      return { seq: id, queue: [head, ...waiting.slice(-MAX_QUEUED_TOASTS)] };
    }
    case "dismiss":
      return { ...state, queue: state.queue.filter((t) => t.id !== action.id) };
  }
}
