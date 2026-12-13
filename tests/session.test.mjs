// Synthetic regression tests for the Super Metroid co-op session adapter.
// Uses invented data only. No game assets, ROM data, or proprietary content.
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { createSession } from '../src/session.mjs';

describe('session lifecycle', () => {
  test('start creates an active session with a host', () => {
    const session = createSession();
    assert.equal(session.state, 'idle');
    assert.ok(session.start('host-1'));
    assert.equal(session.state, 'active');
    assert.equal(session.hostId, 'host-1');
    assert.equal(session.playerCount, 1);
  });

  test('start fails if session is already active', () => {
    const session = createSession();
    session.start('host-1');
    assert.ok(!session.start('host-2'));
  });

  test('start fails with invalid id', () => {
    const session = createSession();
    assert.ok(!session.start(''));
    assert.ok(!session.start(null));
  });

  test('end terminates the session', () => {
    const session = createSession();
    session.start('host-1');
    assert.ok(session.end());
    assert.equal(session.state, 'ended');
    assert.equal(session.playerCount, 0);
  });

  test('end fails if no active session', () => {
    const session = createSession();
    assert.ok(!session.end());
  });
});

describe('player join and leave', () => {
  test('two players can join a session', () => {
    const session = createSession();
    session.start('host-1');
    const result = session.join('guest-1', 'Samus B');
    assert.ok(result.success);
    assert.equal(session.playerCount, 2);
  });

  test('duplicate join is rejected', () => {
    const session = createSession();
    session.start('host-1');
    session.join('guest-1');
    const result = session.join('guest-1');
    assert.ok(!result.success);
    assert.equal(result.reason, 'already-joined');
  });

  test('join fails when party is full', () => {
    const session = createSession({ capacity: 2 });
    session.start('host-1');
    session.join('guest-1');
    const result = session.join('guest-2');
    assert.ok(!result.success);
    assert.equal(result.reason, 'party-full');
  });

  test('player can leave and slot is freed', () => {
    const session = createSession({ capacity: 2 });
    session.start('host-1');
    session.join('guest-1');
    assert.ok(session.leave('guest-1'));
    assert.equal(session.playerCount, 1);
    const result = session.join('guest-2');
    assert.ok(result.success);
  });

  test('leave fails for non-member', () => {
    const session = createSession();
    session.start('host-1');
    const result = session.leave('nobody');
    assert.ok(!result.success);
    assert.equal(result.reason, 'not-joined');
  });

  test('join fails without active session', () => {
    const session = createSession();
    const result = session.join('guest-1');
    assert.ok(!result.success);
    assert.equal(result.reason, 'no-session');
  });
});

describe('host migration', () => {
  test('host leaves and first player becomes host', () => {
    const session = createSession();
    session.start('host-1');
    session.join('guest-1');
    session.join('guest-2');
    session.leave('host-1');
    assert.equal(session.hostId, 'guest-1');
  });

  test('host migration when last player leaves', () => {
    const session = createSession();
    session.start('host-1');
    session.leave('host-1');
    assert.equal(session.hostId, null);
    assert.equal(session.playerCount, 0);
  });
});

describe('ability gating', () => {
  test('unlock a valid ability', () => {
    const session = createSession();
    session.start('host-1');
    const result = session.unlockAbility('missile');
    assert.ok(result.success);
    assert.ok(session.hasAbility('missile'));
  });

  test('invalid ability is rejected', () => {
    const session = createSession();
    session.start('host-1');
    const result = session.unlockAbility('gravity-suit');
    assert.ok(!result.success);
    assert.equal(result.reason, 'invalid-ability');
  });

  test('duplicate ability is rejected', () => {
    const session = createSession();
    session.start('host-1');
    session.unlockAbility('missile');
    const result = session.unlockAbility('missile');
    assert.ok(!result.success);
    assert.equal(result.reason, 'already-unlocked');
  });

  test('all valid abilities can be unlocked', () => {
    const session = createSession();
    session.start('host-1');
    const abilities = ['missile', 'bomb', 'charge', 'speed booster', 'morph ball',
      'super missile', 'ice beam', 'wave beam', 'spider ball', 'power bomb'];
    for (const a of abilities) {
      const result = session.unlockAbility(a);
      assert.ok(result.success, `Failed to unlock ${a}`);
    }
    assert.equal(session.getAbilities().length, 10);
  });

  test('ability list is sorted', () => {
    const session = createSession();
    session.start('host-1');
    session.unlockAbility('wave beam');
    session.unlockAbility('missile');
    session.unlockAbility('charge');
    const abilities = session.getAbilities();
    assert.deepEqual(abilities, ['charge', 'missile', 'wave beam']);
  });

  test('ability unlock fails without active session', () => {
    const session = createSession();
    const result = session.unlockAbility('missile');
    assert.ok(!result.success);
    assert.equal(result.reason, 'no-session');
  });
});

