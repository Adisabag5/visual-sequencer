import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { provideFakeAudioEngine } from '../../../testing/fake-audio-engine';
import { Grid } from './grid';

describe('Grid', () => {
  beforeEach(() =>
    TestBed.configureTestingModule({
      providers: [provideFakeAudioEngine(), provideHttpClient(), provideHttpClientTesting()],
    }),
  );

  it('renders a row per track from the store', async () => {
    const fixture = TestBed.createComponent(Grid);
    await fixture.whenStable();
    const el = fixture.nativeElement as HTMLElement;
    expect(el.textContent).toContain('Kick');
    expect(el.textContent).toContain('Synth Stab');
    expect(el.querySelectorAll('app-track-row').length).toBe(8);
  });
});
