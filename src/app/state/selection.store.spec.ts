import { describe, expect, it } from 'vitest';
import { SelectionStore } from './selection.store';

describe('SelectionStore', () => {
  it('starts with nothing selected', () => {
    const store = new SelectionStore();

    expect(store.selected()).toBeNull();
    expect(store.isSelected(0, 0)).toBe(false);
  });

  it('selects one step at a time', () => {
    const store = new SelectionStore();

    store.select(2, 4);
    store.select(3, 7);

    expect(store.selected()).toEqual({ trackIndex: 3, stepIndex: 7 });
    expect(store.isSelected(3, 7)).toBe(true);
    expect(store.isSelected(2, 4)).toBe(false);
  });

  it('clears', () => {
    const store = new SelectionStore();
    store.select(1, 1);

    store.clear();

    expect(store.selected()).toBeNull();
  });
});
