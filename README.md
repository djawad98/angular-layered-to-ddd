# From Layered Architecture to Domain-Driven Design

A small Angular/Nx reconstruction of the architecture refactor in my portfolio. Two wallet features—**balance** and **withdrawal**—show how to stop API details and business rules spreading through screens. Original demo code; no company source or production APIs.

## Before: horizontal folders

[`LayeredWalletScreen`](libs/legacy/wallet/src/layered-wallet.ts) is a compact, runnable example of the old organization. A screen-facing service reads transport fields, checks withdrawal rules, submits requests, and formats the result.

```mermaid
flowchart LR
  Screen[Wallet screen] --> Service[Shared service]
  Service --> Rules[Withdrawal rules]
  Service --> API[API requests]
  Service --> Format[DTO parsing and formatting]
```

## After: one wallet boundary

Layers still exist, but live **inside the domain**. Features consume its public facade API; they cannot import infrastructure. The composition root selects the gateway implementation.

```mermaid
flowchart LR
  subgraph Wallet[Wallet bounded context]
    Balance[Balance feature] --> Facade[Application facade]
    Withdraw[Withdrawal feature] --> Facade
    Facade --> Rules[Immutable entities and rules]
    Facade --> Port[Gateway port]
    Infra[Infrastructure and DTO mapper] -. implements .-> Port
  end
  App[Composition root] -. wires .-> Infra
  Infra --> API[Mock API]
```

- **Application:** Angular DI and RxJS state coordinate loading, errors, and submissions.
- **Entities:** framework-free, immutable wallet values and withdrawal rules use integer cents.
- **Infrastructure:** validates unknown API responses and maps transport fields into domain objects—the anti-corruption layer.
- **Features:** standalone Angular balance/withdrawal components contain presentation concerns. Decimal input is parsed without floating-point multiplication.

## Run

Node 22.12+ or Node 24; npm.

```sh
npm ci
npm run check
npm run demo
```

`check` runs through Nx, compiles Angular templates, tests behavior, and enforces dependency rules using Nx project tags. Negative tests prove that feature-to-infrastructure and entity-to-Angular imports fail. `demo` exercises both feature classes through Angular DI: **12500 → 10000 cents**, then rejects an excessive withdrawal.

No website setup is required. The CLI and components use the same facade; a host Angular app would mount `BalanceComponent` and `WithdrawComponent` with the providers in [`main.ts`](apps/demo/src/main.ts).

## Migration path

1. Introduce a facade in front of existing screens.
2. Move wallet rules and DTO mapping behind that API.
3. Move features into wallet-scoped libraries and enforce access rules.

The mock API confirms balances and deduplicates request references. Failures preserve confirmed state; overlapping submissions are rejected. Authentication, persistence, and real payment processing are outside this demo.

Inspired by [Sustainable Angular Architectures with Tactical DDD and MonoRepos?](https://dev.to/angular/sustainable-angular-architectures-with-tactical-ddd-and-monorepos-c61), especially its facade/application, entity, and infrastructure split.
