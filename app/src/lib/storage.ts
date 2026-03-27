import type { AppState } from '../types';

const STORAGE_KEY = 'warikan-data';

const INITIAL_STATE: AppState = {
  members: [],
  expenses: [],
};

export function save(state: AppState): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // localStorage full or unavailable — silently fail
  }
}

export function load(): AppState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return INITIAL_STATE;
    const parsed = JSON.parse(raw);
    if (parsed && Array.isArray(parsed.members) && Array.isArray(parsed.expenses)) {
      return parsed as AppState;
    }
    return INITIAL_STATE;
  } catch {
    return INITIAL_STATE;
  }
}

export function clear(): void {
  localStorage.removeItem(STORAGE_KEY);
}
