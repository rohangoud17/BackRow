import { useEffect, useRef, useState } from "react";
import { ACTIVITY_MS, diffQuestions, NO_ACTIVITY, type Activity, type QuestionLike } from "../state/activity";

/**
 * Which questions just appeared or changed count, for one animation's
 * length. Pass undefined until the full list has loaded, so the first list
 * isn't treated as all new. Under reduced motion there are never hints.
 */
export function useActivity(questions: readonly QuestionLike[] | undefined, reduced: boolean): Activity {
  const prev = useRef<readonly QuestionLike[] | undefined>(undefined);
  const [hints, setHints] = useState<Activity>(NO_ACTIVITY);
  useEffect(() => {
    if (!questions) return;
    const d = diffQuestions(prev.current, questions);
    prev.current = questions;
    if (d === NO_ACTIVITY || reduced) return;
    setHints(d);
    const t = setTimeout(() => setHints(NO_ACTIVITY), ACTIVITY_MS);
    return () => clearTimeout(t);
  }, [questions, reduced]);
  return hints;
}
