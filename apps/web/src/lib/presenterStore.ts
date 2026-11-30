/**
 * Presenter secrets: the creator key, the course token and the presenter token.
 *
 * Kept in sessionStorage only: they survive a reload of this tab (so the
 * presenter can rejoin) but not closing it, are never shared with other tabs,
 * and never appear in a URL, so they can't leak through history, referrers or
 * a copied link. Nothing here is sent anywhere except the Backrow API.
 */
export interface PresenterSecrets {
  creatorKey?: string;
  course?: { courseId: string; courseToken: string; name?: string };
  session?: { sessionCode: string; presenterToken: string; withCourse: boolean };
}

const KEY = "backrow.presenter";

export function loadSecrets(storage: Pick<Storage, "getItem"> = sessionStorage): PresenterSecrets {
  try {
    return JSON.parse(storage.getItem(KEY) ?? "{}") as PresenterSecrets;
  } catch {
    return {};
  }
}

export function saveSecrets(
  next: PresenterSecrets,
  storage: Pick<Storage, "setItem" | "removeItem"> = sessionStorage
): void {
  try {
    if (Object.keys(next).length === 0) storage.removeItem(KEY);
    else storage.setItem(KEY, JSON.stringify(next));
  } catch {
    // Storage blocked (private mode): the console still works, it just won't
    // survive a reload.
  }
}
