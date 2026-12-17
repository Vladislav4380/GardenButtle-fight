import { Component, OnDestroy, OnInit, inject, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { IonContent } from '@ionic/angular/standalone';
import type { Account, TonConnectUI } from '@tonconnect/ui';
import { HarvestSummary, keeperOf, loadProfile, summary } from '../../data/player';

const SKIRMISH_FIGHTERS = 6;
const TOURNAMENT_FIGHTERS = 12;
const WALLET_CONNECTED_KEY = 'garden-ton-connected';
const plural = new Intl.PluralRules('ru');
const coins = new Intl.NumberFormat('ru-RU');

interface FighterCards {
  names: Record<string, string>;
  details(hero: string): string;
  fill(dialog: HTMLDialogElement, title: string, picture: string, status: string, body: string): void;
}

interface Fighter {
  id: string;
  name: string;
  count: number;
  portrait: string;
}

const fighterCards = () => (window as Window & { gardenFighterCards?: FighterCards }).gardenFighterCards;

function amount(count: number, forms: [string, string, string]): string {
  let form = forms[2];
  if (plural.select(count) === 'one') form = forms[0];
  if (plural.select(count) === 'few') form = forms[1];
  return count + ' ' + form;
}

function harvestLabel(harvest: HarvestSummary): string {
  const ready: string[] = [];
  if (harvest.beds) ready.push(amount(harvest.beds, ['грядка', 'грядки', 'грядок']));
  if (harvest.trees) ready.push(amount(harvest.trees, ['дерево', 'дерева', 'деревьев']));
  if (harvest.orangeries) ready.push(amount(harvest.orangeries, ['оранжерея', 'оранжереи', 'оранжерей']));
  if (harvest.underGlass) ready.push(amount(harvest.underGlass, ['грядка под стеклом', 'грядки под стеклом', 'грядок под стеклом']));
  return ready.join(' · ');
}

function waitLabel(minutes: number | null): string {
  if (minutes === null) return '';
  if (minutes < 60) return 'До следующего урожая ' + minutes + ' мин';
  return 'До следующего урожая ' + Math.floor(minutes / 60) + ' ч ' + minutes % 60 + ' мин';
}

interface WalletClient {
  ui: TonConnectUI;
  address(account: Account): string;
}

let walletClient: Promise<WalletClient> | undefined;

function tonConnect() {
  walletClient ??= import('@tonconnect/ui').then(({ TonConnectUI, toUserFriendlyAddress, CHAIN }) => ({
    ui: new TonConnectUI({
      manifestUrl: new URL('/assets/tonconnect-manifest.json', location.origin).href,
      language: 'ru',
    }),
    address: (account: Account) => toUserFriendlyAddress(account.address, account.chain === CHAIN.TESTNET),
  })).catch((error: unknown) => {
    walletClient = undefined;
    throw error;
  });
  return walletClient;
}

@Component({
  selector: 'gb-dashboard',
  standalone: true,
  imports: [IonContent, RouterLink],
  host: { class: 'ion-page' },
  templateUrl: './dashboard.page.html',
  styleUrl: './dashboard.page.scss',
})
export class DashboardPage implements OnInit, OnDestroy {
  private readonly router = inject(Router);
  private timer?: number;
  private stopWalletStatus?: () => void;
  private destroyed = false;
  private fighterOpener?: HTMLElement;

  private readonly profile = loadProfile();
  readonly avatar = keeperOf(this.profile);
  readonly playerName = this.profile?.name || 'Игрок';
  readonly walletAddress = signal('');
  readonly walletNotice = signal('');
  readonly walletBusy = signal(false);
  readonly skirmishFighters = SKIRMISH_FIGHTERS;
  readonly tournamentFighters = TOURNAMENT_FIGHTERS;
  readonly shelfPortraits: Partial<Record<string, string>> = {
    tomato: '/assets/ui/dashboard/home-fighter-tomato.webp',
    eggplant: '/assets/ui/dashboard/home-fighter-eggplant.webp',
  };

  get avatarPreview(): string {
    if (this.avatar.code === 'young_gardener') return '/assets/ui/dashboard/home-young-gardener.webp';
    return this.avatar.preview;
  }

  fighters: Fighter[] = [];
  fighterCardsReady = false;
  battleTitle = '';
  battlePoints = '';
  gardenTitle = '';
  gardenPoints = '';
  gardenLevel = 1;
  coinBalance = '';
  army = 0;
  armyLabel = '';
  readyHarvest = '';
  harvestWait = '';

  ngOnInit(): void {
    if (!loadProfile()) void this.router.navigateByUrl('/welcome', { replaceUrl: true });
    this.refresh();
    this.timer = window.setInterval(() => this.refresh(), 5000);
    window.addEventListener('pageshow', this.refresh);
    window.addEventListener('storage', this.refresh);
    window.addEventListener('focus', this.refresh);
    if (walletClient || localStorage.getItem(WALLET_CONNECTED_KEY)) void this.watchWallet();
  }

  ngOnDestroy(): void {
    this.destroyed = true;
    window.clearInterval(this.timer);
    window.removeEventListener('pageshow', this.refresh);
    window.removeEventListener('storage', this.refresh);
    window.removeEventListener('focus', this.refresh);
    this.stopWalletStatus?.();
  }

  private readonly refresh = (): void => {
    const state = summary();
    const cards = fighterCards();
    this.fighterCardsReady = Boolean(cards);
    this.battleTitle = state.battle.title;
    this.battlePoints = amount(state.battle.points, ['очко', 'очка', 'очков']);
    this.gardenTitle = state.garden.title;
    this.gardenPoints = amount(state.garden.points, ['очко', 'очка', 'очков']);
    this.gardenLevel = state.gardenLevel;
    this.coinBalance = coins.format(state.gold);
    this.army = state.army;
    this.armyLabel = amount(this.army, ['боец', 'бойца', 'бойцов']);
    this.readyHarvest = harvestLabel(state.harvest);
    this.harvestWait = waitLabel(state.harvest.nextInMinutes);
    this.fighters = Object.entries(cards?.names ?? {})
      .filter(([id]) => state.barn[id] > 0)
      .map(([id, name]) => ({ id, name, count: state.barn[id], portrait: '/assets/garden/portraits/' + id + '.webp' }));
  };

  showFighter(dialog: HTMLDialogElement, fighter: Fighter, opener: HTMLElement): void {
    const cards = fighterCards();
    if (!cards || dialog.open) return;
    this.fighterOpener = opener;
    cards.fill(
      dialog,
      fighter.name,
      '<img src="' + fighter.portrait + '" alt="">',
      'В наличии:\u00a0' + fighter.count,
      cards.details(fighter.id),
    );
    dialog.showModal();
    const content = dialog.querySelector('.object-card-scroll');
    if (content) content.scrollTop = 0;
    dialog.querySelector<HTMLElement>('#dashboard-fighter-title')?.focus({ preventScroll: true });
  }

  restoreFighterFocus(): void {
    this.fighterOpener?.focus({ preventScroll: true });
    this.fighterOpener = undefined;
  }

  private async watchWallet(): Promise<void> {
    try {
      const client = await tonConnect();
      this.listenToWallet(client);
    } catch {
      // Keep the dashboard usable and let the wallet button retry initialization.
    }
  }

  private listenToWallet({ ui, address }: WalletClient): void {
    if (this.destroyed || this.stopWalletStatus) return;
    const update = (account: Account | null): void => {
      if (account) {
        this.walletAddress.set(address(account));
        localStorage.setItem(WALLET_CONNECTED_KEY, '1');
      } else {
        this.walletAddress.set('');
        localStorage.removeItem(WALLET_CONNECTED_KEY);
      }
    };
    this.stopWalletStatus = ui.onStatusChange((connected) => update(connected?.account ?? null));
    void ui.connectionRestored.then(() => {
      if (!this.destroyed) update(ui.account);
    }).catch(() => {});
  }

  async openWallet(dialog: HTMLDialogElement): Promise<void> {
    if (this.walletBusy()) return;
    this.walletBusy.set(true);
    this.walletNotice.set('');
    try {
      const client = await tonConnect();
      const { ui } = client;
      this.listenToWallet(client);
      await ui.connectionRestored;
      if (this.destroyed) return;
      if (ui.account) {
        this.walletAddress.set(client.address(ui.account));
        dialog.showModal();
      } else {
        await ui.openModal();
      }
    } catch {
      this.walletNotice.set('Не удалось открыть список кошельков. Попробуйте ещё раз.');
      if (!this.destroyed && !dialog.open) dialog.showModal();
    } finally {
      this.walletBusy.set(false);
    }
  }

  async disconnectWallet(dialog: HTMLDialogElement): Promise<void> {
    try {
      const { ui } = await tonConnect();
      await ui.disconnect();
      this.walletAddress.set('');
      dialog.close();
    } catch {
      this.walletNotice.set('Не удалось отключить кошелёк. Попробуйте ещё раз.');
    }
  }
}
