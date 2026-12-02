export const SAVE_VERSION = 1;
const capped = { coffee: 100, battery: 100, laptop: 100, morale: 100, swag: 99, scans: 10000, budget: 20000 };
export const alive = s => s.party.filter(p => p.health > 0);
export const destination = (s, data) => data.routes.destinations.find(d => d.id === s.destination);
export const route = (s, data) => s.destination ? destination(s, data).landmarks : data.routes.outbound;
export const location = (s, data) => [...route(s, data)].reverse().find(l => l.mile <= s.miles) || data.routes.outbound.at(-1);
export const score = (s, data) => Math.round((s.resources.scans * 10 + alive(s).length * 200 + s.resources.budget / 5) * (destination(s, data)?.multiplier || 1));
const has = (s, role) => alive(s).some(p => p.role === role);
const log = (s, text) => { s.log = [text, ...s.log].slice(0, 60); };
export function newGame(data, { names = [], vehicle = 'rental', pace = 'sustainable' } = {}) {
  const car = data.config.vehicles.find(v => v.id === vehicle);
  if (!car || !data.config.paces.some(p => p.id === pace)) throw new Error('Choose a valid vehicle and pace.');
  return {
    version: SAVE_VERSION, phase: 'outbound', vehicle, pace, destination: null, miles: 0, turns: 0,
    resources: { budget: 2400 - car.cost, coffee: 85, battery: 100, laptop: 100, morale: 85, scans: 0, swag: 4 },
    party: data.config.roles.map((r, i) => ({ role: r.id, name: String(names[i] || r.defaultName).trim().slice(0, 24) || r.defaultName, health: 100 })),
    event: null, deaths: [], expo: { hotel: 'Venetian', feet: 100, voice: 100, rounds: 0, visited: [] },
    log: ['Universe has ended. The group chat has become a road trip.'], reason: ''
  };
}
function effects(s, values, data) {
  for (const [key, value] of Object.entries(values)) {
    if (key === 'time') s.turns += value;
    else if (key === 'health') {
      for (const p of alive(s)) p.health = Math.max(0, Math.min(100, p.health + value - (value < 0 && p.role === 'intern' ? 2 : 0)));
    } else if (key in capped) s.resources[key] = Math.max(0, Math.min(capped[key], s.resources[key] + value));
  }
  for (const p of s.party) {
    if (p.health === 0 && !s.deaths.some(d => d.role === p.role)) {
      const place = location(s, data);
      s.deaths.push({ role: p.role, name: p.name, location: place.id, epitaph: `Here lies ${p.name}. The out-of-office reply is now permanent.` });
      log(s, `${p.name} died of terminal conference fatigue. Their lanyard lives on.`);
    }
  }
}
function settle(s, data) {
  if (!alive(s).length) { s.phase = 'lost'; s.reason = 'Everyone has taken permanent PTO.'; }
  else if (s.resources.budget <= 0) { s.phase = 'lost'; s.reason = 'The corporate card declined. Finance has ended your expedition.'; }
  else if (s.phase === 'outbound' && s.turns > 7) { s.phase = 'lost'; s.reason = 'You missed the keynote. Your manager calls this a visibility issue.'; }
  if (s.phase === 'lost') s.event = null;
}
export function affordable(s, cost = {}) {
  return Object.entries(cost).every(([key, value]) => s.resources[key] >= value);
}
function pay(s, cost) {
  if (!affordable(s, cost)) throw new Error('Not enough supplies for that choice.');
}
export function act(state, action, data, random = Math.random) {
  const s = structuredClone(state);
  if (['won', 'lost'].includes(s.phase)) throw new Error('This run has ended. Start a new run to travel again.');
  if (s.event && action.type !== 'choice') throw new Error('Resolve the event before continuing.');
  const vehicle = data.config.vehicles.find(v => v.id === s.vehicle);
  const pace = data.config.paces.find(p => p.id === s.pace);
  if (action.type === 'choice') {
    const event = data.events.find(e => e.id === s.event);
    const choice = Number.isInteger(action.index) && event?.choices[action.index];
    if (!choice) throw new Error('That event choice is not available.');
    pay(s, choice.cost);
    effects(s, choice.effects, data);
    log(s, `${event.title} ${choice.label}.`);
    s.event = null;
  } else if (action.type === 'destination') {
    if (s.phase !== 'destination' || !data.routes.destinations.some(d => d.id === action.id)) throw new Error('Choose an available destination after the expo.');
    s.destination = action.id; s.phase = 'eastbound'; s.miles = 0;
    log(s, `Next stop: ${destination(s, data).name}. The expense report grows eastward.`);
  } else if (action.type === 'pace') {
    if (!['outbound', 'eastbound'].includes(s.phase) || !data.config.paces.some(p => p.id === action.id)) throw new Error('Pace cannot be changed here.');
    s.pace = action.id;
  } else if (s.phase === 'expo') {
    if (action.type === 'leave-expo') {
      s.phase = 'destination'; log(s, 'Escaped re:Invent. Your step counter requests a transfer.');
    } else if (action.type === 'recover') {
      pay(s, { budget: 40 });
      effects(s, { budget: -40, battery: 15, morale: 5 }, data);
      s.expo.feet = Math.min(100, s.expo.feet + 30);
      s.expo.voice = Math.min(100, s.expo.voice + 30);
      s.expo.rounds++;
      log(s, 'A $40 sandwich and a sit-down. This is wellness now.');
    } else if (action.type === 'booth') {
      const booth = data.config.expo.find(b => b.id === action.id);
      if (!booth || s.expo.visited.includes(booth.id)) throw new Error('That booth is unavailable or already visited.');
      const walk = booth.hotel === s.expo.hotel ? 8 : 24;
      if (s.expo.feet < walk || s.expo.voice < booth.voice) throw new Error('Recover or leave: not enough feet or voice for that booth.');
      s.expo.feet -= walk; s.expo.voice -= booth.voice; s.expo.hotel = booth.hotel;
      s.expo.visited.push(booth.id); s.expo.rounds++;
      effects(s, { scans: booth.scans + (has(s, 'advocate') ? 4 : 0), swag: booth.swag, coffee: -4 }, data);
      log(s, `${booth.name}: badge scanned. Your inbox will never recover.`);
    } else throw new Error('That action is not available in the expo.');
    if (s.expo.rounds >= 10 && s.phase === 'expo') {
      s.phase = 'destination'; log(s, 'The expo closes. A merciful end to the lead generation.');
    }
  } else if (['outbound', 'eastbound'].includes(s.phase)) {
    if (action.type === 'travel') {
      s.turns++;
      const distance = Math.round(vehicle.speed * pace.speed);
      const previousMiles = s.miles;
      s.miles = Math.min(s.miles + distance, route(s, data).at(-1).mile);
      effects(s, {
        budget: -vehicle.expense - (has(s, 'sales') ? 8 : 0) - (destination(s, data)?.hazard || 0) * 3,
        coffee: -pace.coffee - (has(s, 'advocate') ? 2 : 0) + (has(s, 'intern') ? 2 : 0),
        battery: -vehicle.battery - (has(s, 'engineer') ? 2 : 0),
        laptop: -vehicle.wear, morale: pace.morale,
        health: -Math.max(0, pace.damage + (destination(s, data)?.hazard || 0) - (s.vehicle === 'rv' ? 2 : 0))
      }, data);
      const empty = ['coffee', 'battery', 'laptop', 'morale'].filter(k => s.resources[k] === 0);
      if (empty.length) effects(s, { health: -empty.length * 9, morale: -5 }, data);
      log(s, `${s.miles - previousMiles} miles toward ${s.destination ? destination(s, data).name : 'Las Vegas'}. ${location(s, data).note}`);
      for (const landmark of route(s, data).filter(l => l.mile > previousMiles && l.mile <= s.miles)) {
        log(s, `Passed ${landmark.name}. ${landmark.note}`);
      }
      settle(s, data);
      if (s.phase !== 'lost') {
        if (s.miles >= route(s, data).at(-1).mile) {
          if (s.phase === 'outbound') { s.phase = 'expo'; log(s, 'Keynote reached! The CEO says everything is AI now. Head for the expo.'); }
          else { s.phase = 'won'; s.reason = destination(s, data).ending; }
        } else {
          const eligible = data.events.filter(e => !e.destinations || e.destinations.includes(s.destination));
          // Destination hazards receive an extra ticket without excluding general trail events.
          const pool = [...eligible, ...eligible.filter(e => e.destinations)];
          if (random() < 0.45) {
            s.event = pool[Math.min(pool.length - 1, Math.floor(random() * pool.length))].id;
            log(s, 'An unexpected agenda item has appeared.');
          }
        }
      }
    } else if (action.type === 'rest') {
      pay(s, { budget: 45 }); s.turns++;
      effects(s, { budget: -45, health: 16, battery: 35, morale: 12, coffee: -4 }, data);
      log(s, 'Rested at a motel with working outlets. Five stars in your heart.');
    } else if (action.type === 'resupply') {
      pay(s, { budget: 90 }); s.turns += 0.5;
      effects(s, { budget: -90, coffee: 45, battery: 20 }, data);
      log(s, 'Bought coffee and borrowed an outlet. Both are mission-critical.');
    } else if (action.type === 'repair') {
      pay(s, { budget: 65 }); s.turns += 0.5;
      effects(s, { budget: -65, laptop: 35 + (has(s, 'engineer') ? 15 : 0) }, data);
      log(s, 'Removed the stickers covering the laptop vents. Performance restored.');
    } else if (action.type === 'trade') {
      pay(s, { swag: 3 }); s.turns += 0.5;
      effects(s, { swag: -3, budget: 70 + (has(s, 'sales') ? 35 : 0), coffee: 10 }, data);
      log(s, 'Traded three swag for actual purchasing power. Take notes, economists.');
    } else throw new Error('That action is not available on the trail.');
  } else throw new Error('Choose your East Coast destination first.');
  settle(s, data);
  return s;
}

