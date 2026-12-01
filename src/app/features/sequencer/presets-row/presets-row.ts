import { ChangeDetectionStrategy, Component, inject, output } from '@angular/core';
import { KITS } from '../../../core/kits';
import { KitId } from '../../../core/models';
import { CustomizeStore } from '../../../state/customize.store';
import { PatternStore } from '../../../state/pattern.store';

/**
 * The presets row (glossary, 07 §4.2): one hardware button per preset kit, the
 * active kit's LED lit, "Custom kit" once a voice is swapped, and the Customize
 * toggle on the right. Emits the kit choice; the page loads it.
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

  readonly loadKit = output<KitId>();

  protected readonly kits = KITS;
}
