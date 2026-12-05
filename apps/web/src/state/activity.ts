/**
 * Animation hints from the difference between two question lists: which
 * questions just appeared (slide in) and whose count just changed (pop).
 *
 * Pure and computed from server data only. The first list a screen sees has
 * no "before", so nothing in it counts as fresh: a late joiner shouldn't see
 * every existing question slide in at once.
 */

export interface QuestionLike {
  questionId: string;
  upvotes: number;
}

export interface Activity {
  fresh: string[];
  bumped: string[];
}

export const NO_ACTIVITY: Activity = { fresh: [], bumped: [] };

export function diffQuestions(prev: readonly QuestionLike[] | undefined, next: readonly QuestionLike[]): Activity {
  if (!prev) return NO_ACTIVITY;
  const before = new Map(prev.map((q) => [q.questionId, q.upvotes]));
  const fresh: string[] = [];
  const bumped: string[] = [];
  for (const q of next) {
    const old = before.get(q.questionId);
    if (old === undefined) fresh.push(q.questionId);
    else if (old !== q.upvotes) bumped.push(q.questionId);
  }
  return fresh.length || bumped.length ? { fresh, bumped } : NO_ACTIVITY;
}

/** How long a hint lasts: long enough for its animation, then it's dropped. */
export const ACTIVITY_MS = 700;
