# Documentation

These documents describe the design of Nick v1. The scope of v1 is in the [README](../README.md#scope-of-v1).

| Document                                                  | Covers                                                         |
| --------------------------------------------------------- | -------------------------------------------------------------- |
| [Architecture](ARCHITECTURE.md)                           | Package list, ADR index                                        |
| [Getting started](getting-started.md)                     | Wiring Nick into a fresh SvelteKit project                     |
| [Adding a project](adding-a-project.md)                   | Recipes for packages and apps, gates                           |
| [Conventions](CONVENTIONS.md)                             | Cross-package rules, storage adapters                          |
| [First-party domains](domains.md)                         | Site settings, pages, posts, menus, users                      |
| [Document store](document-store.md)                       | Typed collections, `createNick`, `DocumentRepository`, schemas |
| [Storage](storage.md)                                     | Tables, migrations, adapters                                   |
| [SvelteKit integration and SEO](sveltekit-integration.md) | `loadApp`, `<Seo>`, sitemap, robots, RSS                       |
| [Admin UI](admin-ui.md)                                   | Mounting                                                       |
| [Releasing](releasing.md)                                 | Cutting and publishing a release                               |

Architecture decision records are indexed in [ARCHITECTURE.md](ARCHITECTURE.md#architecture-decision-records).
