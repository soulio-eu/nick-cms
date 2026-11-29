# 0004. Two composition roots

Status: Accepted

## Context

Svelte context does not reach `load` functions, and the store (the D1 binding, for example) exists only on the server. A component cannot await a repository during SSR, and in the browser it has no store to call. Nick is a library ([ADR 0005](0005-library-not-framework.md)), so its use should be explicit in consumer code and independent of one deployment target.

## Decision

| Root      | Where                                            | Scope                                      | Holds                                                          |
| --------- | ------------------------------------------------ | ------------------------------------------ | -------------------------------------------------------------- |
| Server    | `createNick()` from `core`, in a consumer module | One per module instance                    | Store or store function, registered collections                |
| Component | `<NickApp>` in a layout                          | One per component tree, via Svelte context | Loaded read models (settings, menus), SEO context, BFF clients |

- `store` is a `Store` or a function returning one, sync or async. A function is called once per operation and its result is not kept between operations, so a store may be request-scoped.
- `createNick` and its repositories take no `RequestEvent`. Nick ships no `handle` and sets nothing on `locals`.
- Library handlers that need the server root take it as an option, e.g. `createAdmin({ nick, authorize })`.
- Repositories are never placed in Svelte context.
- Components read data that `load` already fetched. For anything else they call a BFF client, which calls a `+server.ts` endpoint the consumer mounts with the library's handler.

## Consequences

- ✅ Every use of Nick is an explicit import and call.
- ✅ No global type augmentation, no hook ordering, nothing specific to one platform.
- ⚠️ Getting the store, per request where needed, is the consumer's code.
- ⚠️ Reads beyond the loaded read models need a BFF client and an endpoint.
