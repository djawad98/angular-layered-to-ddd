// Runnable "before" sketch: API DTOs and wallet rules leak into a presentation service.
// Repeated in each screen as more features are added to horizontal services/models folders.
interface WalletDto { wallet_id: string; available_minor: string; verification: string }
export class LayeredWalletScreen {
  constructor(private readonly request: (path: string, body?: unknown) => Promise<WalletDto>) {}
  async withdraw(dollars: number) {
    const dto = await this.request('/wallet');
    const cents = Math.round(dollars * 100);
    if (!Number.isFinite(dollars) || !Number.isSafeInteger(cents) || cents <= 0) throw new Error('Invalid amount');
    if (dto.verification !== 'verified' || cents > Number(dto.available_minor)) throw new Error('Cannot withdraw');
    const response = await this.request('/withdrawals', {
      wallet_id: dto.wallet_id, amount_minor: String(cents), reference: crypto.randomUUID(),
    });
    return `$${(Number(response.available_minor) / 100).toFixed(2)}`;
  }
}
