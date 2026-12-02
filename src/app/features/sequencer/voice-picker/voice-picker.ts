import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import { Track, VoiceId } from '../../../core/models';
import {
  CATEGORY_LABELS,
  CATEGORY_ORDER,
  isVoiceId,
  VOICE_IDS,
  VOICE_LIBRARY,
  voiceOf,
} from '../../../core/voice-library';

/** Voice-picker options for one category (rendered as an optgroup). */
interface VoiceGroup {
  label: string;
  voices: { id: VoiceId; name: string }[];
}

/** The full library grouped by category, in display order (static — built once). */
const VOICE_GROUPS: readonly VoiceGroup[] = CATEGORY_ORDER.map((category) => ({
  label: CATEGORY_LABELS[category],
  voices: VOICE_IDS.filter((id) => VOICE_LIBRARY[id].category === category).map((id) => ({
    id,
    name: VOICE_LIBRARY[id].name,
  })),
}));

/**
 * The voice picker (glossary): in customize mode, a track's name becomes this
 * dropdown of the whole voice library, grouped by category. A styled field with
 * a transparent native <select> on top (renders reliably across browsers).
 * Renders + emits only; swapping the voice is the parent's concern.
 */
@Component({
  selector: 'app-voice-picker',
  imports: [],
  templateUrl: './voice-picker.html',
  styleUrl: './voice-picker.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class VoicePicker {
  readonly track = input.required<Track>();
  /** 1-based track number shown in the row. */
  readonly trackNumber = input.required<number>();
  readonly voiceChange = output<VoiceId>();

  protected readonly voiceGroups = VOICE_GROUPS;
  protected readonly voice = computed(() => voiceOf(this.track().voice));

  protected onChange(event: Event): void {
    const value = (event.target as HTMLSelectElement).value;
    if (isVoiceId(value)) this.voiceChange.emit(value);
  }
}
