import { onBeforeUnmount } from 'vue';

/**
 * For inputs that change on every step (typing, +/- buttons) but should only save once the user stops.
 *
 * - `commit` saves now and cancels anything waiting
 * - `commitLater` saves once nothing else has changed for `wait` ms
 * - `flush` saves now only if something is waiting, e.g. on blur
 *
 * Anything still waiting is saved when the component unmounts so the change isn't lost.
 */
export function useDebouncedCommit(onCommit: () => void, wait = 500) {
  let pending: ReturnType<typeof setTimeout> | undefined;

  function commit() {
    clearTimeout(pending);
    pending = undefined;
    onCommit();
  }

  function commitLater() {
    clearTimeout(pending);
    pending = setTimeout(commit, wait);
  }

  function flush() {
    if (pending) {
      commit();
    }
  }

  onBeforeUnmount(flush);

  return { commit, commitLater, flush };
}
