import type { BurrowApi } from './shared/types';
import { mockApi } from './mock';

declare global {
  interface Window {
    burrow?: BurrowApi;
  }
}

/** Real IPC bridge inside Electron; an in-memory mock in a plain browser. */
export const api: BurrowApi = window.burrow ?? mockApi;
export const isMock = !window.burrow;
