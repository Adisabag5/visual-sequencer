import { TestBed } from '@angular/core/testing';
import { tracksFromKit } from '../../../core/kit';
import { DEFAULT_KIT_ID, getKit } from '../../../core/kits';
import { TrackRow } from './track-row';

function render(inputs: Record<string, unknown> = {}) {
  const fixture = TestBed.createComponent(TrackRow);
  fixture.componentRef.setInput('track', tracksFromKit(getKit(DEFAULT_KIT_ID))[0]);
  for (const [name, value] of Object.entries(inputs)) fixture.componentRef.setInput(name, value);
  return fixture;
}

describe('TrackRow', () => {
  it('renders the track name, a volume knob and 16 step pads', async () => {
    const fixture = render();
    await fixture.whenStable();
    const el = fixture.nativeElement as HTMLElement;

    expect(el.textContent).toContain('Kick');
    expect(el.querySelectorAll('app-step-pad').length).toBe(16);
    expect(el.querySelector('[role="slider"]')?.getAttribute('aria-label')).toBe('Volume, Kick');
  });

  it('carries its track shade from its position', async () => {
    const fixture = render({ index: 5 });
    await fixture.whenStable();

    expect((fixture.nativeElement as HTMLElement).classList).toContain('track-shade-5');
  });

  it('emits muteToggle and soloToggle from the M and S buttons', async () => {
    const fixture = render();
    const seen: string[] = [];
    fixture.componentInstance.muteToggle.subscribe(() => seen.push('mute'));
    fixture.componentInstance.soloToggle.subscribe(() => seen.push('solo'));
    await fixture.whenStable();
    const el = fixture.nativeElement as HTMLElement;

    (el.querySelector('button[aria-label="Mute Kick"]') as HTMLButtonElement).click();
    (el.querySelector('button[aria-label="Solo Kick"]') as HTMLButtonElement).click();

    expect(seen).toEqual(['mute', 'solo']);
  });

  it('dims the name of a non-soloed track when another is soloed', async () => {
    const fixture = render({ anySoloed: true });
    await fixture.whenStable();

    expect(
      (fixture.nativeElement as HTMLElement).querySelector('.track-name.is-inaudible'),
    ).not.toBeNull();
  });

  it('shows the voice picker in customize mode', async () => {
    const fixture = render({ customize: true, index: 2 });
    await fixture.whenStable();
    const el = fixture.nativeElement as HTMLElement;

    expect(el.querySelector('app-voice-picker')).not.toBeNull();
    expect(el.querySelector('select')?.getAttribute('aria-label')).toBe('Voice for track 3');
  });

  it('rings the selected step', async () => {
    const fixture = render({ selectedStep: 4 });
    await fixture.whenStable();
    const pads = (fixture.nativeElement as HTMLElement).querySelectorAll('.pad');

    expect(pads[4].classList).toContain('is-selected');
    expect(pads[3].classList).not.toContain('is-selected');
  });
});
