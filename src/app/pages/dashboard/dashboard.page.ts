import { Component, OnDestroy, OnInit, inject } from '@angular/core';
import { Router } from '@angular/router';
import { IonContent } from '@ionic/angular/standalone';
import { DashboardComponentsModule } from './components/dashboard-components.module';
import {
  DashboardGardenCardData,
  DashboardGardenPlotData,
  DashboardHeaderData,
  DashboardRewardsCardData,
  DashboardTeamCardData,
  DashboardTournamentCardData,
} from './models/dashboard.models';
import { Summary, loadProfile, summary } from '../../data/player';
import { BATTLE } from '../start/glory.page';

// The main screen: the first version's dashboard (its components, styles and pictures as they were) filled with
// this game's things — the keeper and his name, gold, both glories (the battle's in the gem slot, the gardener's in
// the level bar), the first beds of the garden, the army in the barn with «В бой!», the battle table's place and the
// order board — read from the scenes' saves in this browser.
const NAMES: Record<string, string> = {
  tomato: 'Помидор', carrot: 'Морковь', potato: 'Картофель', peach: 'Персик', onion: 'Лук', corn: 'Кукуруза',
  pepper: 'Перец', beet: 'Свёкла', zucchini: 'Кабачок', walnut: 'Орех', eggplant: 'Баклажан', cucumber: 'Огурец',
  cabbage: 'Капуста', grape: 'Виноград', pineapple: 'Ананас', banana: 'Банан', cherry: 'Вишня', parsley: 'Петрушка', dill: 'Укроп',
};
// The garden's pictures of a crop's warrior (growing stage 1–3); the six starting crops have them.
const ART = new Set(['tomato', 'carrot', 'potato', 'peach', 'onion', 'corn']);
function warrior(crop: string, stage: number): string {
  if (ART.has(crop)) return `assets/garden/obj/w-${crop}-${stage}.png`;
  if (Object.hasOwn(NAMES, crop)) return `assets/garden/portraits/${crop}.webp`;
  return '';
}

@Component({
  selector: 'gb-dashboard',
  standalone: true,
  imports: [IonContent, DashboardComponentsModule],
  host: { class: 'ion-page' },
  templateUrl: './dashboard.page.html',
  styleUrl: './dashboard.page.scss',
})
export class DashboardPage implements OnInit, OnDestroy {
  private readonly router = inject(Router);
  private timer?: number;

  header!: DashboardHeaderData & { xpTitle: string };
  gardenCard!: DashboardGardenCardData;
  teamCard!: DashboardTeamCardData;
  tournamentCard!: DashboardTournamentCardData;
  rewardsCard!: DashboardRewardsCardData;
  orderGold: number[] = [];

  constructor() {
    this.fill();
  }

  ngOnInit(): void {
    if (!loadProfile()) void this.router.navigateByUrl('/welcome', { replaceUrl: true });
    // Beds ripen while the screen is open.
    this.timer = window.setInterval(() => this.fill(), 5000);
  }
  ngOnDestroy(): void {
    window.clearInterval(this.timer);
  }

  private fill(): void {
    const s: Summary = summary(),
      profile = loadProfile();
    this.header = {
      playerName: profile?.name || 'Хранитель',
      avatarCode: profile?.keeper || 'young_gardener',
      coins: s.gold,
      gems: s.battle.points,
      xpCurrent: s.garden.points,
      xpTarget: s.garden.nextAt,
      xpTitle: s.garden.title,
    };
    const plots: DashboardGardenPlotData[] = s.beds.map((bed, index) => {
      let state: DashboardGardenPlotData['state'] = 'ready';
      let statusText = 'Готово!';
      let stage = 3;
      if (bed.leftMin > 0) {
        state = 'growing';
        stage = 2;
        statusText = `${bed.leftMin} мин`;
        if (bed.leftMin >= 60) statusText = `${Math.floor(bed.leftMin / 60)}ч ${bed.leftMin % 60}м`;
      }
      return { id: index, slot: index + 1, state, imageUrl: warrior(bed.crop, stage), statusText };
    });
    // There are no empty beds to show (26.11.2026: a crop dragged out of the 🌱 panel makes its own bed): the free
    // places invite to plant.
    while (plots.length < 4) plots.push({ id: 'free' + plots.length, slot: plots.length + 1, state: 'empty', statusText: 'Посадить 🌱' });
    this.gardenCard = {
      title: `ОГОРОД · Уровень ${s.gardenLevel}`,
      iconSrc: 'assets/ui/hud/hud-nav-garden.png',
      summaryText: s.beds.length ? `Созрело ${s.ripe} из ${s.beds.length}` : 'Посадите через 🌱 в огороде',
      plots,
    };
    // The army: the three crops most of in the barn (with six or more fighters in it).
    const top = Object.entries(s.barn)
      .filter(([, n]) => n > 0)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 3);
    this.teamCard = {
      title: 'АРМИЯ',
      iconSrc: 'assets/ui/hud/hud-battle-swords.png',
      summaryText: `В Сборном пункте ${s.army}`,
      members:
        s.army >= 6 && top.length === 3
          ? top.map(([crop, n], i) => ({ id: crop, slot: i + 1, state: 'empty', imageUrl: warrior(crop, 3), statusText: `${NAMES[crop] || crop} ×${n}` }))
          : [],
    };
    // The battle table (made up until the server): the player's place by his battle glory.
    const place = BATTLE.filter((r) => r.points > s.battle.points).length + 1;
    this.tournamentCard = { leagueName: `${s.battle.title} · ${s.battle.points}`, playerPlace: place, participantsCount: BATTLE.length + 1 };
    this.orderGold = s.orderGold.slice(0, 3);
    this.rewardsCard = { coins: 0, gems: 0, cards: 0, chestProgressCurrent: s.ordersReady, chestProgressTarget: s.orders };
  }
}
