import { inject, Injectable, InjectionToken } from '@angular/core';
import { BehaviorSubject } from 'rxjs';
import { validateWithdrawal, type Wallet, type WalletGateway } from '../entities/wallet.js';

export const WALLET_GATEWAY = new InjectionToken<WalletGateway>('WALLET_GATEWAY');
export interface WalletState {
  readonly wallet: Wallet | null;
  readonly busy: boolean;
  readonly error: string | null;
}

@Injectable()
export class WalletFacade {
  private readonly gateway = inject(WALLET_GATEWAY);
  private readonly state = new BehaviorSubject<WalletState>({ wallet: null, busy: false, error: null });
  readonly state$ = this.state.asObservable();
  get snapshot(): WalletState { return this.state.value; }

  async load(): Promise<void> { await this.run(() => this.gateway.load()); }

  async withdraw(cents: number): Promise<void> {
    const wallet = this.snapshot.wallet;
    if (!wallet) throw new Error('Load the wallet first');
    validateWithdrawal(wallet, cents);
    await this.run(async () => {
      const updated = await this.gateway.withdraw(wallet.id, cents, crypto.randomUUID());
      if (updated.id !== wallet.id || updated.currency !== wallet.currency) throw new Error('Unexpected wallet response');
      return updated;
    });
  }

  private async run(operation: () => Promise<Wallet>): Promise<void> {
    if (this.snapshot.busy) throw new Error('Wallet operation already in progress');
    const previous = this.snapshot.wallet;
    this.state.next({ wallet: previous, busy: true, error: null });
    try {
      this.state.next({ wallet: await operation(), busy: false, error: null });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Wallet operation failed';
      this.state.next({ wallet: previous, busy: false, error: message });
      throw error;
    }
  }
}
