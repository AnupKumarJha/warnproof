/**
 * Keeps a person's own alert through a reload. It lives in the storage of this one tab, which the browser empties when
 * the tab is closed, and it is never sent anywhere.
 */
const KEY = 'alert';

export function keep(work: unknown): void {
  try {
    sessionStorage.setItem(KEY, JSON.stringify(work));
  } catch {
    // Private windows and full storage refuse. The alert then lasts until a reload, as it would without this.
  }
}

export function kept<T>(): T | undefined {
  try {
    return (JSON.parse(sessionStorage.getItem(KEY) ?? 'null') as T | null) ?? undefined;
  } catch {
    return undefined;
  }
}

export function forget(): void {
  try {
    sessionStorage.removeItem(KEY);
  } catch {
    // Nothing was kept, so there is nothing to forget.
  }
}
