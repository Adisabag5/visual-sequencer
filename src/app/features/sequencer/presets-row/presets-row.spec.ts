import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { provideFakeAudioEngine } from '../../../testing/fake-audio-engine';
import { CustomizeStore } from '../../../state/customize.store';
import { PatternStore } from '../../../state/pattern.store';
import { PresetsRow } from './presets-row';

describe('PresetsRow', () => {
  beforeEach(() => {
    localStorage.clear();
    TestBed.configureTestingModule({
      providers: [provideFakeAudioEngine(), provideHttpClient(), provideHttpClientTesting()],
    });
  });

  function render() {
    const fixture = TestBed.createComponent(PresetsRow);
    const el = fixture.nativeElement as HTMLElement;
    const button = (name: string) =>
      [...el.querySelectorAll('button')].find((b) => b.textContent?.includes(name))!;
    return { fixture, el, button };
  }

  it('lights the active kit and no other', async () => {
    const { fixture, button } = render();
    await fixture.whenStable();

    expect(button('Musical 8').getAttribute('aria-pressed')).toBe('true');
    expect(button('Club / Techno').getAttribute('aria-pressed')).toBe('false');
  });

  it('loads the chosen kit', async () => {
    const { fixture, button } = render();
    await fixture.whenStable();

    button('Lo-fi / Organic').click();

    expect(TestBed.inject(PatternStore).activeKit()).toBe('lofi');
  });

  it('says "Custom kit" once a voice is swapped', async () => {
    const { fixture, el } = render();
    TestBed.inject(PatternStore).setVoice(0, 'marimba');
    await fixture.whenStable();

    expect(el.querySelector('[data-testid="custom-kit"]')).not.toBeNull();
  });

  it('toggles customize mode', async () => {
    const { fixture, button } = render();
    await fixture.whenStable();

    button('Customize').click();
    await fixture.whenStable();

    expect(TestBed.inject(CustomizeStore).on()).toBe(true);
    expect(button('Customize').getAttribute('aria-pressed')).toBe('true');
  });
});
