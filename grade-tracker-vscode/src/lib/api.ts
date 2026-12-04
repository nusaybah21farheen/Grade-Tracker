import type { CalendarEvent, Course, Item, Task } from './grade-calculations';
import type { Appearance } from './appearance';
import type { Store, Term } from './store';

export type SheetState =
  | { kind: 'course'; course?: Course }
  | { kind: 'item'; courseId: string; item?: Item }
  | { kind: 'term'; term?: Term }
  | { kind: 'event'; event?: CalendarEvent; date?: string }
  | { kind: 'task'; task?: Task; courseId?: string }
  | null;

/** What every page gets from the app shell. */
export type Api = {
  store: Store;
  canWrite: boolean;
  commit: (change: (store: Store) => Store, message?: string) => void;
  go: (path: string) => void;
  open: (sheet: SheetState) => void;
  viewTermId: string;
  setViewTermId: (id: string) => void;
  saveStatus: { ok: true; at: number } | { ok: false; error: string } | null;
  storageProtected: boolean | null;
  replaceAll: (store: Store) => void;
  notify: (message: string) => void;
  appearance: Appearance;
  setAppearance: (appearance: Appearance) => void;
};
