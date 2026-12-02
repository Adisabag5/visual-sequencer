import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { VoiceDef, VoiceId } from '../../../core/models';
import {
  CATEGORY_LABELS,
  CATEGORY_ORDER,
  isVoiceId,
  VOICE_IDS,
  VOICE_LIBRARY,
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
  /** The track's voice, which the dropdown shows as selected. */
  readonly voiceId = input.required<VoiceId>();
  /** That voice's name and category, already looked up by the track row. */
  readonly voice = input.required<VoiceDef>();
  /** 1-based track number shown in the row. */
  readonly trackNumber = input.required<number>();
  readonly voiceChange = output<VoiceId>();

  protected readonly voiceGroups = VOICE_GROUPS;

  protected onChange(event: Event): void {
    const value = (event.target as HTMLSelectElement).value;
    if (isVoiceId(value)) this.voiceChange.emit(value);
  }
}
