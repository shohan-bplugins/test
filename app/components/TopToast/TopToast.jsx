import { useEffect, useRef, useState } from "react";
import { subscribeToasts } from "../../utils/toast";
import { useT } from "../../i18n";
import "./TopToast.css";

const MAX_VISIBLE = 3;
const EXIT_MS = 200;

/**
 * Renders toasts from showToast() at the top-centre of the app. Mounted once
 * in routes/app.jsx. Styled after the Polaris/admin toast (dark pill, red for
 * errors) so it reads as the same thing, only placed on top.
 */
export default function TopToastHost() {
  const tc = useT("common");
  const [toasts, setToasts] = useState([]);
  const timers = useRef(new Map());

  const dismiss = (id) => {
    clearTimeout(timers.current.get(id));
    timers.current.delete(id);
    setToasts((list) =>
      list.map((t) => (t.id === id ? { ...t, leaving: true } : t)),
    );
    setTimeout(
      () => setToasts((list) => list.filter((t) => t.id !== id)),
      EXIT_MS,
    );
  };

  useEffect(() => {
    const unsubscribe = subscribeToasts((toast) => {
      setToasts((list) => {
        // Same message already showing: restart it instead of stacking a copy.
        const rest = list.filter(
          (t) => !(t.message === toast.message && t.isError === toast.isError),
        );
        return [...rest, toast].slice(-MAX_VISIBLE);
      });
      timers.current.set(
        toast.id,
        setTimeout(() => dismiss(toast.id), toast.duration),
      );
    });
    const pending = timers.current;
    return () => {
      unsubscribe();
      pending.forEach(clearTimeout);
      pending.clear();
    };
  }, []);

  return (
    <div className="top-toast-host" aria-live="polite" role="status">
      {toasts.map((toast) => (
        <div
          key={toast.id}
          className={`top-toast${toast.isError ? " top-toast--error" : ""}${
            toast.leaving ? " top-toast--leaving" : ""
          }`}
          role={toast.isError ? "alert" : undefined}
        >
          <span className="top-toast__message">{toast.message}</span>
          <button
            type="button"
            className="top-toast__close"
            aria-label={tc("close")}
            onClick={() => dismiss(toast.id)}
          >
            <svg viewBox="0 0 20 20" width="16" height="16" aria-hidden="true">
              <path
                fill="currentColor"
                d="M12.72 13.78a.75.75 0 1 0 1.06-1.06L11.06 10l2.72-2.72a.75.75 0 0 0-1.06-1.06L10 8.94 7.28 6.22a.75.75 0 0 0-1.06 1.06L8.94 10l-2.72 2.72a.75.75 0 1 0 1.06 1.06L10 11.06l2.72 2.72Z"
              />
            </svg>
          </button>
        </div>
      ))}
    </div>
  );
}
