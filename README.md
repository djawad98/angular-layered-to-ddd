# From Layered Architecture to Domain-Driven Design

A small Angular/Nx reconstruction of the architecture refactor. In this repo we consider a crypto exchange app that has a wallet management feature.

Based on Manfred Steyer’s [Implementing your Strategic Design with Angular and Nx](https://www.angulararchitects.io/blog/sustainable-angular-architectures-2/).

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
  subgraph Wallet["libs/wallet · scope:wallet"]
    Balance["feature-balance · type:feature"] --> Facade[Application facade]
    Withdraw["feature-withdraw · type:feature"] --> Facade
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

## How this maps to the article

The article groups libraries by business domain, gives each library a public API, and restricts dependencies using both **scope** and **type** tags.

| Article concept | This demo |
| --- | --- |
| Applications in `apps`, domain libraries in `libs` | `apps/demo` composes libraries under `libs/wallet` |
| `feature` libraries implement use cases | `feature-balance` and `feature-withdraw` contain standalone Angular components |
| Domain logic and data access can be consolidated | `domain` contains separate application, entity, and infrastructure folders |
| Public APIs hide implementation details | Features import `#wallet/domain`; only the composition root imports `#wallet/infrastructure` |
| Scope/type constraints limit dependencies | Nx `project.json` files tag libraries `scope:wallet` and `type:feature` or `type:domain` |

[`check-boundaries.mjs`](scripts/check-boundaries.mjs) enforces these tags and internal dependency rules with a custom TypeScript import check. This small workspace does **not** configure Nx’s ESLint boundary rule. The article’s shell, UI, utility, and cross-domain API libraries are omitted because two wallet features do not need them. A second domain would need an explicit public API and access policy before cross-domain imports are allowed.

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

Reference: [Implementing your Strategic Design with Angular and Nx](https://www.angulararchitects.io/blog/sustainable-angular-architectures-2/). Its examples use older Nx tooling; run this repo with the commands above.
