import { vi } from 'vitest';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { AudioEngine } from '../../../audio/audio-engine';
import { FakeAudioEngine, provideFakeAudioEngine } from '../../../testing/fake-audio-engine';
import { PatternStore } from '../../../state/pattern.store';
import { SelectionStore } from '../../../state/selection.store';
import { TransportStore } from '../../../state/transport.store';
import { AUDIO_LOAD_FAILED } from '../../../state/sequencer.store';
import { ControlPanel, formatPitch } from './control-panel';

describe('formatPitch', () => {
  it('signs positive offsets and reads in semitones', () => {
    expect(formatPitch(3)).toBe('+3 st');
    expect(formatPitch(0)).toBe('0 st');
    expect(formatPitch(-5)).toBe('-5 st');
  });
});

describe('ControlPanel', () => {
  beforeEach(() => {
    localStorage.clear();
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        provideHttpClient(),
        provideHttpClientTesting(),
        provideFakeAudioEngine(),
      ],
    });
  });

  function render() {
    const fixture = TestBed.createComponent(ControlPanel);
    const el = fixture.nativeElement as HTMLElement;
    const slider = (name: string) =>
      el.querySelector(`[role="slider"][aria-label="${name}"]`) as HTMLElement;
    return { fixture, el, slider };
  }

  it('shows the tempo on the display and the knob', async () => {
    const { fixture, el, slider } = render();
    TestBed.inject(TransportStore).setBpm(124);
    await fixture.whenStable();

    expect(el.querySelector('[data-testid="bpm"]')?.textContent?.trim()).toBe('124');
    expect(slider('Tempo').getAttribute('aria-valuetext')).toBe('124 BPM');
  });

  it('sets the tempo from the knob', async () => {
    const { fixture, slider } = render();
    await fixture.whenStable();

    slider('Tempo').dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowUp', bubbles: true }));

    expect(TestBed.inject(TransportStore).bpm()).toBe(119);
  });

  it('dims the pitch knob until a step is picked, then names the step', async () => {
    const { fixture, el, slider } = render();
    await fixture.whenStable();
    expect(slider('Step pitch').getAttribute('aria-disabled')).toBe('true');
    expect(el.textContent).toContain('No step picked');

    TestBed.inject(SelectionStore).select(2, 4);
    TestBed.inject(PatternStore).setStepPitch(2, 4, 3);
    await fixture.whenStable();

    expect(slider('Step pitch').getAttribute('aria-disabled')).toBeNull();
    expect(slider('Step pitch').getAttribute('aria-valuenow')).toBe('3');
    expect(el.textContent).toContain('Step 5 · Snare');
    expect(el.textContent).toContain('+3 st');
  });

  it('plays, and clears the pattern', async () => {
    const { fixture, el } = render();
    await fixture.whenStable();

    (el.querySelector('button[aria-label="Play / Stop"]') as HTMLButtonElement).click();
    (el.querySelector('.clear-btn') as HTMLButtonElement).click();
    await fixture.whenStable();

    expect((TestBed.inject(AudioEngine) as FakeAudioEngine).play).toHaveBeenCalled();
    expect(TestBed.inject(TransportStore).isPlaying()).toBe(true);
    const steps = TestBed.inject(PatternStore)
      .tracks()
      .flatMap((t) => t.steps);
    expect(steps.some((s) => s.on)).toBe(false);
  });

  it('says the beat is not saved yet when there is no current beat', async () => {
    const { fixture, el } = render();
    await fixture.whenStable();

    expect(el.querySelector('[data-testid="beat-display"]')?.textContent).toContain(
      'Not saved yet',
    );
  });
  it('says when the sound failed to load, in the Transport label, and clears it on success', async () => {
    const { fixture, el } = render();
    const engine = TestBed.inject(AudioEngine) as FakeAudioEngine;
    engine.unlock.mockRejectedValueOnce(new Error('chunk failed'));
    await fixture.whenStable();

    const play = el.querySelector('button[aria-label="Play / Stop"]') as HTMLButtonElement;
    play.click();
    await vi.waitFor(() => expect(el.querySelector('[role="alert"]')).not.toBeNull());
    await fixture.whenStable();

    const alert = el.querySelector('[role="alert"]')!;
    expect(alert.textContent).toContain('No sound');
    expect(alert.textContent).toContain(AUDIO_LOAD_FAILED);
    expect(el.textContent).not.toContain('Transport');

    play.click(); // retry, and this time it loads
    await vi.waitFor(() => expect(el.querySelector('[role="alert"]')).toBeNull());
    await fixture.whenStable();
    expect(el.textContent).toContain('Transport');
  });
});
