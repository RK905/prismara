# Prismara

Browser voxel MMO inspired by MapleStory 2’s feel: cube terrain, anime-style characters, SP/EP action combat, housing, and social play — original IP only.

## Stack

- **Client:** Vite + React + Three.js
- **Server:** Node + Colyseus (authoritative) + Express auth
- **Shared:** TypeScript combat/items/maps
- **DB:** SQLite (dev) via Prisma

## Quick start

```bash
pnpm install
pnpm --filter @prismara/server db:push
pnpm dev
```

- Client: http://localhost:5173
- Server: http://localhost:2567

## Phase 1 loop

Login → create character (Bladewarden / Embermage / Pathfinder) → Solhaven → Sunveil Meadows combat → loot → housing → chat → Hollow Prism dungeon.

## Later phases

Phase 3 (guilds, crafting, music, assistants, moderated outfits) and Phase 4 (raid, enchants, channels, multi-process, WebGPU) are scoped in [docs/phase-3-4.md](docs/phase-3-4.md).
