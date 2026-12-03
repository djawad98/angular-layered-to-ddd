import '@angular/compiler';
import test from 'node:test';
import assert from 'node:assert/strict';
import { Injector, runInInjectionContext } from '@angular/core';
import { cpSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { resolve } from 'node:path';
import { WalletFacade, WALLET_GATEWAY, validateWithdrawal } from '#wallet/domain';
import { WalletInfrastructure, mapWallet } from '#wallet/infrastructure';
import { BalanceComponent } from '#wallet/balance';
import { WithdrawComponent, parseUsd } from '#wallet/withdraw';
import { createMockApi } from '../dist/apps/demo/src/mock-api.js';
import { LayeredWalletScreen } from '../dist/libs/legacy/wallet/src/layered-wallet.js';
import { checkBoundaries } from '../scripts/check-boundaries.mjs';

function setup(request=createMockApi()){
 const injector=Injector.create({providers:[{provide:WALLET_GATEWAY,useValue:new WalletInfrastructure(request)},WalletFacade]});
 return {injector,facade:injector.get(WalletFacade),balance:runInInjectionContext(injector,()=>new BalanceComponent()),withdraw:runInInjectionContext(injector,()=>new WithdrawComponent())};
}
const dto={wallet_id:'demo-wallet',available_minor:'12500',currency_code:'USD',verification:'verified'};
test('legacy and refactored organization retain the same withdrawal outcome',async()=>{
 const before=new LayeredWalletScreen(createMockApi());assert.equal(await before.withdraw(25),'$100.00');
 const {injector,facade}=setup();try{await facade.load();await facade.withdraw(2500);assert.equal(facade.snapshot.wallet.balanceCents,10000)}finally{injector.destroy()}
});
test('API anti-corruption layer creates immutable domain objects',()=>{
 const wallet=mapWallet(dto);assert.deepEqual(wallet,{id:'demo-wallet',balanceCents:12500,currency:'USD',verified:true});
 assert.ok(Object.isFrozen(wallet));assert.throws(()=>{wallet.balanceCents=1},TypeError);
 for(const invalid of [null,{}, {...dto,available_minor:'NaN'},{...dto,available_minor:'1.25'},{...dto,available_minor:'9007199254740992'},{...dto,currency_code:'EUR'},{...dto,verification:'unknown'}])assert.throws(()=>mapWallet(invalid));
});
test('money parsing uses exact cents and rejects malformed input',()=>{
 assert.equal(parseUsd('0.29'),29);assert.equal(parseUsd('25.00'),2500);
 for(const invalid of ['0','-1','1.001','Infinity','1e3','90071992547410',''])assert.throws(()=>parseUsd(invalid));
});
test('domain rules reject invalid, unverified, and insufficient withdrawals',()=>{
 const wallet=mapWallet(dto);
 for(const amount of [0,-1,NaN,Infinity,1.2,12501])assert.throws(()=>validateWithdrawal(wallet,amount));
 assert.throws(()=>validateWithdrawal({...wallet,verified:false},1));
 assert.equal(wallet.balanceCents,12500);
});
test('both Angular features use one facade and publish updated state',async()=>{
 const {injector,facade,balance,withdraw}=setup();const values=[];const subscription=facade.state$.subscribe(value=>values.push(value));
 try{
  await balance.refresh();assert.equal(facade.snapshot.wallet.balanceCents,12500);
  await withdraw.submit('25.00');assert.equal(facade.snapshot.wallet.balanceCents,10000);assert.equal(withdraw.error(),'');
  await withdraw.submit('999');assert.equal(withdraw.error(),'Insufficient balance');assert.equal(facade.snapshot.wallet.balanceCents,10000);
  assert.ok(values.some(state=>state.busy));assert.equal(facade.snapshot.busy,false);
 }finally{subscription.unsubscribe();injector.destroy()}
});
test('API failure preserves last confirmed balance and exposes error',async()=>{
 const request=createMockApi();const {injector,facade}=setup((path,body)=>path==='/withdrawals'?Promise.reject(new Error('Offline')):request(path,body));
 try{await facade.load();await assert.rejects(facade.withdraw(100),/Offline/);assert.equal(facade.snapshot.wallet.balanceCents,12500);assert.equal(facade.snapshot.error,'Offline');assert.equal(facade.snapshot.busy,false)}finally{injector.destroy()}
});
test('malformed server response does not replace confirmed state',async()=>{
 const {injector,facade}=setup(async path=>path==='/wallet'?dto:{...dto,available_minor:'broken'});
 try{await facade.load();await assert.rejects(facade.withdraw(100),/Invalid wallet/);assert.equal(facade.snapshot.wallet.balanceCents,12500)}finally{injector.destroy()}
});
test('parallel submissions cannot debit twice',async()=>{
 const {injector,facade}=setup();try{await facade.load();const result=await Promise.allSettled([facade.withdraw(100),facade.withdraw(100)]);assert.equal(result.filter(item=>item.status==='fulfilled').length,1);assert.equal(facade.snapshot.wallet.balanceCents,12400)}finally{injector.destroy()}
});
test('mock API retries the same reference without double debit',async()=>{
 const request=createMockApi();const body={wallet_id:'demo-wallet',amount_minor:'100',reference:'same-request'};
 const first=await request('/withdrawals',body);assert.deepEqual(await request('/withdrawals',body),first);
 assert.equal((await request('/wallet')).available_minor,'12400');
 await assert.rejects(request('/withdrawals',{...body,amount_minor:'200'}),/reference/);
});
test('boundary check rejects feature-to-infrastructure and entity-to-Angular imports',()=>{
 const root=process.cwd();assert.deepEqual(checkBoundaries(root),[]);
 const temp=mkdtempSync(resolve(tmpdir(),'ddd-boundaries-'));
 try{
  for(const directory of ['apps','libs'])cpSync(resolve(root,directory),resolve(temp,directory),{recursive:true});
  cpSync(resolve(root,'tsconfig.json'),resolve(temp,'tsconfig.json'));
  writeFileSync(resolve(temp,'libs/wallet/feature-balance/src/illegal.ts'),"import { WalletInfrastructure } from '#wallet/infrastructure';\n");
  writeFileSync(resolve(temp,'libs/wallet/domain/src/entities/illegal.ts'),"import { inject } from '@angular/core';\n");
  const errors=checkBoundaries(temp);assert.ok(errors.some(error=>error.includes('feature must use')));assert.ok(errors.some(error=>error.includes('entities cannot')));
 }finally{rmSync(temp,{recursive:true,force:true})}
});
