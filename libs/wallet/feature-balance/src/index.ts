import { Component, inject } from '@angular/core';
import { AsyncPipe, CurrencyPipe } from '@angular/common';
import { WalletFacade } from '#wallet/domain';

@Component({
  selector: 'demo-wallet-balance', standalone: true, imports: [AsyncPipe, CurrencyPipe],
  template: `@if (facade.state$ | async; as state) {
    <section aria-label="Wallet balance">
      <h2>Balance</h2>
      @if (state.wallet) { <p>{{ state.wallet.balanceCents / 100 | currency:'USD' }}</p> }
      <button type="button" (click)="refresh()" [disabled]="state.busy">Refresh balance</button>
      @if (state.error) { <p role="alert">{{ state.error }}</p> }
    </section>
  }`,
})
export class BalanceComponent {
  readonly facade = inject(WalletFacade);
  async refresh(): Promise<void> {
    try { await this.facade.load(); } catch { /* Facade exposes failure to the template. */ }
  }
}
