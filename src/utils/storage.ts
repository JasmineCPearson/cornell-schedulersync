import type { PlannerWorkspaceState } from '../types';

export const STORAGE_KEY = 'schedulersync/workspace/v15';

export function loadWorkspaceState(): PlannerWorkspaceState | null {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      return null;
    }

    return JSON.parse(raw) as PlannerWorkspaceState;
  } catch {
    return null;
  }
}

export function saveWorkspaceState(state: PlannerWorkspaceState): void {
  window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
}

export function clearWorkspaceState(): void {
  window.localStorage.removeItem(STORAGE_KEY);
}
