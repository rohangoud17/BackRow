import { useEffect, useRef, useState } from "react";
import { ACTIVITY_MS, diffQuestions, NO_ACTIVITY, type Activity, type QuestionLike } from "../state/activity";

/**
 * Which questions just appeared or changed count, for one animation's
 * length. Pass undefined until the list is known. A new `epoch` (a full
 * snapshot from the server) is a fresh baseline, so a snapshot never animates.
 * Under reduced motion there are never hints.
 */
export function useActivity(questions: readonly QuestionLike[] | undefined, epoch: number, reduced: boolean): Activity {
  const prev = useRef<readonly QuestionLike[] | undefined>(undefined);
  const prevEpoch = useRef(epoch);
  const [hints, setHints] = useState<Activity>(NO_ACTIVITY);
  useEffect(() => {
    if (!questions) return;
    if (prevEpoch.current !== epoch) {
      prevEpoch.current = epoch;
      prev.current = undefined;
    }
    const d = diffQuestions(prev.current, questions);
    prev.current = questions;
    if (d === NO_ACTIVITY || reduced) return;
    setHints(d);
    const t = setTimeout(() => setHints(NO_ACTIVITY), ACTIVITY_MS);
    return () => clearTimeout(t);
  }, [questions, epoch, reduced]);
  return hints;
}
