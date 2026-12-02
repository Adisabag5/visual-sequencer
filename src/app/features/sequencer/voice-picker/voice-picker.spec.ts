import { TestBed } from '@angular/core/testing';
import { VoiceId } from '../../../core/models';
import { voiceOf } from '../../../core/voice-library';
import { VoicePicker } from './voice-picker';

describe('VoicePicker', () => {
  function render(voice: VoiceId = 'kick') {
    const fixture = TestBed.createComponent(VoicePicker);
    fixture.componentRef.setInput('voiceId', voice);
    fixture.componentRef.setInput('voice', voiceOf(voice));
    fixture.componentRef.setInput('trackNumber', 3);
    return fixture;
  }

  it('shows the voice name, names the track, and lists the 6 category groups', async () => {
    const fixture = render();
    await fixture.whenStable();
    const el = fixture.nativeElement as HTMLElement;
    expect(el.textContent).toContain('Kick');
    expect(el.querySelector('select')?.getAttribute('aria-label')).toBe('Voice for track 3');
    expect(el.querySelectorAll('optgroup').length).toBe(6);
    expect(el.querySelectorAll('option').length).toBe(30);
  });

  it('shows the name and category it is given, without looking them up', async () => {
    const fixture = TestBed.createComponent(VoicePicker);
    fixture.componentRef.setInput('voiceId', 'kick');
    fixture.componentRef.setInput('voice', { name: 'Deep Kick', category: 'low' });
    fixture.componentRef.setInput('trackNumber', 1);
    await fixture.whenStable();

    const text = (fixture.nativeElement as HTMLElement).querySelector('.picker-text')?.textContent;
    expect(text).toContain('Deep Kick');
    expect(text).toContain('low');
  });

  it('marks the current voice selected', async () => {
    const fixture = render('marimba');
    await fixture.whenStable();
    const select = (fixture.nativeElement as HTMLElement).querySelector('select')!;
    expect(select.value).toBe('marimba');
  });

  it('emits a validated voice id on change', async () => {
    const fixture = render();
    let emitted: VoiceId | undefined;
    fixture.componentInstance.voiceChange.subscribe((v) => (emitted = v));
    await fixture.whenStable();
    const select = (fixture.nativeElement as HTMLElement).querySelector('select')!;
    select.value = 'zap';
    select.dispatchEvent(new Event('change', { bubbles: true }));
    expect(emitted).toBe('zap');
  });
});
