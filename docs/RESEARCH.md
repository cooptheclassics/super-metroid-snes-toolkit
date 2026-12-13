# RESEARCH

## Revision

Super Metroid, Nintendo Entertainment System (SNES), USA release v1.0. The session adapter in this kit is platform-independent and does not depend on a specific emulator or recompilation target. The original game is a single-player action-adventure platformer. This kit extends the concept to 2-4 player cooperative exploration over a network session.

## Method

The session adapter was designed as an original coordination layer for cooperative multiplayer. It manages party membership, shared ability gating, boss defeat tracking, health management, and area progression using synthetic data only. No reverse engineering of the game binary was performed for this kit. The design is based on publicly available documentation of the original Super Metroid SNES release and its exploration structure. All test data is invented.

## Observations

Super Metroid features a non-linear exploration structure on the planet Zebes. Players discover ability upgrades (missiles, bombs, beams, morph ball, speed booster) that gate access to later areas. Boss encounters are optional in some cases but required for progression. This kit models shared ability unlocking (any player finding an ability unlocks it for all) and party-wide boss tracking. Each player maintains independent health. The session adapter tracks per-player health, area position, and ready state. Confidence is high for the session coordination logic because it is fully testable in isolation. Confidence is moderate for integration with a specific emulator or PC port, which requires manual testing with real players.

## Provenance

All code in src/ and tests/ is original work created for this kit. No decompiled game logic, assembly, memory contents, byte sequences, or proprietary assets were used. The Super Metroid decompilation (snesrev/sm) is referenced for architectural context only; no code was copied from it. The kit is licensed under 0BSD. AI assistance was used for scaffolding and test generation, with all output reviewed and verified by the contributor.