import { Component } from '@angular/core';
import { Router, RouterLink, RouterOutlet } from '@angular/router';

const SCREENS_WITH_OWN_BACK = new Set([
  '/', '/splash', '/welcome', '/keeper', '/main', '/avatar', '/glory', '/garden', '/bazaar', '/duels/tft-6x6',
  '/attack-preview', '/movement-preview', '/movement-route-preview', '/movement-circle-preview',
  '/movement-octagon-3d-preview', '/rigged-model-preview', '/character-equipment-assembler',
  '/carrot-action-preview',
]);

@Component({
  selector: 'gbf-root',
  standalone: true,
  imports: [RouterOutlet, RouterLink],
  host: { '[class.has-page-footer]': 'backPath() !== null' },
  template: `
    <router-outlet />
    @if (backPath(); as path) {
      <footer class="gb-footer gb-page-footer">
        <a class="gb-back" [routerLink]="path">← Назад</a>
      </footer>
    }
  `,
  styles: [`
    :host { display: block; height: 100%; }
    :host(.has-page-footer) {
      display: grid;
      height: var(--visible-h, 100dvh);
      grid-template-rows: minmax(0, 1fr) auto;
    }
    router-outlet { display: none; }
  `],
})
export class AppComponent {
  constructor(private readonly router: Router) {}

  backPath(): string | null {
    const path = this.router.url.split(/[?#]/)[0];
    if (SCREENS_WITH_OWN_BACK.has(path)) return null;
    if (path === '/catalog') return '/main';
    return '/catalog';
  }
}
