// Session adapter for Super Metroid co-op kit.
// Manages party membership, ability gating, boss tracking, and player
// lifecycle for a cooperative exploration session on Zebes.
//
// This module contains original code for coordinating a cooperative
// multiplayer session. It does not contain or depend on decompiled game
// logic, assets, or proprietary data. Game-specific behavior is
// described by public documentation of the original Super Metroid SNES release.
import { readFileSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';


// Load controller configuration from launcher
function loadControllerConfig() {
  try {
    const __dirname = dirname(fileURLToPath(import.meta.url));
    const configPath = join(__dirname, '..', 'controller-config.json');
    if (existsSync(configPath)) {
      const content = readFileSync(configPath, 'utf8');
      return JSON.parse(content);
    }
  } catch (error) {
    console.warn('Could not load controller config:', error.message);
  }
  return null;
}



const MAX_PARTY_SIZE = 4;

const ABILITIES = [
  "missile", "bomb", "charge", "speed booster", "morph ball",
  "super missile", "ice beam", "wave beam", "spider ball", "power bomb"
];

const BOSSES = [
  "photon-soldier", "bomb-torpedo", "golden-four", "zebes",
  "ridley", "mother-brain"
];

/**
 * Creates a new cooperative session for Super Metroid.
 * @param {object} options
 * @param {number} [options.capacity=4] - Maximum simultaneous players.
 * @returns {Session} The session controller.
 */
export function createSession(options = {}) {

  // Load controller configuration
  const controllerConfig = loadControllerConfig();
  if (controllerConfig) {
    console.log('Loaded controller configuration:', controllerConfig.name);
  }
  const capacity = options.capacity ?? MAX_PARTY_SIZE;
  const players = new Map();
  const sharedAbilities = new Set();
  const defeatedBosses = new Set();
  let hostId = null;
  let state = "idle";
  let currentArea = "crash-site";

  function notify(event, data) {
    // Event hook for the game adapter layer to consume.
  }

  return {
    get state() { return state; },
    get hostId() { return hostId; },
    get playerCount() { return players.size; },
    get capacity() { return capacity; },
    get currentArea() { return currentArea; },

    /**
     * Start a new session with the given host.
     * @param {string} id - Unique player identifier for the host.
     * @returns {boolean} true if session started successfully.
     */
    start(id) {
      if (state !== "idle") return false;
      if (!id || typeof id !== "string") return false;
      state = "active";
      hostId = id;
      players.set(id, {
        id,
        joined: Date.now(),
        health: 99,
        energy: 99,
        missiles: 0,
        area: "crash-site",
        ready: false
      });
      notify("session-start", { hostId: id, capacity });
      return true;
    },

    /**
     * End the current session.
     * @returns {boolean} true if session was active.
     */
    end() {
      if (state !== "active") return false;
      state = "ended";
      players.clear();
      sharedAbilities.clear();
      defeatedBosses.clear();
      hostId = null;
      currentArea = "crash-site";
      notify("session-end", {});
      return true;
    },

    /**
     * A player joins the session.
     * @param {string} id - Unique player identifier.
     * @param {string} [name] - Display name.
     * @returns {object} Result with success flag and current player list.
     */
    join(id, name) {
      if (state !== "active") return { success: false, reason: "no-session" };
      if (!id || typeof id !== "string") return { success: false, reason: "invalid-id" };
      if (players.has(id)) return { success: false, reason: "already-joined" };
      if (players.size >= capacity) return { success: false, reason: "party-full" };
      players.set(id, {
        id,
        name: name || `Samus ${players.size + 1}`,
        joined: Date.now(),
        health: 99,
        energy: 99,
        missiles: 0,
        area: "crash-site",
        ready: false
      });
      notify("player-join", { id, name, count: players.size });
      return { success: true, players: this.members() };
    },

    /**
     * A player leaves the session.
     * @param {string} id - Unique player identifier.
     * @returns {object} Result with success flag and updated player list.
     */
    leave(id) {
      if (state !== "active") return { success: false, reason: "no-session" };
      if (!players.has(id)) return { success: false, reason: "not-joined" };
      players.delete(id);
      if (hostId === id) {
        hostId = players.size > 0 ? [...players.keys()][0] : null;
        if (hostId) notify("host-migration", { newHostId: hostId });
      }
      notify("player-leave", { id, count: players.size });
      return { success: true, players: this.members() };
    },

    /**
     * A player reconnects after a disconnect.
     * @param {string} id - Unique player identifier.
     * @param {string} [name] - Display name.
     * @returns {object} Result with success flag and recovered state.
     */
    reconnect(id, name) {
      if (state !== "active") return { success: false, reason: "no-session" };
      if (players.has(id)) {
        const player = players.get(id);
        player.reconnected = true;
        player.reconnectTime = Date.now();
        notify("player-reconnect", { id });
        return { success: true, recovered: true, health: player.health, area: player.area };
      }
      return this.join(id, name);
    },

    /**
     * Unlock a shared ability for the entire party.
     * @param {string} ability - Ability name (missile, bomb, charge, etc.).
     * @returns {object} Result with success and current ability list.
     */
    unlockAbility(ability) {
      if (state !== "active") return { success: false, reason: "no-session" };
      if (!ABILITIES.includes(ability)) return { success: false, reason: "invalid-ability" };
      if (sharedAbilities.has(ability)) return { success: false, reason: "already-unlocked" };
      sharedAbilities.add(ability);
      notify("ability-unlocked", { ability, total: sharedAbilities.size });
      return { success: true, abilities: this.getAbilities() };
    },

    /**
     * Check if a specific ability is unlocked.
     * @param {string} ability - Ability name.
     * @returns {boolean} true if unlocked.
     */
    hasAbility(ability) {
      return sharedAbilities.has(ability);
    },

    /**
     * Get all unlocked abilities.
     * @returns {Array} Sorted array of ability names.
     */
    getAbilities() {
      return [...sharedAbilities].sort();
    },

    /**
     * Record a boss defeat.
     * @param {string} boss - Boss identifier (photon-soldier, ridley, etc.).
     * @returns {object} Result with success and current boss list.
     */
    defeatBoss(boss) {
      if (state !== "active") return { success: false, reason: "no-session" };
      if (!BOSSES.includes(boss)) return { success: false, reason: "invalid-boss" };
      if (defeatedBosses.has(boss)) return { success: false, reason: "already-defeated" };
      defeatedBosses.add(boss);
      notify("boss-defeated", { boss, total: defeatedBosses.size });
      return { success: true, bosses: this.getDefeatedBosses() };
    },

    /**
     * Get all defeated bosses.
     * @returns {Array} Sorted array of boss identifiers.
     */
    getDefeatedBosses() {
      return [...defeatedBosses].sort();
    },

    /**
     * Record player damage.
     * @param {string} playerId - The player who took damage.
     * @param {number} amount - Damage amount.
     * @returns {object} Result with health remaining and death flag.
     */
    takeDamage(playerId, amount) {
      if (state !== "active") return { success: false, reason: "no-session" };
      if (!players.has(playerId)) return { success: false, reason: "not-joined" };
      if (typeof amount !== "number" || amount < 0) return { success: false, reason: "invalid-damage" };
      const player = players.get(playerId);
      player.health = Math.max(0, player.health - amount);
      const dead = player.health <= 0;
      notify("player-damage", { playerId, health: player.health, dead });
      return { success: true, health: player.health, dead };
    },

    /**
     * Heal a player.
     * @param {string} playerId - The player to heal.
     * @param {number} amount - Heal amount.
     * @returns {object} Result with new health.
     */
    heal(playerId, amount) {
      if (state !== "active") return { success: false, reason: "no-session" };
      if (!players.has(playerId)) return { success: false, reason: "not-joined" };
      if (typeof amount !== "number" || amount < 0) return { success: false, reason: "invalid-heal" };
      const player = players.get(playerId);
      player.health = Math.min(99, player.health + amount);
      notify("player-heal", { playerId, health: player.health });
      return { success: true, health: player.health };
    },

    /**
     * Move a player to a new area.
     * @param {string} playerId - The player.
     * @param {string} area - Area identifier.
     * @returns {object} Result with success and new area.
     */
    moveToArea(playerId, area) {
      if (state !== "active") return { success: false, reason: "no-session" };
      if (!players.has(playerId)) return { success: false, reason: "not-joined" };
      if (!area || typeof area !== "string") return { success: false, reason: "invalid-area" };
      const player = players.get(playerId);
      player.area = area;
      currentArea = area;
      notify("player-move", { playerId, area });
      return { success: true, area };
    },

    /**
     * Mark a player as ready for the next phase.
     * @param {string} id - Player identifier.
     * @returns {boolean} true if all players are now ready.
     */
    setReady(id) {
      if (!players.has(id)) return false;
      players.get(id).ready = true;
      return [...players.values()].every(p => p.ready);
    },

    /**
     * Reset ready state for all players.
     */
    resetReady() {
      for (const player of players.values()) {
        player.ready = false;
      }
    },

    /**
     * List all current members.
     * @returns {Array} Array of player summary objects.
     */
    members() {
      return [...players.values()].map(p => ({
        id: p.id,
        name: p.name,
        health: p.health,
        area: p.area,
        ready: p.ready,
        isHost: p.id === hostId
      }));
    },
    getControllerAssignment(playerId) {
      if (!controllerConfig) return null;
      const playerIndex = [...players.keys()].indexOf(playerId);
      if (playerIndex === -1) return null;
      
      const assignment = controllerConfig.players?.[playerIndex];
      if (!assignment) return null;
      
      return {
        player: assignment.player,
        controllerId: assignment.controller_id,
        controllerName: assignment.controller_name,
        keyboardMapping: assignment.keyboard_mapping
      };
    },

    getAllControllerAssignments() {
      if (!controllerConfig) return [];
      return controllerConfig.players?.map(assignment => ({
        player: assignment.player,
        controllerId: assignment.controller_id,
        controllerName: assignment.controller_name,
        keyboardMapping: assignment.keyboard_mapping
      })) || [];
    }

  };
}