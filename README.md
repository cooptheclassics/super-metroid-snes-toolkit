# Super Metroid Co-op Kit

## Overview

A cooperative multiplayer kit for Super Metroid (SNES, USA v1.0) that enables 2 to 4 players to explore the planet Zebes together. The kit provides an original session adapter for coordinating party membership, shared ability unlocking, boss defeat tracking, health management, and area progression across a cooperative exploration session.

## Requirements

- Super Metroid USA v1.0 ROM (player-owned, not included)
- A SNES emulator or recontracted PC port with multiplayer support (such as higan/SNES9x+, bsnes, or a matching decompilation build)
- Node.js 24.10 or later for running tests and kit checks
- A Windows, Linux, or macOS machine capable of running the emulator or port
- A local network or VPN for multiplayer sessions, or port forwarding for internet play

## Setup

1. Clone this repository and navigate into the kit directory.
2. Install Node.js 24.10 or later if not already present.
3. Run `node --test` to verify the session adapter tests pass.
4. Run `node tools/check-kit.mjs` to validate the kit structure.
5. Install your chosen SNES emulator or PC port separately following its own documentation. This kit provides the session coordination layer, not the game engine itself.
6. Place your own Super Metroid USA v1.0 ROM in the emulator game folder as instructed by that project.

## Play

1. One player starts a host session. The session adapter assigns them as host.
2. Other players join using the host address and session credentials.
3. Up to 4 players can be in a party at once. Each player controls a Samus exploring Zebes.
4. Abilities (missile, bomb, charge, speed booster, morph ball, etc.) are unlocked for the entire party. When any player finds an ability, it becomes available to all.
5. Bosses (Ridley, Mother Brain, etc.) are tracked as a party. Once defeated, they stay defeated for the session.
6. Each player has independent health. Damage reduces health; health reaches zero when fully depleted.
7. Players can move between areas independently. The current area is tracked for coordination.
8. When all players are ready, the host can advance the party to the next phase.
9. If the host disconnects, the first remaining player is automatically promoted to host.
10. Players who disconnect and reconnect retain their health and area position.

## Troubleshooting

- If a player cannot join, verify the session is active and the party has not reached its capacity of 4.
- If an ability cannot be unlocked, confirm the ability name is one of the supported types.
- If health tracking seems wrong, verify damage amounts are positive numbers and healing does not exceed 99.
- If tests fail, confirm you are running Node.js 24.10 or later with `node --version`.
- For emulator-specific issues, consult your emulator's documentation and community.