describe('boss tracking', () => {
  test('record a boss defeat', () => {
    const session = createSession();
    session.start('host-1');
    const result = session.defeatBoss('ridley');
    assert.ok(result.success);
    assert.ok(session.getDefeatedBosses().includes('ridley'));
  });

  test('invalid boss is rejected', () => {
    const session = createSession();
    session.start('host-1');
    const result = session.defeatBoss('bowser');
    assert.ok(!result.success);
    assert.equal(result.reason, 'invalid-boss');
  });

  test('duplicate boss defeat is rejected', () => {
    const session = createSession();
    session.start('host-1');
    session.defeatBoss('ridley');
    const result = session.defeatBoss('ridley');
    assert.ok(!result.success);
    assert.equal(result.reason, 'already-defeated');
  });

  test('all valid bosses can be defeated', () => {
    const session = createSession();
    session.start('host-1');
    const bosses = ['photon-soldier', 'bomb-torpedo', 'golden-four', 'zebes',
      'ridley', 'mother-brain'];
    for (const b of bosses) {
      const result = session.defeatBoss(b);
      assert.ok(result.success, `Failed to defeat ${b}`);
    }
    assert.equal(session.getDefeatedBosses().length, 6);
  });

  test('boss list is sorted', () => {
    const session = createSession();
    session.start('host-1');
    session.defeatBoss('mother-brain');
    session.defeatBoss('ridley');
    const bosses = session.getDefeatedBosses();
    assert.deepEqual(bosses, ['mother-brain', 'ridley']);
  });
});

describe('health and damage', () => {
  test('player starts at 99 health', () => {
    const session = createSession();
    session.start('host-1');
    const members = session.members();
    assert.equal(members[0].health, 99);
  });

  test('take damage reduces health', () => {
    const session = createSession();
    session.start('host-1');
    const result = session.takeDamage('host-1', 25);
    assert.ok(result.success);
    assert.equal(result.health, 74);
    assert.ok(!result.dead);
  });

  test('death when health reaches 0', () => {
    const session = createSession();
    session.start('host-1');
    session.takeDamage('host-1', 99);
    const result = session.takeDamage('host-1', 1);
    assert.ok(result.success);
    assert.equal(result.health, 0);
    assert.ok(result.dead);
  });

  test('invalid damage is rejected', () => {
    const session = createSession();
    session.start('host-1');
    const result = session.takeDamage('host-1', -5);
    assert.ok(!result.success);
    assert.equal(result.reason, 'invalid-damage');
  });

  test('heal restores health up to 99', () => {
    const session = createSession();
    session.start('host-1');
    session.takeDamage('host-1', 50);
    const result = session.heal('host-1', 30);
    assert.ok(result.success);
    assert.equal(result.health, 79);
  });

  test('heal caps at 99', () => {
    const session = createSession();
    session.start('host-1');
    const result = session.heal('host-1', 50);
    assert.equal(result.health, 99);
  });

  test('damage and heal fail for non-member', () => {
    const session = createSession();
    session.start('host-1');
    const dmg = session.takeDamage('nobody', 10);
    const heal = session.heal('nobody', 10);
    assert.ok(!dmg.success);
    assert.ok(!heal.success);
  });
});

