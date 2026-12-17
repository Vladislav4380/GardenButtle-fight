import { Component, inject } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { battleTitle, gardenTitle, loadProfile, seasonDaysLeft, summary } from '../../data/player';

export interface Row {
  name: string;
  points: number;
  me?: boolean;
}

// The glory tables: «Бой» (battle glory) and «Огород» (the gardener's glory). No server yet: the other players are
// made up (fixed names and points), the player stands among them by his real points, marked. Season of 4 weeks.
// Opened from the main screen, from the gardener's glory in the garden, from the battle glory in the battle.
export const BATTLE: Row[] = [
  ['Полководец Тыква', 6240], ['Морковкин', 5120], ['Лук_Стрелок', 4380], ['Ольга', 3910], ['Северный Ветер', 3340],
  ['Тимур', 2870], ['Баклажан Грозный', 2410], ['Варя', 2050], ['Капитан Кабачок', 1720], ['Димон', 1490],
  ['Хрустящий', 1260], ['Анастасия', 1030], ['Редиска', 880], ['Огородный Рыцарь', 720], ['Мария', 590],
  ['Сашка', 470], ['Бобовый', 360], ['Илья', 280], ['Помидорка', 210], ['Кирилл', 150],
  ['Тихий Укроп', 100], ['Лена', 70], ['Новичок_77', 40], ['Петрушка', 20],
].map(([name, points]) => ({ name: name as string, points: points as number }));
export const GARDEN: Row[] = [
  ['Бабушка Груша', 7420], ['Агроном Петрович', 6610], ['Мастер Тыкв', 5830], ['Светлана', 5080], ['Зелёный Палец', 4460],
  ['Огуречник', 3870], ['Нина', 3320], ['Садовод Саня', 2890], ['Капустный Король', 2440], ['Алёна', 2010],
  ['Грядкин', 1690], ['Виктор', 1380], ['Росинка', 1120], ['Тёма', 900], ['Ромашка', 720],
  ['Женя', 560], ['Подсолнух', 430], ['Глеб', 320], ['Вишенка', 230], ['Олег', 160],
  ['Семечко', 100], ['Даша', 60], ['Новичок_77', 30], ['Колосок', 10],
].map(([name, points]) => ({ name: name as string, points: points as number }));

