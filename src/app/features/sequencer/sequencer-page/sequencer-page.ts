import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { CurrentBeatStore } from '../../../state/current-beat.store';
import { ControlPanel } from '../control-panel/control-panel';
import { Grid } from '../grid/grid';
import { PresetsRow } from '../presets-row/presets-row';

/**
 * Home: the mixer. Layout only — the panels talk to the stores themselves, and
 * the sequencer store drives the audio engine.
 */
@Component({
  selector: 'app-sequencer-page',
  imports: [ControlPanel, PresetsRow, Grid],
  templateUrl: './sequencer-page.html',
  styleUrl: './sequencer-page.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SequencerPage {
  constructor() {
    // Re-attach the beat the grid came from, once the boot refresh has said
    // whether anyone is signed in. Here rather than in the store's constructor
    // because this is the page that displays it, and it is rebuilt on every
    // navigation to '/' — including the one straight after signing in.
    void inject(CurrentBeatStore).syncWithSession();
  }
}
