import '@angular/compiler';
import { Injector, runInInjectionContext } from '@angular/core';
import { WalletFacade, WALLET_GATEWAY } from '#wallet/domain';
import { WalletInfrastructure } from '#wallet/infrastructure';
import { BalanceComponent } from '#wallet/balance';
import { WithdrawComponent } from '#wallet/withdraw';
import { createMockApi } from './mock-api.js';

const injector = Injector.create({ providers: [
  { provide: WALLET_GATEWAY, useValue: new WalletInfrastructure(createMockApi()) }, WalletFacade,
] });
const balance = runInInjectionContext(injector, () => new BalanceComponent());
const withdraw = runInInjectionContext(injector, () => new WithdrawComponent());
const facade = injector.get(WalletFacade);
await balance.refresh();console.log('Loaded balance (cents):', facade.snapshot.wallet?.balanceCents);
await withdraw.submit('25.00');console.log('After withdrawal (cents):', facade.snapshot.wallet?.balanceCents);
await withdraw.submit('9999');console.log('Rejected:', withdraw.error());
injector.destroy();
