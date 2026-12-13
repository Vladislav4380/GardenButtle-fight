import { Component, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { keeperOf, loadProfile, saveProfile, TWILIGHT_DRUID } from '../../data/player';

interface TelegramWebApp {
  initData: string;
  openInvoice(url: string, onClose: (status: string) => void): void;
}

@Component({
  standalone: true,
  imports: [RouterLink],
  template: `
    <main class="avatar-page">
      <article class="portrait gb-window">
        <header>
          <h1>{{ playerName }}</h1>
          <p>{{ keeper().name }}</p>
        </header>
        <img class="current-keeper" [class.twilight]="keeper() === offer" [src]="keeper().image" [alt]="keeper().name">
        <p class="description">{{ keeper().text }}</p>
        <section class="offer" aria-label="Покупка хранителя">
          <img class="twilight" [src]="offer.preview" alt="">
          <div>
            <h2>{{ offer.name }}</h2>
            <p>Оплата Telegram Stars</p>
            @if (owned()) {
              <button type="button" class="gb-btn gb-primary" [disabled]="keeper() === offer" (click)="equip()">
                @if (keeper() === offer) { Выбран } @else { Выбрать хранителя }
              </button>
            } @else {
              <button type="button" class="gb-btn gb-primary" [disabled]="busy()" (click)="buy()">Купить за 1 ⭐</button>
              @if (awaitingPayment()) {
                <button type="button" class="gb-back" [disabled]="busy()" (click)="refresh()">Проверить оплату</button>
              }
            }
            @if (notice()) { <p role="status">{{ notice() }}</p> }
          </div>
        </section>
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
    .current-keeper { display: block; width: 100%; height: min(36dvh, 340px); object-fit: contain; }
    .description { margin: 0; }
    .offer { display: flex; align-items: center; gap: 12px; padding: 12px; text-align: left; }
    .offer img { width: 72px; height: 96px; object-fit: cover; border-radius: 8px; }
    .offer h2 { font: 700 18px/1.15 Georgia, serif; margin: 0; }
    .offer button { margin-top: 8px; }
    .twilight { filter: hue-rotate(65deg) saturate(.85); }
  `],
})
export class AvatarPage {
  private readonly profile = loadProfile();
  readonly playerName = this.profile?.name || 'Хранитель';
  readonly keeper = signal(keeperOf(this.profile));
  readonly offer = TWILIGHT_DRUID;
  readonly owned = signal(false);
  readonly busy = signal(false);
  readonly awaitingPayment = signal(false);
  readonly notice = signal('');

  ngOnInit(): void {
    if (this.webApp()?.initData) {
      void this.refresh(false);
    } else {
      document.querySelector('script[src*="telegram-web-app.js"]')?.addEventListener('load', () => {
        if (this.webApp()?.initData) void this.refresh(false);
      }, { once: true });
    }
  }

  equip(): void {
    if (!this.owned() || !this.profile) return;
    saveProfile({ ...this.profile, keeper: this.offer.code });
    this.keeper.set(this.offer);
  }

  async buy(): Promise<void> {
    if (this.busy()) return;
    const app = this.webApp();
    if (!app?.initData || typeof app.openInvoice !== 'function') {
      this.notice.set('Откройте игру из меню Garden Battle Bot в Telegram.');
      return;
    }
    this.busy.set(true);
    this.notice.set('Открываем счёт в Telegram…');
    try {
      const invoice = await this.request('invoice', app.initData);
      if (invoice.owned) {
        this.showOwned();
        return;
      }
      if (!invoice.invoiceUrl) throw new Error('Missing invoice URL');
      const { invoiceUrl } = invoice;
      const status = await new Promise<string>((resolve) => app.openInvoice(invoiceUrl, resolve));
      if (status === 'paid' || status === 'pending') {
        this.awaitingPayment.set(true);
        this.notice.set('Проверяем подтверждение Telegram…');
        for (let attempt = 0; attempt < 5; attempt++) {
          const purchase = await this.request('status', app.initData);
          if (purchase.owned) {
            this.showOwned();
            return;
          }
          await new Promise<void>((resolve) => window.setTimeout(resolve, 1200));
        }
        this.notice.set('Подтверждение ещё не получено. Проверьте оплату через несколько секунд.');
      } else if (status === 'cancelled') {
        this.notice.set('Оплата отменена.');
      } else {
        this.notice.set('Telegram не подтвердил оплату.');
      }
    } catch (error) {
      this.notice.set(this.errorText(error));
    } finally {
      this.busy.set(false);
    }
  }

  async refresh(showNotice = true): Promise<void> {
    const app = this.webApp();
    if (!app?.initData || this.busy()) return;
    this.busy.set(true);
    try {
      const purchase = await this.request('status', app.initData);
      if (purchase.owned) this.showOwned();
      else {
        this.owned.set(false);
        if (this.profile && this.keeper() === this.offer) {
          const fallback = keeperOf(null);
          saveProfile({ ...this.profile, keeper: fallback.code });
          this.keeper.set(fallback);
        }
        if (showNotice) this.notice.set('Подтверждение оплаты пока не получено.');
      }
    } catch (error) {
      if (showNotice) this.notice.set(this.errorText(error));
    } finally {
      this.busy.set(false);
    }
  }

  private showOwned(): void {
    this.owned.set(true);
    this.awaitingPayment.set(false);
    this.notice.set('Покупка подтверждена.');
  }

  private webApp(): TelegramWebApp | undefined {
    return (window as Window & { Telegram?: { WebApp?: TelegramWebApp } }).Telegram?.WebApp;
  }

  private async request(action: 'invoice' | 'status', initData: string): Promise<{ owned?: boolean; invoiceUrl?: string }> {
    const response = await fetch(`/api/stars/${action}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ initData }),
      signal: AbortSignal.timeout(16000),
    });
    if (response.status === 401) throw new Error('Откройте игру заново из меню Garden Battle Bot.');
    if (response.status === 409) throw new Error('Бот ещё не подключён к серверу подтверждения оплаты.');
    if (response.status === 503 || response.status === 404) throw new Error('Оплата в Garden Battle Bot ещё не настроена.');
    if (!response.ok) throw new Error('Не удалось связаться с сервером оплаты. Попробуйте ещё раз.');
    return response.json();
  }

  private errorText(error: unknown): string {
    if (error instanceof Error && /[А-Яа-яЁё]/.test(error.message)) return error.message;
    return 'Не удалось проверить оплату. Попробуйте ещё раз.';
  }
}
