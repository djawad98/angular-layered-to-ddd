# From Layered Architecture to Domain-Driven Design

A small Angular/Nx reconstruction of the architecture refactor. In this repo we consider a crypto exchange app that has a wallet management feature.

## Before: Too many Layers

Architecture consist of many layers from Api layer through UI layer. In some features some layers would just hand over the data with no changes but, developer has to implement them. This increases time to deliver of product and also boilerplate code. 

```mermaid
flowchart TB
  Screen[Wallet screen Page] --> ServiceUI[UI Service]
  ServiceUI --> adapter[Adapter Service]
  adapter --> cache[Cache service]
  cache --> Format[DTO parsing and formatting]
  Format --> API[API Service]
```

## After: one boundary/domain per feature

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
