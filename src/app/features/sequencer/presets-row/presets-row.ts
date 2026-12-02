import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { KITS } from '../../../core/kits';
import { CustomizeStore } from '../../../state/customize.store';
import { PatternStore } from '../../../state/pattern.store';
import { SequencerStore } from '../../../state/sequencer.store';

/**
 * The presets row (glossary, 07 §4.2): one hardware button per preset kit, the
 * active kit's LED lit, "Custom kit" once a voice is swapped, and the Customize
 * toggle on the right. Loading a kit goes through the sequencer store.
 */
@Component({
  selector: 'app-presets-row',
  imports: [],
  templateUrl: './presets-row.html',
  styleUrl: './presets-row.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PresetsRow {
  protected readonly pattern = inject(PatternStore);
  protected readonly customize = inject(CustomizeStore);
  protected readonly sequencer = inject(SequencerStore);

  protected readonly kits = KITS;
}
