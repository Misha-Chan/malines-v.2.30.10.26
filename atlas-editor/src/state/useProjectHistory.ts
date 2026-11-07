import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { AtlasProject } from '../model/types';

interface HistoryState {
  past: AtlasProject[];
  present: AtlasProject;
  future: AtlasProject[];
}

type ProjectUpdater = AtlasProject | ((project: AtlasProject) => AtlasProject);

const HISTORY_LIMIT = 50;

export function useProjectHistory(initial: AtlasProject) {
  const [state, setState] = useState<HistoryState>({
    past: [],
    present: initial,
    future: [],
  });
  const [revision, setRevision] = useState(0);
  const [savedRevision, setSavedRevision] = useState(0);
  const stateRef = useRef(state);
  const transactionRef = useRef<AtlasProject | null>(null);

  useEffect(() => {
    stateRef.current = state;
  }, [state]);

  const commit = useCallback((updater: ProjectUpdater) => {
    setState((previous) => {
      const next = typeof updater === 'function' ? updater(previous.present) : updater;
      if (next === previous.present) return previous;
      return {
        past: [...previous.past.slice(-(HISTORY_LIMIT - 1)), previous.present],
        present: next,
        future: [],
      };
    });
    setRevision((value) => value + 1);
  }, []);

  const update = useCallback((updater: ProjectUpdater) => {
    setState((previous) => {
      const next = typeof updater === 'function' ? updater(previous.present) : updater;
      if (next === previous.present) return previous;
      return { ...previous, present: next, future: [] };
    });
    setRevision((value) => value + 1);
  }, []);

  const beginTransaction = useCallback(() => {
    if (transactionRef.current) return;
    transactionRef.current = stateRef.current.present;
  }, []);

  const endTransaction = useCallback(() => {
    const snapshot = transactionRef.current;
    transactionRef.current = null;
    if (!snapshot) return;
    setState((previous) => {
      if (previous.present === snapshot) return previous;
      return {
        past: [...previous.past.slice(-(HISTORY_LIMIT - 1)), snapshot],
        present: previous.present,
        future: [],
      };
    });
  }, []);

  const undo = useCallback(() => {
    transactionRef.current = null;
    setState((previous) => {
      if (previous.past.length === 0) return previous;
      const previousProject = previous.past[previous.past.length - 1];
      return {
        past: previous.past.slice(0, -1),
        present: previousProject,
        future: [previous.present, ...previous.future],
      };
    });
    setRevision((value) => value + 1);
  }, []);

  const redo = useCallback(() => {
    transactionRef.current = null;
    setState((previous) => {
      if (previous.future.length === 0) return previous;
      const nextProject = previous.future[0];
      return {
        past: [...previous.past.slice(-(HISTORY_LIMIT - 1)), previous.present],
        present: nextProject,
        future: previous.future.slice(1),
      };
    });
    setRevision((value) => value + 1);
  }, []);

  const reset = useCallback((project: AtlasProject) => {
    transactionRef.current = null;
    setState({ past: [], present: project, future: [] });
    setRevision(0);
    setSavedRevision(0);
  }, []);

  const markSaved = useCallback(() => {
    setSavedRevision(revision);
  }, [revision]);

  return useMemo(
    () => ({
      project: state.present,
      commit,
      update,
      beginTransaction,
      endTransaction,
      undo,
      redo,
      reset,
      markSaved,
      canUndo: state.past.length > 0,
      canRedo: state.future.length > 0,
      dirty: revision !== savedRevision,
      revision,
    }),
    [
      state,
      commit,
      update,
      beginTransaction,
      endTransaction,
      undo,
      redo,
      reset,
      markSaved,
      revision,
      savedRevision,
    ],
  );
}

export type ProjectHistory = ReturnType<typeof useProjectHistory>;
