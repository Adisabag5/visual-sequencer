import { describe, expect, it } from 'vitest';
import { CustomizeStore } from './customize.store';

describe('CustomizeStore', () => {
  it('starts off, toggles, and turns off', () => {
    const store = new CustomizeStore();
    expect(store.on()).toBe(false);

    store.toggle();
    expect(store.on()).toBe(true);

    store.off();
    expect(store.on()).toBe(false);
  });
});
