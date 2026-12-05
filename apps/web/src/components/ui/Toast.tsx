import { createContext, useCallback, useContext, useEffect, useReducer } from "react";
import { initialToasts, toastReducer, TOAST_MS } from "../../state/toast";

type Push = (text: string) => void;

const ToastContext = createContext<Push>(() => {});

/**
 * One polite live region for the whole app. It stays mounted, so screen
 * readers announce each new message; only its content changes.
 */
export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [state, dispatch] = useReducer(toastReducer, initialToasts);
  const head = state.queue[0];

  useEffect(() => {
    if (!head) return;
    const t = setTimeout(() => dispatch({ type: "dismiss", id: head.id }), TOAST_MS);
    return () => clearTimeout(t);
  }, [head]);

  const push = useCallback<Push>((text) => dispatch({ type: "push", text }), []);

  return (
    <ToastContext.Provider value={push}>
      {children}
      <div className="toast-region" role="status" aria-live="polite">
        {head && (
          <div key={head.id} className="toast">
            <span className="toast-dot" aria-hidden />
            {head.text}
          </div>
        )}
      </div>
    </ToastContext.Provider>
  );
}

export const useToast = (): Push => useContext(ToastContext);