describe('area tracking', () => {
  test('player starts at crash-site', () => {
    const session = createSession();
    session.start('host-1');
    const members = session.members();
    assert.equal(members[0].area, 'crash-site');
  });

  test('move to a new area', () => {
    const session = createSession();
    session.start('host-1');
    const result = session.moveToArea('host-1', 'brinstar');
    assert.ok(result.success);
    assert.equal(result.area, 'brinstar');
    assert.equal(session.currentArea, 'brinstar');
  });

  test('invalid area is rejected', () => {
    const session = createSession();
    session.start('host-1');
    const result = session.moveToArea('host-1', '');
    assert.ok(!result.success);
    assert.equal(result.reason, 'invalid-area');
  });

  test('move fails for non-member', () => {
    const session = createSession();
    session.start('host-1');
    const result = session.moveToArea('nobody', 'maridia');
    assert.ok(!result.success);
    assert.equal(result.reason, 'not-joined');
  });
});

describe('ready state', () => {
  test('setReady returns false until all players are ready', () => {
    const session = createSession();
    session.start('host-1');
    session.join('guest-1');
    assert.ok(!session.setReady('host-1'));
    assert.ok(session.setReady('guest-1'));
  });

  test('resetReady clears all ready flags', () => {
    const session = createSession();
    session.start('host-1');
    session.join('guest-1');
    session.setReady('host-1');
    session.setReady('guest-1');
    session.resetReady();
    const members = session.members();
    assert.ok(members.every(m => !m.ready));
  });

  test('setReady fails for non-member', () => {
    const session = createSession();
    session.start('host-1');
    assert.ok(!session.setReady('nobody'));
  });
});

describe('reconnect', () => {
  test('reconnecting active player preserves state', () => {
    const session = createSession();
    session.start('host-1');
    session.join('guest-1');
    session.takeDamage('guest-1', 30);
    session.moveToArea('guest-1', 'crateria');
    const result = session.reconnect('guest-1');
    assert.ok(result.success);
    assert.ok(result.recovered);
    assert.equal(result.health, 69);
    assert.equal(result.area, 'crateria');
  });

  test('reconnect as new player when not previously joined', () => {
    const session = createSession();
    session.start('host-1');
    const result = session.reconnect('new-player', 'New Samus');
    assert.ok(result.success);
    assert.equal(session.playerCount, 2);
  });

  test('reconnect fails without active session', () => {
    const session = createSession();
    const result = session.reconnect('guest-1');
    assert.ok(!result.success);
    assert.equal(result.reason, 'no-session');
  });
});

describe('members listing', () => {
  test('members returns correct summaries', () => {
    const session = createSession();
    session.start('host-1');
    session.join('guest-1', 'Samus B');
    const members = session.members();
    assert.equal(members.length, 2);
    assert.equal(members[0].id, 'host-1');
    assert.equal(members[0].isHost, true);
    assert.equal(members[1].id, 'guest-1');
    assert.equal(members[1].name, 'Samus B');
    assert.equal(members[1].isHost, false);
  });
});

describe('capacity', () => {
  test('default capacity is 4', () => {
    const session = createSession();
    assert.equal(session.capacity, 4);
  });

  test('4 players can join', () => {
    const session = createSession();
    session.start('p0');
    session.join('p1');
    session.join('p2');
    session.join('p3');
    assert.equal(session.playerCount, 4);
    const result = session.join('p4');
    assert.ok(!result.success);
    assert.equal(result.reason, 'party-full');
  });
});

describe('multi-player stress', () => {
  test('4 players exploring together', () => {
    const session = createSession();
    session.start('p0');
    session.join('p1');
    session.join('p2');
    session.join('p3');
    session.unlockAbility('missile');
    session.defeatBoss('photon-soldier');
    session.takeDamage('p0', 20);
    session.takeDamage('p1', 40);
    session.heal('p0', 10);
    session.moveToArea('p2', 'brinstar');
    session.moveToArea('p3', 'maridia');
    const members = session.members();
    assert.equal(members.length, 4);
    assert.equal(members[0].health, 89); // 99 - 20 + 10
    assert.equal(members[1].health, 59); // 99 - 40
    assert.equal(members[2].area, 'brinstar');
    assert.equal(members[3].area, 'maridia');
    assert.equal(session.getAbilities().length, 1);
    assert.equal(session.getDefeatedBosses().length, 1);
  });

  test('rapid join and leave does not corrupt state', () => {
    const session = createSession({ capacity: 4 });
    session.start('host');
    for (let i = 0; i < 10; i++) {
      session.join(`temp-${i}`);
      session.leave(`temp-${i}`);
    }
    assert.equal(session.playerCount, 1);
    assert.equal(session.hostId, 'host');
  });
});