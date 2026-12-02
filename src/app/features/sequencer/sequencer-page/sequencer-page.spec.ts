import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { provideFakeAudioEngine } from '../../../testing/fake-audio-engine';
import { SequencerPage } from './sequencer-page';

describe('SequencerPage', () => {
  beforeEach(() =>
    TestBed.configureTestingModule({
      providers: [provideFakeAudioEngine(), provideHttpClient(), provideHttpClientTesting()],
    }),
  );

  beforeEach(() => localStorage.clear());

  it('composes the mixer: control panel, presets row and grid', async () => {
    const fixture = TestBed.createComponent(SequencerPage);
    await fixture.whenStable();
    const el = fixture.nativeElement as HTMLElement;

    const mixer = el.querySelector('section[aria-label="Mixer"]');
    expect(mixer?.querySelector('app-control-panel')).not.toBeNull();
    expect(mixer?.querySelector('app-presets-row')).not.toBeNull();
    expect(mixer?.querySelector('app-grid')).not.toBeNull();
  });

  it('has no Kit panel, Library panel or visualizer any more', async () => {
    const fixture = TestBed.createComponent(SequencerPage);
    await fixture.whenStable();
    const el = fixture.nativeElement as HTMLElement;

    expect(el.querySelector('app-kit-panel')).toBeNull();
    expect(el.querySelector('app-library-panel')).toBeNull();
    expect(el.querySelector('app-visualizer')).toBeNull();
  });

  it('starts on the default kit', async () => {
    const fixture = TestBed.createComponent(SequencerPage);
    await fixture.whenStable();
    const el = fixture.nativeElement as HTMLElement;
    const musical = [...el.querySelectorAll('app-presets-row button')].find((b) =>
      b.textContent?.includes('Musical 8'),
    );

    expect(musical?.getAttribute('aria-pressed')).toBe('true');
  });
});
