import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';
import { KEEPERS, loadProfile } from '../../data/player';

@Component({
  standalone: true,
  imports: [RouterLink],
  template: `
    <main class="avatar-page">
      <article class="portrait gb-window">
        <header>
          <h1>{{ playerName }}</h1>
          <p>{{ keeper.name }}</p>
        </header>
        <img [src]="keeper.image" [alt]="keeper.name">
        <p class="description">{{ keeper.text }}</p>
        <footer class="gb-footer">
          <a class="gb-back" routerLink="/main">← Назад</a>
        </footer>
      </article>
    </main>
  `,
  styles: [`
    :host {
      overflow: auto;
      background: var(--gb-wood-fill);
      color: var(--gb-text);
      --gb-panel-fill: var(--gb-wood-fill);
    }
    .avatar-page {
      min-height: 100%; display: grid; place-items: center;
      padding: max(12px, var(--safe-top, 0px)) max(12px, var(--safe-right, 0px))
        max(12px, var(--safe-bottom, 0px)) max(12px, var(--safe-left, 0px));
    }
    .portrait { width: min(100%, 430px); overflow: hidden; text-align: center; }
    header, .description { padding: 12px; }
    h1 { margin: 0; font: 700 24px/1.1 Georgia, serif; overflow-wrap: anywhere; }
    p { margin: 6px 0 0; }
    img { display: block; width: 100%; height: min(48dvh, 430px); object-fit: contain; }
    .description { margin: 0; }
  `],
})
export class AvatarPage {
  private readonly profile = loadProfile();
  readonly playerName = this.profile?.name || 'Хранитель';
  readonly keeper = KEEPERS.find((entry) => entry.code === this.profile?.keeper) ?? KEEPERS[0];
}
