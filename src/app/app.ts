import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { AppFooter } from './features/shell/app-footer/app-footer';
import { AppHeader } from './features/shell/app-header/app-header';
import { Viewport } from './shared/viewport/viewport';
import { AuthStore } from './state/auth.store';

@Component({
  selector: 'app-root',
  imports: [RouterOutlet, AppHeader, AppFooter],
  templateUrl: './app.html',
  styleUrl: './app.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    // The arrangement (wide / portrait / short) as a class that pages style
    // against with :host-context, and the zoom + frame size as custom properties.
    '[class]': "'layout-' + viewport.fit().layout",
    '[style.--app-zoom]': 'viewport.fit().zoom',
    '[style.--frame-w]': 'frameWidth()',
    '[style.--frame-h]': 'frameHeight()',
  },
})
export class App {
  private readonly auth = inject(AuthStore);
  protected readonly viewport = inject(Viewport);
  protected readonly frameWidth = computed(() => `${this.viewport.fit().width}px`);
  protected readonly frameHeight = computed(() => `${this.viewport.fit().height}px`);

  constructor() {
    // The access token is gone after a reload; the httpOnly refresh cookie is
    // not. Asking the server once at boot is what makes a session survive.
    void this.auth.restore();
  }
}
