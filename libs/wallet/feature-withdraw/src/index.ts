import { Component, inject, signal } from '@angular/core';
import { AsyncPipe } from '@angular/common';
import { WalletFacade } from '#wallet/domain';

export function parseUsd(value: string): number {
  if (!/^\d+(\.\d{1,2})?$/.test(value.trim())) throw new Error('Enter dollars with at most two decimal places');
  const [dollars, fraction = ''] = value.trim().split('.');
  const cents = BigInt(dollars!) * 100n + BigInt(fraction.padEnd(2, '0'));
  if (cents <= 0n || cents > BigInt(Number.MAX_SAFE_INTEGER)) throw new Error('Amount is out of range');
  return Number(cents);
}

@Component({
  selector: 'demo-wallet-withdraw', standalone: true, imports: [AsyncPipe],
  template: `@if (facade.state$ | async; as state) {
    <form (submit)="$event.preventDefault(); submit(amount.value)">
      <label for="withdraw-amount">Withdraw USD</label>
      <input #amount id="withdraw-amount" type="number" min="0.01" step="0.01" required [disabled]="state.busy" />
      <button type="submit" [disabled]="state.busy || !state.wallet">Withdraw</button>
      @if (error()) { <p role="alert">{{ error() }}</p> }
    </form>
  }`,
})
export class WithdrawComponent {
  readonly facade = inject(WalletFacade);
  readonly error = signal('');
  async submit(value: string): Promise<void> {
    this.error.set('');
    try { await this.facade.withdraw(parseUsd(value)); }
    catch (error) { this.error.set(error instanceof Error ? error.message : 'Withdrawal failed'); }
  }
}