@Component({
  standalone: true,
  template: `<div class="gb-screen glory" [class.garden-glory]="tab === 'garden'">
    <div class="gb-body">
      <h1 class="gb-title">Слава</h1>
      <p class="gb-sub">Сезон 4 недели · до конца {{ days }} {{ dayWord(days) }}</p>
      <div class="tabs" role="group" aria-label="Вид славы">
        <button type="button" [attr.aria-pressed]="tab === 'battle'" (click)="show('battle')">
          <img src="/assets/ui/dashboard/home-battle-glory.webp" alt="">Бой
        </button>
        <button type="button" [attr.aria-pressed]="tab === 'garden'" (click)="show('garden')">
          <img src="/assets/ui/dashboard/home-garden-glory.webp" alt="">Огород
        </button>
      </div>
      <p class="mine">
        <strong>{{ myTitle }} · {{ myPoints }} {{ pointWord(myPoints) }}</strong>
        <span>{{ place === 1 ? 'Ты на 1-м месте!' : 'Ты на ' + place + '-м месте, до ' + (place - 1) + '-го ' + gap + ' ' + pointWord(gap) }}</span>
      </p>
      <ol class="table">
        @for (r of rows; track $index) {
          <li [class.me]="r.me" [attr.id]="r.me ? 'me' : null">
            <b>{{ $index + 1 }}</b><span class="nm">{{ r.name }}</span><small>{{ title(r.points) }}</small><em>{{ r.points }}</em>
          </li>
        }
      </ol>
      <p class="note">Пока это пример: настоящие таблицы (друзья, твой чат) появятся с сервером.</p>
      <footer class="gb-footer"><button class="gb-back" type="button" (click)="back()">← Назад</button></footer>
    </div>
  </div>`,
  styles: [`
    .glory {
      --glory-text: #321a0b;
      --glory-muted: #53341b;
      --glory-cream: #ffe4b6;
      --glory-accent: #4c270d;
      --glory-tint: #e4b878;
      --glory-stroke: #ae763c;
      background: linear-gradient(#cb89535c, #6e391739), #744829 url('/assets/ui/dashboard/arena-planks.webp') center / cover;
    }
    .glory::before { display: none; }
    .garden-glory {
      --glory-accent: #263513;
      --glory-tint: #bcc58c;
      --glory-stroke: #78844f;
    }
    .gb-body {
      width: min(100%, 660px);
      height: calc(100% - max(8px, var(--safe-top, 0px)) - max(8px, var(--safe-bottom, 0px)));
      max-width: calc(100% - max(8px, var(--safe-left, 0px)) - max(8px, var(--safe-right, 0px)));
      margin: max(8px, var(--safe-top, 0px)) auto 0;
      padding: clamp(12px, 4vw, 22px);
      color: var(--glory-cream);
    }
    .gb-title { font: 700 clamp(26px, 8vw, 36px)/1 Georgia, serif; color: var(--glory-cream); text-shadow: 0 1px #3e210f; }
    .gb-sub { color: var(--glory-cream); font-size: 13px; text-shadow: 0 1px #3e210f; }
    .tabs { display: flex; gap: 8px; margin: 14px 0 10px; }
    :host .glory .tabs button {
      display: flex;
      flex: 1;
      align-items: center;
      justify-content: center;
      gap: 7px;
      min-height: 44px;
      padding: 4px 8px;
      border: 1px solid #c38d55;
      border-radius: 10px;
      background: #97623d;
      color: #fff0d1;
      font: 700 17px Georgia, serif;
      box-shadow: none;
      text-shadow: none;
    }
    .tabs img { width: 23px; height: 25px; object-fit: contain; }
    :host .glory .tabs button[aria-pressed='true'] {
      border-color: var(--glory-stroke);
      color: var(--glory-accent);
      background: var(--glory-tint);
      box-shadow: inset 0 -2px var(--glory-stroke);
    }
    .mine {
      display: grid;
      justify-items: center;
      gap: 4px;
      margin: 0 0 4px;
      padding: 6px 4px 10px;
      font: 600 13px/1.35 system-ui;
      text-align: center;
    }
    .mine strong { color: var(--glory-cream); font: 700 19px/1.1 Georgia, serif; }
    .table {
      flex: 1;
      min-height: 0;
      overflow: auto;
      margin: 0 0 10px;
      padding: 4px 8px;
      border: 1px solid #c28b54;
      border-radius: 12px;
      background: linear-gradient(#d39a608a, #b47e456b), #d9a567 url('/assets/garden/garden-parchment-grain.webp') center / 100% 100% no-repeat;
      color: var(--glory-text);
      box-shadow: inset 0 1px #ffdb956b;
      list-style: none;
      overscroll-behavior: contain;
      scrollbar-width: thin;
      scrollbar-color: #ab753d transparent;
    }
    .table li {
      display: grid;
      grid-template-columns: 22px minmax(0, 1fr) minmax(0, .78fr) 43px;
      align-items: center;
      gap: clamp(5px, 2vw, 9px);
      min-height: 38px;
      padding: 6px 5px;
      border-bottom: 1px solid #aa723840;
      font: 600 14px/1.2 system-ui;
    }
    .table b { color: var(--glory-muted); text-align: right; white-space: nowrap; }
    .table small { color: var(--glory-muted); font-size: 12px; }
    .table em { font-style: normal; font-weight: 800; text-align: right; }
    .table .nm { overflow-wrap: anywhere; }
    .table li.me {
      border-radius: 7px;
      background: var(--glory-tint);
      color: var(--glory-accent);
      box-shadow: inset 0 0 0 1px var(--glory-stroke);
    }
    .table li.me :is(b, small, em) { color: inherit; }
    .note { margin: 0 0 8px; text-align: center; font: 600 12px/1.3 system-ui; color: var(--glory-cream); }
    .glory .gb-footer { padding: 0; border: 0; background: none; }
    .glory .gb-back {
      min-height: 44px;
      padding: 6px 18px;
      border: 1px solid #ad7842;
      border-radius: 10px;
      background: #e4b878;
      color: var(--glory-text);
      box-shadow: none;
      text-shadow: none;
    }
    .glory :focus-visible { outline: 2px solid var(--glory-cream); outline-offset: 2px; }
    @media (orientation: landscape) and (max-height: 760px) {
      .gb-body {
        display: grid;
        grid-template-columns: minmax(0, 38%) minmax(0, 1fr);
        grid-template-rows: auto auto auto auto 1fr auto;
        column-gap: 20px;
      }
      .gb-title, .gb-sub, .tabs, .mine, .note, .gb-footer { grid-column: 1; }
      .gb-title { font-size: 26px; }
      .table { grid-column: 2; grid-row: 1 / -1; margin: 0; }
      .note { align-self: end; }
    }
  `],
})
export class GloryPage {
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  readonly days = seasonDaysLeft();
  tab: 'battle' | 'garden' = this.route.snapshot.queryParamMap.get('tab') === 'garden' ? 'garden' : 'battle';
  rows: Row[] = [];
  place = 1;
  gap = 0;
  myPoints = 0;
  myTitle = '';

  constructor() {
    this.build();
  }
  show(tab: 'battle' | 'garden'): void {
    this.tab = tab;
    this.build();
    void this.router.navigate([], { queryParams: { tab }, replaceUrl: true });
  }
  title(n: number): string {
    return this.tab === 'battle' ? battleTitle(n) : gardenTitle(n);
  }
  // The table with the player put in by his points (ahead of those with as many).
  private build(): void {
    const s = summary(),
      g = this.tab === 'battle' ? s.battle : s.garden,
      me: Row = { name: loadProfile()?.name || 'Ты', points: g.points, me: true };
    this.rows = [...(this.tab === 'battle' ? BATTLE : GARDEN), me].sort((a, b) => b.points - a.points || (a.me ? -1 : b.me ? 1 : 0));
    this.place = this.rows.indexOf(me) + 1;
    this.gap = this.place > 1 ? this.rows[this.place - 2].points - me.points + 1 : 0;
    this.myPoints = g.points;
    this.myTitle = g.title;
    // The player's own row in sight.
    setTimeout(() => document.getElementById('me')?.scrollIntoView({ block: 'center' }), 0);
  }
  dayWord(n: number): string {
    const d = n % 10, h = n % 100;
    return d === 1 && h !== 11 ? 'день' : d >= 2 && d <= 4 && (h < 12 || h > 14) ? 'дня' : 'дней';
  }
  pointWord(n: number): string {
    const d = n % 10, h = n % 100;
    return d === 1 && h !== 11 ? 'очко' : d >= 2 && d <= 4 && (h < 12 || h > 14) ? 'очка' : 'очков';
  }
  back(): void {
    if (history.length > 1) history.back();
    else void this.router.navigateByUrl('/main');
  }
}
