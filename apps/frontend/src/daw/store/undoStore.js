import { create } from 'zustand';

/**
 * Undo/Redo system using the Command pattern.
 * Each command has { execute, undo, description }.
 * Max 50 history entries.
 */
const MAX_HISTORY = 50;

export const useUndoStore = create((set, get) => ({
  history: [],
  future: [],

  /**
   * Execute a command and push its inverse to history.
   * @param {{ execute: Function, undo: Function, description: string }} command
   */
  execute: (command) => {
    command.execute();
    set((s) => ({
      history: [...s.history.slice(-MAX_HISTORY + 1), command],
      future: [], // clear redo stack on new action
    }));
  },

  undo: () => {
    const { history } = get();
    if (history.length === 0) return;

    const command = history[history.length - 1];
    command.undo();

    set((s) => ({
      history: s.history.slice(0, -1),
      future: [command, ...s.future],
    }));
  },

  redo: () => {
    const { future } = get();
    if (future.length === 0) return;

    const command = future[0];
    command.execute();

    set((s) => ({
      history: [...s.history, command],
      future: s.future.slice(1),
    }));
  },

  canUndo: () => get().history.length > 0,
  canRedo: () => get().future.length > 0,

  clearHistory: () => set({ history: [], future: [] }),
}));

/**
 * Helper to create a command object.
 */
export function createCommand(description, executeFn, undoFn) {
  return { description, execute: executeFn, undo: undoFn };
}

export default useUndoStore;
