import type { Request } from '#wallet/infrastructure';

export function createMockApi(initialCents = 12500): Request {
  let balance = initialCents;
  const receipts = new Map<string, { amount: string; response: unknown }>();
  const wallet = () => ({ wallet_id: 'demo-wallet', available_minor: String(balance), currency_code: 'USD', verification: 'verified' });
  return async (path, body) => {
    if (path === '/wallet') return wallet();
    if (path !== '/withdrawals' || typeof body !== 'object' || body === null) throw new Error('Invalid request');
    const data = body as Record<string, unknown>;
    if (data['wallet_id'] !== 'demo-wallet' || typeof data['reference'] !== 'string' || !data['reference']
      || typeof data['amount_minor'] !== 'string' || !/^\d+$/.test(data['amount_minor'])) throw new Error('Invalid withdrawal');
    const receipt = receipts.get(data['reference']);
    if (receipt) {
      if (receipt.amount !== data['amount_minor']) throw new Error('Idempotency reference mismatch');
      return receipt.response;
    }
    const cents = Number(data['amount_minor']);
    if (!Number.isSafeInteger(cents) || cents <= 0 || cents > balance) throw new Error('Withdrawal rejected');
    balance -= cents;
    const response = wallet();receipts.set(data['reference'], { amount: data['amount_minor'], response });return response;
  };
}
