import { describe, expect, it, beforeEach } from 'vitest';
import { TestBed, ComponentFixture } from '@angular/core/testing';
import { BeatRow } from './beat-row';
import { Beat } from '../../../api/api.types';

function beat(overrides: Partial<Beat> = {}): Beat {
  return {
    id: '7',
    userId: '1',
    collectionId: null,
    title: 'Lo-fi',
    data: { version: 2 },
    createdAt: '2026-09-24T10:00:00.000Z',
    updatedAt: '2026-09-24T14:32:00.000Z',
    ...overrides,
  };
}

function setup(active = false) {
  TestBed.resetTestingModule();
  const fixture: ComponentFixture<BeatRow> = TestBed.createComponent(BeatRow);
  fixture.componentRef.setInput('beat', beat());
  fixture.componentRef.setInput('active', active);

  const host = fixture.nativeElement as HTMLElement;

  return {
    fixture,
    host,
    row: fixture.componentInstance,
    loadBtn: () => host.querySelector('.load-btn') as HTMLButtonElement,
    renameBtn: () => host.querySelector('button[aria-label^="Rename"]') as HTMLButtonElement,
    deleteBtn: () => host.querySelector('button[aria-label^="Delete"]') as HTMLButtonElement,
    input: () => host.querySelector('.rename-input') as HTMLInputElement,
  };
}

describe('BeatRow', () => {
  let h: ReturnType<typeof setup>;

  beforeEach(async () => {
    h = setup();
    await h.fixture.whenStable();
  });

  it('shows the title and when it was last updated', () => {
    // DatePipe renders in the machine's timezone, so the expectation is derived
    // the same way rather than hardcoded — otherwise this passes here and fails
    // in CI on a different offset.
    const updated = new Date('2026-09-24T14:32:00.000Z');
    const localTime = `${String(updated.getHours()).padStart(2, '0')}:${String(
      updated.getMinutes(),
    ).padStart(2, '0')}`;

    expect(h.host.textContent).toContain('Lo-fi');
    expect(h.host.textContent).toContain(localTime);
  });

  it('marks the beat that is on the grid', async () => {
    const active = setup(true);
    await active.fixture.whenStable();

    expect(active.host.textContent).toContain('on the grid');
  });

  it('emits load', () => {
    let loaded = 0;
    h.row.loadBeat.subscribe(() => loaded++);

    h.loadBtn().click();

    expect(loaded).toBe(1);
  });

  it('emits remove', () => {
    let removed = 0;
    h.row.remove.subscribe(() => removed++);

    h.deleteBtn().click();

    expect(removed).toBe(1);
  });

  describe('renaming', () => {
    beforeEach(async () => {
      h.renameBtn().click();
      await h.fixture.whenStable();
    });

    it('starts from the existing title, so a small edit is a small edit', () => {
      expect(h.input().value).toBe('Lo-fi');
    });

    it('emits the trimmed title on confirm', async () => {
      const titles: string[] = [];
      h.row.rename.subscribe((title) => titles.push(title));

      h.row.onDraftInput('  Renamed  ');
      await h.fixture.whenStable();
      h.row.confirmRename();

      expect(titles).toEqual(['Renamed']);
    });

    it('will not confirm a blank title', async () => {
      let emitted = 0;
      h.row.rename.subscribe(() => emitted++);

      h.row.onDraftInput('   ');
      await h.fixture.whenStable();
      h.row.confirmRename();

      // the server requires 1-100 characters
      expect(emitted).toBe(0);
    });

    it('emits nothing on cancel', async () => {
      let emitted = 0;
      h.row.rename.subscribe(() => emitted++);

      h.row.onDraftInput('Renamed');
      h.row.cancelRename();
      await h.fixture.whenStable();

      expect(emitted).toBe(0);
      expect(h.input()).toBeNull();
    });
  });

  describe('preview and pattern', () => {
    const summary = {
      bpm: 124,
      kitName: 'Club / Techno',
      stepsOn: 2,
      cells: Array.from({ length: 8 }, (_, r) =>
        Array.from({ length: 16 }, (_, c) => r === 0 && (c === 0 || c === 4)),
      ),
    };

    it('shows BPM, kit and step count, and draws the pattern by track shade', async () => {
      h.fixture.componentRef.setInput('summary', summary);
      await h.fixture.whenStable();

      expect(h.host.textContent).toContain('124');
      expect(h.host.textContent).toContain('Club / Techno');
      expect(h.host.querySelectorAll('.pattern-row').length).toBe(8);
      expect(h.host.querySelectorAll('.cell.is-on').length).toBe(2);
      expect(h.host.querySelector('.pattern-row')?.classList).toContain('track-shade-0');
    });

    it('emits preview, and says Stop while previewing', async () => {
      h.fixture.componentRef.setInput('summary', summary);
      let previews = 0;
      h.row.preview.subscribe(() => previews++);
      await h.fixture.whenStable();
      const button = () => h.host.querySelector('.preview-btn') as HTMLButtonElement;

      expect(button().getAttribute('aria-label')).toBe('Preview Lo-fi');
      button().click();
      expect(previews).toBe(1);

      h.fixture.componentRef.setInput('previewing', true);
      await h.fixture.whenStable();
      expect(button().getAttribute('aria-label')).toBe('Stop Lo-fi');
    });

    it('cannot preview a beat whose data could not be read', () => {
      expect((h.host.querySelector('.preview-btn') as HTMLButtonElement).disabled).toBe(true);
      expect(h.host.textContent).toContain('could not be read');
    });
  });
});
