const EVENT = 'diary:changed';

export function notifyDiaryChanged(): void {
  window.dispatchEvent(new Event(EVENT));
}

export function onDiaryChanged(callback: () => void): () => void {
  window.addEventListener(EVENT, callback);
  return () => window.removeEventListener(EVENT, callback);
}