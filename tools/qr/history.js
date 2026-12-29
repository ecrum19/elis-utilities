// Undo and redo over immutable snapshots.

const MAX_STEPS = 100;

export function createHistory(isEqual) {
  let past = [];
  let present = null;
  let future = [];

  return {
    get canUndo() {
      return past.length > 0;
    },
    get canRedo() {
      return future.length > 0;
    },
    /** Add a step, unless nothing changed since the last one. */
    record(snapshot) {
      if (present && isEqual(present, snapshot)) {
        return;
      }
      if (present) {
        past = [...past, present].slice(-MAX_STEPS);
      }
      present = snapshot;
      future = [];
    },
    undo() {
      future = [present, ...future];
      present = past.at(-1);
      past = past.slice(0, -1);
      return present;
    },
    redo() {
      past = [...past, present];
      [present, ...future] = future;
      return present;
    }
  };
}
