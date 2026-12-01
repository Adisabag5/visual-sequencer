import { ChangeDetectionStrategy, Component } from '@angular/core';

/** The simple app-wide footer (07 §6). Its links are placeholders for now. */
@Component({
  selector: 'app-footer',
  imports: [],
  templateUrl: './app-footer.html',
  styleUrl: './app-footer.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AppFooter {
  protected readonly year = new Date().getFullYear();
}
