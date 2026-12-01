import { ChangeDetectionStrategy, Component } from '@angular/core';
import { RouterLink, RouterLinkActive } from '@angular/router';
import { UserMenu } from '../user-menu/user-menu';

/**
 * The app-wide header (07 §6): logo placeholder and name, the Home / Beats nav,
 * and the user menu on the right. Lives in the shell, so both pages share it.
 */
@Component({
  selector: 'app-header',
  imports: [RouterLink, RouterLinkActive, UserMenu],
  templateUrl: './app-header.html',
  styleUrl: './app-header.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AppHeader {}
