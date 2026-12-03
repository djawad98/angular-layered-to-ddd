export interface Wallet {
  readonly id: string;
  readonly balanceCents: number;
  readonly currency: 'USD';
  readonly verified: boolean;
}

export interface WalletGateway {
  load(): Promise<Wallet>;
  withdraw(walletId: string, cents: number, reference: string): Promise<Wallet>;
}

// Business rules stay independent of Angular, RxJS, and transport DTOs.
export function validateWithdrawal(wallet: Wallet, cents: number): void {
  if (!Number.isSafeInteger(cents) || cents <= 0) throw new Error('Amount must be positive whole cents');
  if (!wallet.verified) throw new Error('Wallet is not verified');
  if (cents > wallet.balanceCents) throw new Error('Insufficient balance');
}
