import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { newGame, act, restore, alive, score } from '../js/engine.js';
const json = async file => JSON.parse(await readFile(new URL(`../data/${file}.json`, import.meta.url), 'utf8'));
const data = { config: await json('config'), routes: await json('routes'), events: await json('events') };
const go = (s, action) => act(s, typeof action === 'string' ? { type: action } : action, data, () => 0.99);
function toExpo() { let s = newGame(data); while (s.phase === 'outbound') s = go(s, 'travel'); return s; }
function toEast(id) { return go(go(toExpo(), 'leave-expo'), { type: 'destination', id }); }

test('outbound reaches keynote, preserves state immutably, and does not skip the expo', () => {
  const initial = newGame(data);
  const s = toExpo();
  assert.equal(s.phase, 'expo'); assert.equal(s.turns, 4); assert.equal(s.miles, 580);
  assert.ok(s.log.some(l => l.startsWith('Passed Baker thermometer.')));
  assert.equal(initial.miles, 0); assert.equal(initial.resources.budget, 2250);
  assert.throws(() => go(s, 'travel'), /not available/);
  assert.throws(() => go(initial, { type: 'destination', id: 'nyc' }), /after the expo/);
});
test('deadline is consequential, including supply stops and timed event choices', () => {
  let s = newGame(data, { vehicle: 'bus', pace: 'ooo' });
  s = go(s, 'rest'); s = go(s, 'rest');
  while (s.phase === 'outbound') s = go(s, 'travel');
  assert.equal(s.phase, 'lost'); assert.match(s.reason, /keynote/);
  s = newGame(data); s.turns = 7; s.event = 'crud';
  s = go(s, { type: 'choice', index: 0 });
  assert.equal(s.phase, 'lost'); assert.equal(s.event, null);
});
test('vehicle and pace have distinct distance, battery, health, and budget effects', () => {
  const sustainable = go(newGame(data), 'travel');
  const fast = go(newGame(data, { pace: 'hustle', vehicle: 'tesla' }), 'travel');
  const slow = go(newGame(data, { pace: 'ooo', vehicle: 'rv' }), 'travel');
  assert.ok(fast.miles > sustainable.miles && slow.miles < sustainable.miles);
  assert.ok(fast.resources.battery < sustainable.resources.battery);
  assert.ok(fast.party[0].health < sustainable.party[0].health);
  assert.equal(slow.party[0].health, 100);
});
test('living role perks and flaws change actual rewards and costs', () => {
  let s = newGame(data);
  const normal = go(s, 'travel');
  s.party[0].health = 0; s.party[1].health = 0; s.party[2].health = 0;
  s.deaths = s.party.slice(0, 3).map(p => ({ role: p.role, name: p.name, location: 'sf', epitaph: 'Offline.' }));
  const solo = go(s, 'travel');
  assert.equal(solo.resources.battery - normal.resources.battery, 2);
  assert.equal(solo.resources.budget - normal.resources.budget, 8);
  assert.equal(solo.resources.coffee - normal.resources.coffee, 2);
  s.resources.laptop = 10;
  assert.equal(go(s, 'repair').resources.laptop, 45);
  s.party[1].health = 50;
  assert.equal(go(s, 'repair').resources.laptop, 60);
  assert.equal(go(newGame(data), 'trade').resources.budget, 2355);
});
test('resource limits, individual deaths, and terminal guards', () => {
  let s = newGame(data);
  assert.equal(go(s, 'rest').party[0].health, 100);
  s.resources.coffee = 0; s.resources.morale = 0; s.party[3].health = 10;
  s = go(s, 'travel');
  assert.equal(s.party[3].health, 0); assert.equal(s.deaths.length, 1);
  assert.equal(s.deaths[0].location, 'sf'); assert.equal(alive(s).length, 3);
  s = go(s, 'rest');
  assert.equal(s.party[3].health, 0); assert.equal(s.deaths.length, 1);
});
test('unaffordable actions are rejected without mutating the original', () => {
  const s = newGame(data); s.resources.budget = 20; s.resources.swag = 0;
  assert.throws(() => go(s, 'resupply'), /Not enough/);
  assert.throws(() => go(s, 'repair'), /Not enough/);
  assert.throws(() => go(s, 'trade'), /Not enough/);
  s.resources.budget = 1;
  const end = go(s, 'travel'); assert.equal(end.phase, 'lost'); assert.equal(end.resources.budget, 0);
  assert.throws(() => go(end, 'travel'), /has ended/);
});
test('all-party death ends a run and cannot be healed by resting', () => {
  const s = newGame(data); s.party.forEach(p => { p.health = 1; });
  const end = go(s, { type: 'pace', id: 'hustle' });
  const dead = go(end, 'travel');
  assert.equal(dead.phase, 'lost'); assert.equal(dead.deaths.length, 4);
  assert.throws(() => go(dead, 'rest'), /has ended/);
});
test('events pause travel, enforce choice costs, and survive save/restore', () => {
  let s = act(newGame(data), { type: 'travel' }, data, () => 0);
  assert.equal(s.event, 'reboot');
  assert.throws(() => go(s, 'travel'), /Resolve/);
  s = restore(JSON.stringify(s), data);
  assert.equal(go(s, { type: 'choice', index: 0 }).event, null);
  s.event = 'trade-post'; s.resources.swag = 0;
  assert.throws(() => go(s, { type: 'choice', index: 0 }), /Not enough/);
  assert.equal(go(s, { type: 'choice', index: 1 }).resources.morale, 88);
});
test('expo booth collection, walking costs, recovery, and round cap', () => {
  let s = toExpo();
  s = go(s, { type: 'booth', id: 'cloud' });
  assert.equal(s.resources.scans, 24); assert.equal(s.expo.feet, 92);
  assert.throws(() => go(s, { type: 'booth', id: 'cloud' }), /already visited/);
  s = go(s, { type: 'booth', id: 'database' }); assert.equal(s.expo.feet, 68);
  s.expo.voice = 0;
  assert.throws(() => go(s, { type: 'booth', id: 'ai' }), /Recover/);
  s = go(s, 'recover'); assert.equal(s.expo.voice, 30);
  const raw = JSON.stringify(s); assert.deepEqual(restore(raw, data), s);
  while (s.phase === 'expo') s = go(s, 'recover');
  assert.equal(s.phase, 'destination'); assert.equal(s.expo.rounds, 10);
  assert.throws(() => go(s, { type: 'booth', id: 'ai' }), /destination first/);
});
test('each destination has a completable distinct route and ending with maintenance', () => {
  for (const dest of data.routes.destinations) {
    let s = toEast(dest.id);
    for (let i = 0; i < 80 && s.phase === 'eastbound'; i++) {
      if (s.resources.coffee < 20 && s.resources.budget >= 90) s = go(s, 'resupply');
      else if ((s.resources.battery < 20 || s.party[0].health < 45) && s.resources.budget >= 45) s = go(s, 'rest');
      else s = go(s, 'travel');
    }
    assert.equal(s.phase, 'won', `${dest.id}: ${s.reason}`);
    assert.equal(s.miles, dest.distance); assert.equal(s.reason, dest.ending);
    assert.ok(score(s, data) > 0);
    assert.deepEqual(restore(JSON.stringify(s), data), s);
  }
  const nyc = toEast('nyc'), miami = toEast('miami');
  assert.ok(score(nyc, data) > score(miami, data));
});
test('malformed saves fail explicitly, including invalid IDs and poisoned resources', () => {
  assert.throws(() => restore('{', data));
  for (const change of [
    s => { s.version = 2; }, s => { s.resources.coffee = null; }, s => { s.party = []; },
    s => { s.destination = 'moon'; }, s => { s.expo.visited = ['fake']; },
    s => { s.event = 'fake'; }, s => { s.party[0].health = 0; }
  ]) {
    const s = newGame(data); change(s);
    assert.throws(() => restore(JSON.stringify(s), data), /save is damaged/);
  }
});
test('destination hazards are selected only on their matching route', () => {
  for (const dest of data.routes.destinations) {
    const s = toEast(dest.id);
    const eventState = act(s, { type: 'travel' }, data, (() => {
      let n = 0;
      return () => n++ === 0 ? 0 : .999;
    })());
    const selected = data.events.find(e => e.id === eventState.event);
    assert.deepEqual(selected.destinations, [dest.id]);
  }
});