export function restore(raw, data) {
  const s = JSON.parse(raw);
  const finite = (n, min, max) => Number.isFinite(n) && n >= min && n <= max;
  const phases = ['outbound', 'expo', 'destination', 'eastbound', 'won', 'lost'];
  const validIds = new Set([...data.routes.outbound, ...data.routes.destinations.flatMap(d => d.landmarks)].map(l => l.id));
  if (!s || s.version !== SAVE_VERSION || !phases.includes(s.phase) ||
      !data.config.vehicles.some(v => v.id === s.vehicle) || !data.config.paces.some(p => p.id === s.pace) ||
      !(s.destination === null || data.routes.destinations.some(d => d.id === s.destination)) ||
      (['eastbound', 'won'].includes(s.phase) && !s.destination) ||
      (['outbound', 'expo', 'destination'].includes(s.phase) && s.destination !== null) ||
      !finite(s.miles, 0, s.destination ? destination(s, data).distance : data.routes.outbound.at(-1).mile) || !finite(s.turns, 0, 1000) ||
      !s.resources || !Object.entries(capped).every(([k, max]) => finite(s.resources[k], 0, max)) ||
      !Array.isArray(s.party) || s.party.length !== 4 ||
      !data.config.roles.every((r, i) => s.party[i]?.role === r.id && typeof s.party[i].name === 'string' && s.party[i].name.length <= 24 && finite(s.party[i].health, 0, 100)) ||
      !(s.event === null || (['outbound', 'eastbound'].includes(s.phase) && data.events.some(e => e.id === s.event && (!e.destinations || e.destinations.includes(s.destination))))) ||
      !Array.isArray(s.deaths) || s.deaths.length > 4 || new Set(s.deaths.map(d => d.role)).size !== s.deaths.length ||
      !s.deaths.every(d => s.party.some(p => p.role === d.role && p.health === 0) && validIds.has(d.location) && typeof d.name === 'string' && d.name.length <= 24 && typeof d.epitaph === 'string' && d.epitaph.length <= 160) ||
      !s.party.every(p => p.health > 0 || s.deaths.some(d => d.role === p.role)) ||
      !s.expo || !data.config.expo.some(b => b.hotel === s.expo.hotel) ||
      !finite(s.expo.feet, 0, 100) || !finite(s.expo.voice, 0, 100) || !Number.isInteger(s.expo.rounds) || !finite(s.expo.rounds, 0, 10) ||
      !Array.isArray(s.expo.visited) || s.expo.visited.length > s.expo.rounds || new Set(s.expo.visited).size !== s.expo.visited.length || !s.expo.visited.every(id => data.config.expo.some(b => b.id === id)) ||
      !Array.isArray(s.log) || s.log.length > 60 || !s.log.every(l => typeof l === 'string' && l.length <= 500) ||
      typeof s.reason !== 'string' || s.reason.length > 500) throw new Error('This save is damaged or from an unsupported version. Start a new run to reset it.');
  return s;
}
