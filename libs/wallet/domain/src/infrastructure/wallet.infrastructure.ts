import type { Wallet, WalletGateway } from '../entities/wallet.js';
export type Request = (path: string, body?: unknown) => Promise<unknown>;

// Anti-corruption layer: validate unknown transport data before producing a domain object.
export function mapWallet(dto: unknown): Wallet {
  if (typeof dto !== 'object' || dto === null) throw new Error('Invalid wallet response');
  const data = dto as Record<string, unknown>;
  if (typeof data['wallet_id'] !== 'string' || !data['wallet_id'].trim()
    || typeof data['available_minor'] !== 'string' || !/^\d+$/.test(data['available_minor'])
    || !Number.isSafeInteger(Number(data['available_minor'])) || data['currency_code'] !== 'USD'
    || !['verified', 'pending'].includes(String(data['verification']))) throw new Error('Invalid wallet response');
  return Object.freeze({ id: data['wallet_id'], balanceCents: Number(data['available_minor']),
    currency: 'USD', verified: data['verification'] === 'verified' });
}

export class WalletInfrastructure implements WalletGateway {
  constructor(private readonly request: Request) {}
  async load(): Promise<Wallet> { return mapWallet(await this.request('/wallet')); }
  async withdraw(walletId: string, cents: number, reference: string): Promise<Wallet> {
    return mapWallet(await this.request('/withdrawals', {
      wallet_id: walletId, amount_minor: String(cents), reference,
    }));
  }
}
