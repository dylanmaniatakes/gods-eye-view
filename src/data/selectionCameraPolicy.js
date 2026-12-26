const KEY = 'gev-selection-camera-v1';

/** Ordinary selection preserves the overview unless the user opts into focus. */
export function selectionMovesCamera() {
  try {
    const storage = globalThis.localStorage;
    // A context with no browser storage keeps the classic fly-to selection.
    if (!storage) return true;
    return storage.getItem(KEY) === 'focus';
  } catch {
    return true;
  }
}

/** Persist the ordinary-click camera preference. Explicit Focus stays independent. */
export function setSelectionMovesCamera(enabled) {
  const storage = globalThis.localStorage;
  if (!storage) throw new Error('Browser storage is unavailable');
  storage.setItem(KEY, enabled ? 'focus' : 'inspect');
  return Boolean(enabled);
}
