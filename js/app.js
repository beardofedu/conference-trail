import { act, newGame, restore, alive, destination, location, route, score, affordable } from './engine.js';
import { REPO, submissionUrl, validEntry } from './community.js';

const main = document.querySelector('#main');
const key = 'conference-trail-v1';
const esc = value => String(value).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const money = n => `$${Math.round(n).toLocaleString('en-US')}`;
let data, state = null, saved = null, notice = '', communityNotice = '', busy = false;
const button = (text, action, attrs = '') => `<button type="button" data-action="${action}" ${attrs}>${text}</button>`;
const badge = text => `<span class="pill">${esc(text)}</span>`;
const meter = (name, value, max = 100, display = `${Math.round(value)}%`) => `<div class="meter"><div><span>${name}</span><strong>${esc(display)}</strong></div><progress aria-label="${name}" value="${value}" max="${max}" class="${value / max < 0.25 ? 'low' : ''}"></progress></div>`;
const issueLink = (n, text) => `<a href="https://github.com/${REPO}/issues/${n}" target="_blank" rel="noopener noreferrer">${esc(text)} <span aria-hidden="true">&#8599;</span></a>`;
const icons = { advocate: 'DA', engineer: 'SE', sales: 'AE', intern: 'IN' };
const sceneNames = { outbound: 'The road to re:Invent', expo: 'The lanyard labyrinth', destination: 'One more stop.', eastbound: 'Go east. Stay caffeinated.', won: 'You made it. Somehow.', lost: 'This meeting could have been an epitaph.' };

function map(s = null) {
  const points = { nyc: [750, 123], boston: [790, 85], dc: [713, 173], atlanta: [634, 244], miami: [693, 342] };
  const target = points[s?.destination] || [750, 123];
  return `<div class="map" aria-label="Illustrated route from San Francisco through Las Vegas to the East Coast" role="img">
    <svg viewBox="0 0 860 400" aria-hidden="true">
      <defs><pattern id="grid" width="32" height="32" patternUnits="userSpaceOnUse"><path d="M32 0H0V32" fill="none" stroke="#bfd3c3" stroke-width=".7"/></pattern></defs>
      <rect width="860" height="400" fill="url(#grid)"/>
      <path d="M96 60 163 75 213 63 254 80 385 70 427 82 524 65 560 78 588 57 622 80 667 76 694 62 718 83 788 49 811 76 776 108 750 147 755 175 713 189 702 220 680 240 681 289 709 343 691 360 658 319 637 277 590 282 561 265 528 279 483 268 458 296 433 277 395 266 365 233 319 237 287 219 236 219 209 199 172 199 143 163 115 148 110 113 91 89Z" fill="#e1e9d8" stroke="#aac4af" stroke-width="2"/>
      <g fill="none" stroke="#c4d2bf" stroke-width="1.5"><path d="m213 63-4 136m78-119v139m78-145v159m62-151v186m56-190v190m78-190v187M115 113h599M143 163h603M209 199h493M365 233h315"/></g>
      <path d="M120 144 Q128 200 215 214" fill="none" stroke="#1b6658" stroke-width="5" stroke-linecap="round"/>
      <path d="M215 214 Q445 110 ${target[0]} ${target[1]}" fill="none" stroke="#9676c5" stroke-width="3" stroke-dasharray="7 7"/>
      <circle cx="120" cy="144" r="8" fill="#153f38" stroke="#fff" stroke-width="3"/><circle cx="215" cy="214" r="8" fill="#153f38" stroke="#fff" stroke-width="3"/>
      ${Object.entries(points).map(([id, [x, y]]) => `<circle cx="${x}" cy="${y}" r="${s?.destination === id ? 8 : 5}" fill="${s?.destination === id ? '#7250a0' : '#f9faf3'}" stroke="#7250a0" stroke-width="2"/>`).join('')}
      <g font-family="system-ui,sans-serif" font-size="12" font-weight="700" fill="#153f38"><text x="25" y="130">SAN FRANCISCO</text><text x="188" y="245">LAS VEGAS</text><text x="760" y="65">BOS</text><text x="767" y="128">NYC</text><text x="726" y="190">DC</text><text x="590" y="241">ATL</text><text x="719" y="347">MIA</text></g>
      <g font-family="system-ui,sans-serif" font-size="10" letter-spacing="3" fill="#648577"><text x="305" y="345">THE UNITED STATES OF EXPENSE REPORTS</text></g>
    </svg>
    <div class="map-caption"><span><i class="dot"></i> UNIVERSE &#8594; RE:INVENT &#8594; ???</span><span>NOT TO SCALE. NEITHER IS YOUR AMBITION.</span></div>
  </div>`;
}
function communityPanel(destinationId = null) {
  const boards = destinationId ? data.routes.destinations.filter(d => d.id === destinationId) : data.routes.destinations;
  return `<section class="community section"><div class="section-heading"><div><p class="eyebrow">ASYNCHRONOUS MISERY, SHARED</p><h2>Others have been here.</h2></div>${badge('MAINTAINER-APPROVED')}</div>
    <p class="muted">Public, honor-system scores. Not verified. Tombstones appear along your route. ${esc(communityNotice)}</p>
    <div class="boards">${boards.map(d => {
      const scores = data.community.scores.filter(s => s.destination === d.id).slice(0, 5);
      return `<article class="board"><h3>${esc(d.name)}</h3>${scores.length ? `<ol>${scores.map(s => `<li>${issueLink(s.issue, s.name)}<strong>${s.score.toLocaleString('en-US')}</strong></li>`).join('')}</ol>` : '<p>No survivors on record.<br>Be the first questionable success.</p>'}</article>`;
    }).join('')}</div></section>`;
}
function setup() {
  main.innerHTML = `${alertMarkup()}<section class="hero"><div><p class="eyebrow"><span class="live-dot"></span> A CORPORATE SURVIVAL SIMULATOR</p>
    <h1>Two conferences.<br>Four coworkers.<br><em>Zero good ideas.</em></h1>
    <p class="lede">From GitHub Universe to AWS re:Invent to somewhere on the East Coast. Keep the team alive. Keep the coffee flowing. Keep the receipts.</p>
    <div class="hero-tags">${badge('TURN-BASED ROAD TRIP')}${badge('NO ACCOUNT TO PLAY')}${badge('AUTOSAVES LOCALLY')}</div>
    </div><aside class="travel-ticket"><div class="ticket-top">TRAVEL AUTHORIZATION <span>#00404</span></div><p>SAN FRANCISCO</p><div class="ticket-route">SFO <span>&#8594;</span> LAS <span>&#8594;</span> ???</div><hr><div class="ticket-grid"><span>PASSENGERS<strong>4 coworkers</strong></span><span>BUSINESS PURPOSE<strong>Synergy, allegedly</strong></span><span>STARTING BUDGET<strong>$2,400</strong></span><span>EXPENSE STATUS<strong class="purple">Under review</strong></span></div><div class="barcode" aria-hidden="true"></div><small>NON-REFUNDABLE. EMOTIONALLY OR OTHERWISE.</small></aside></section>
    ${map()}
    <section class="section"><div class="section-heading"><div><p class="eyebrow">01 / ASSEMBLE YOUR BAD DECISIONS</p><h2>Meet your away team.</h2></div>${saved ? button('Resume saved expedition &#8594;', 'resume', 'class="primary"') : badge('EVERY ROLE HAS BAGGAGE')}</div>
    <form id="setup-form"><div class="party setup-party">${data.config.roles.map((r, i) => `<article class="person"><span class="avatar avatar-${i}">${icons[r.id]}</span><label for="name-${i}">${esc(r.name)}</label><input id="name-${i}" name="name-${i}" maxlength="24" value="${esc(r.defaultName)}" required autocomplete="off"><p class="perk">+ ${esc(r.perk)}</p><p class="flaw">- ${esc(r.flaw)}</p></article>`).join('')}</div>
    <div class="loadout"><fieldset><legend>Choose your ride</legend><div class="vehicle-grid">${data.config.vehicles.map((v, i) => `<label class="choice-card"><input type="radio" name="vehicle" value="${v.id}" ${i === 0 ? 'checked' : ''}><span class="eyebrow">${esc(v.tag)}</span><strong>${esc(v.name)} <small>${money(v.cost)}</small></strong><span>${esc(v.description)}</span><small>${v.speed} miles/turn &middot; $${v.expense} base/turn</small></label>`).join('')}</div></fieldset>
    <fieldset><legend>Set the company culture</legend>${data.config.paces.map((p, i) => `<label class="pace-option"><input type="radio" name="pace" value="${p.id}" ${i === 1 ? 'checked' : ''}><span><strong>${esc(p.name)}</strong><small>${esc(p.description)}</small></span></label>`).join('')}</fieldset></div>
    <div class="departure"><p>One charger. Four opinions.<br><strong>What could possibly go wrong?</strong></p><button class="primary large" type="submit">Hit the trail <span aria-hidden="true">&#8599;</span></button></div>
    </form></section>
    <section class="act-preview"><article><span>ACT 01</span><h3>The keynote waits for no one.</h3><p>Cross the desert before Las Vegas starts without you.</p></article><article><span>ACT 02</span><h3>Your badge is the product.</h3><p>Conquer the expo. Collect socks. Retain the ability to walk.</p></article><article><span>ACT 03</span><h3>East Coast or bust.</h3><p>Five destinations. Five ways to question your itinerary.</p></article></section>${communityPanel()}`;
  document.querySelector('#setup-form').addEventListener('submit', event => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    if (saved && !confirm('Start a new expedition? This replaces your saved run on this device.')) return;
    state = newGame(data, { names: data.config.roles.map((_, i) => form.get(`name-${i}`)), vehicle: form.get('vehicle'), pace: form.get('pace') });
    persist(); render(); document.querySelector('#stage-title').focus();
  });
}
function alertMarkup() { return `<div id="notice" role="status" aria-live="polite">${notice ? `<p class="notice">${esc(notice)}</p>` : ''}</div>`; }
function persist() {
  saved = state;
  try { localStorage.setItem(key, JSON.stringify(state)); }
  catch { notice = 'Local storage is unavailable or full. This run is playable but will not survive a reload.'; }
}
function party() {
  return `<section aria-label="Your coworkers" class="party in-game">${state.party.map((p, i) => `<article class="person ${p.health === 0 ? 'deceased' : ''}"><span class="avatar avatar-${i}">${p.health === 0 ? 'RIP' : icons[p.role]}</span><div><h3>${esc(p.name)}</h3><p class="role">${esc(data.config.roles[i].name)}</p></div>${meter('Health', p.health, 100, p.health === 0 ? 'Deceased' : `${p.health}%`)}</article>`).join('')}</section>`;
}
function resources() {
  const r = state.resources;
  return `<aside class="supplies"><p class="eyebrow">WHAT'S KEEPING YOU GOING</p><div class="budget"><span>Travel budget</span><strong>${money(r.budget)}</strong></div>${meter('Coffee', r.coffee)}${meter('Phone battery', r.battery)}${meter('Laptop condition', r.laptop)}${meter('Morale', r.morale)}<div class="score-row"><span>Badge scans<strong>${r.scans}</strong></span><span>Swag<strong>${r.swag}</strong></span></div><p class="supply-note">No supplies? More health damage. No budget? No trip.</p></aside>`;
}
function travel() {
  const landmarks = route(state, data);
  const current = location(state, data);
  return `<div class="section-heading"><div><p class="eyebrow">${state.phase === 'outbound' ? `KEYNOTE DEADLINE / ${Math.max(0, 7 - state.turns)} TURNS LEFT` : `${esc(destination(state, data).difficulty.toUpperCase())} / ${esc(destination(state, data).name.toUpperCase())}`}</p><h2>${esc(current.name)}</h2></div>${badge(`${state.miles.toLocaleString('en-US')} / ${landmarks.at(-1).mile.toLocaleString('en-US')} MI`)}</div>
    <p class="lede small">${esc(current.note)}</p><ol class="route-stops">${landmarks.map(l => `<li class="${l.mile <= state.miles ? 'passed' : ''}"><span class="stop-dot"></span><strong>${esc(l.name)}</strong><small>${l.mile} mi</small></li>`).join('')}</ol>
    <label class="pace-control">Travel pace <select id="pace" ${state.event ? 'disabled' : ''}>${data.config.paces.map(p => `<option value="${p.id}" ${p.id === state.pace ? 'selected' : ''}>${esc(p.name)}</option>`).join('')}</select></label>
    <div class="actions">${button('Continue down the trail &#8594;', 'travel', `class="primary large" ${state.event ? 'disabled' : ''}`)}
    ${[['rest', 'Rest & recharge', '$45 / 1 turn / +16 health, +35 battery, +12 morale, -4 coffee', { budget:45 }], ['resupply', 'Coffee stop', '$90 / 0.5 turn / +45 coffee, +20 battery', { budget:90 }], ['repair', 'Repair laptop', `$65 / 0.5 turn / +${alive(state).some(p => p.role === 'engineer') ? 50 : 35} condition`, { budget:65 }], ['trade', 'Trade swag', `3 swag / 0.5 turn / +$${alive(state).some(p => p.role === 'sales') ? 105 : 70}, +10 coffee`, { swag:3 }]].map(([action, label, hint, cost]) => button(`${label}<small>${hint}</small>`, action, `class="action-card" ${state.event || !affordable(state, cost) ? 'disabled' : ''}`)).join('')}</div>`;
}
function eventPanel() {
  const event = data.events.find(e => e.id === state.event);
  return `<section class="event" aria-labelledby="event-title"><p class="eyebrow">UNSCHEDULED AGENDA ITEM</p><h2 id="event-title" tabindex="-1">${esc(event.title)}</h2><p>${esc(event.text)}</p><div class="event-choices">${event.choices.map((c, i) => button(`${esc(c.label)}<small>${esc(c.hint)}</small>`, 'choice', `data-index="${i}" ${!affordable(state, c.cost) ? 'disabled' : ''}`)).join('')}</div></section>`;
}
function expo() {
  const e = state.expo;
  return `<p class="eyebrow">ACT 02 / RE:INVENT EXPO HALL</p><h2>Your badge. Their pipeline.</h2><p>You are at <strong>${esc(e.hotel)}</strong>. Same hotel: 8 feet. Changing hotels: 24 feet. Each booth can be collected once. Leave whenever you've had enough.</p>
    <div class="expo-stats">${meter('Foot health', e.feet)}${meter('Voice', e.voice)}${badge(`${10 - e.rounds} ROUNDS LEFT`)}</div>
    <div class="booths">${data.config.expo.map(b => {
      const visited = e.visited.includes(b.id), walk = e.hotel === b.hotel ? 8 : 24;
      const scans = b.scans + (alive(state).some(p => p.role === 'advocate') ? 4 : 0);
      return `<article class="booth ${visited ? 'visited' : ''}"><p class="eyebrow">${esc(b.hotel)}</p><h3>${esc(b.name)}</h3><p>${esc(b.pitch)}</p><div class="booth-numbers">+${scans} scans &middot; +${b.swag} swag</div>${button(visited ? 'Collected &#10003;' : `Pitch & scan <small>-${walk} feet / -${b.voice} voice / -4 coffee</small>`, 'booth', `data-id="${b.id}" ${visited || e.feet < walk || e.voice < b.voice ? 'disabled' : ''}`)}</article>`;
    }).join('')}</div><div class="inline-actions">${button('Sit down & hydrate <small>$40 / 1 round / +30 feet, +30 voice, +15 battery, +5 morale</small>', 'recover', state.resources.budget < 40 ? 'disabled' : '')}${button('Escape the expo &#8594;', 'leave-expo', 'class="primary"')}</div>`;
}
function chooseDestination() {
  return `<p class="eyebrow">ACT 03 / PICK YOUR FINAL DESTINATION</p><h2>Where's the after-after-party?</h2><p>Same coworkers. New hazards. Each route has its own landmarks, events, and ending. Difficulty adds health and budget pressure.</p><div class="destinations">${data.routes.destinations.map(d => `<article class="destination"><div class="dest-code">${esc(d.short)}</div><div>${badge(d.difficulty)}<h3>${esc(d.name)}</h3><p>${esc(d.description)}</p><small>${d.distance.toLocaleString('en-US')} miles &middot; ${d.multiplier}&times; score</small></div>${button('Choose ' + esc(d.name) + ' &#8594;', 'destination', `data-id="${d.id}"`)}</article>`).join('')}</div>`;
}
function end() {
  return `<section class="ending"><p class="eyebrow">${state.phase === 'won' ? 'EXPEDITION COMPLETE / RECEIPTS PENDING' : 'EXPEDITION TERMINATED / FINANCE NOTIFIED'}</p><h2>${state.phase === 'won' ? 'You survived the business trip.' : 'The trail has claimed another calendar invite.'}</h2><p class="lede small">${esc(state.reason)}</p><div class="result-grid"><div>FINAL SCORE<strong>${score(state, data).toLocaleString('en-US')}</strong></div><div>SURVIVORS<strong>${alive(state).length} / 4</strong></div><div>TRAVEL TURNS<strong>${state.turns}</strong></div></div>
    ${state.phase === 'won' ? `<label class="epitaph-label" for="score-name">Public leaderboard name</label><input id="score-name" maxlength="24" required value="${esc(alive(state)[0]?.name || 'The away team')}"><p class="muted">Honor-system, maintainer-approved. Opens a public GitHub Issue for you to review and submit. No automatic posting.</p>${button('Prepare score submission &#8599;', 'submit-score', 'class="primary"')}` : `<p>Failure is eligible for a tombstone, not the leaderboard.</p><label class="epitaph-label" for="failure-epitaph">Leave a marker for this failed expedition</label><input id="failure-epitaph" maxlength="160" required value="Here lies our travel budget. It died doing what it loved: being expensed.">${button('Prepare expedition tombstone &#8599;', 'submit-failure')}`}
    <div id="submission-link" role="status"></div><div class="inline-actions">${button('Plan another ill-advised trip &#8594;', 'new', 'class="quiet"')}</div></section>`;
}
function tombstones() {
  const landmarks = route(state, data).filter(l => l.mile <= state.miles).map(l => l.id);
  const entries = data.community.tombstones.filter(t => landmarks.includes(t.location));
  return `<section class="trail-markers"><p class="eyebrow">TRAILSIDE MEMORIALS</p>${entries.length ? entries.map(t => `<blockquote><p>${esc(t.epitaph)}</p><cite>${issueLink(t.issue, `${t.name} / ${t.location}`)}</cite></blockquote>`).join('') : '<p class="muted">No approved markers on this stretch. An encouraging sign. Probably.</p>'}
    ${state.deaths.map((d, i) => `<div class="memorial"><h3>In memory of ${esc(d.name)}</h3><label for="epitaph-${i}">Epitaph at ${esc(d.location)}</label><input id="epitaph-${i}" maxlength="160" required value="${esc(d.epitaph)}">${button('Prepare public tombstone &#8599;', 'submit-death', `data-index="${i}"`)}<div id="death-link-${i}" role="status"></div></div>`).join('')}</section>`;
}
function render() {
  if (!state) return setup();
  const actNumber = state.destination || state.phase === 'destination' ? '03' :
    state.miles < data.routes.outbound.at(-1).mile ? '01' : '02';
  main.innerHTML = `${alertMarkup()}<section class="game-heading"><div><p class="eyebrow">EXPEDITION LOG / TURN ${state.turns} / ${esc(data.config.vehicles.find(v => v.id === state.vehicle).name.toUpperCase())}</p><h1 id="stage-title" tabindex="-1">${sceneNames[state.phase]}</h1></div>${button('New run', 'new', 'class="quiet"')}</section>
    <nav class="act-nav" aria-label="Expedition acts"><span class="${actNumber === '01' ? 'active' : ''}">01 &nbsp; THE DESERT</span><span class="${actNumber === '02' ? 'active' : ''}">02 &nbsp; THE EXPO</span><span class="${actNumber === '03' ? 'active' : ''}">03 &nbsp; THE EAST COAST</span></nav>
    ${party()}<div class="game-grid">${resources()}<div class="stage">${state.event ? eventPanel() : ''}${['outbound', 'eastbound'].includes(state.phase) ? travel() : state.phase === 'expo' ? expo() : state.phase === 'destination' ? chooseDestination() : end()}</div></div>
    ${map(state)}<div class="journal-grid"><section class="journal"><p class="eyebrow">THE PAPER TRAIL</p><h2>Notes from the road.</h2><ol>${state.log.slice(0, 12).map(l => `<li>${esc(l)}</li>`).join('')}</ol></section>${tombstones()}</div>${communityPanel(state.destination)}`;
}
function showSubmission(container, kind, fields) {
  const link = document.createElement('a');
  link.className = 'submission'; link.href = submissionUrl(kind, fields); link.target = '_blank'; link.rel = 'noopener noreferrer';
  link.textContent = 'Review & submit on GitHub (public) ↗';
  container.replaceChildren(link);
}
main.addEventListener('change', event => {
  if (event.target.id === 'pace') perform({ type: 'pace', id: event.target.value });
});
function perform(action) {
  if (busy) return;
  busy = true;
  const oldPhase = state.phase;
  try {
    state = act(state, action, data); persist(); render();
    if (state.event) document.querySelector('#event-title').focus();
    else if (oldPhase !== state.phase) document.querySelector('#stage-title').focus();
    else {
      const target = action.type === 'pace' ? document.querySelector('#pace') :
        document.querySelector(`[data-action="${action.type}"]${action.id ? `[data-id="${action.id}"]` : ''}:not(:disabled)`);
      (target || document.querySelector('.stage button:not(:disabled)'))?.focus();
    }
  } catch (error) {
    notice = error.message; render(); document.querySelector('#notice').scrollIntoView({ block: 'nearest' });
  } finally { busy = false; }
}
main.addEventListener('click', event => {
  const control = event.target.closest('button[data-action]');
  if (!control) return;
  const action = control.dataset.action;
  if (action === 'resume') { state = saved; render(); document.querySelector('#stage-title').focus(); }
  else if (action === 'new') {
    if (!confirm('Erase this run and return to setup? This cannot be undone.')) return;
    try { localStorage.removeItem(key); notice = ''; }
    catch { notice = 'Could not erase the saved run: browser storage is blocked. A new run will replace it when storage is available.'; }
    state = null; saved = null; render(); main.focus();
  } else if (action === 'submit-score') {
    const name = document.querySelector('#score-name').value.trim();
    if (!name) { document.querySelector('#score-name').setCustomValidity('Enter a public trail name.'); document.querySelector('#score-name').reportValidity(); return; }
    document.querySelector('#score-name').setCustomValidity('');
    showSubmission(document.querySelector('#submission-link'), 'score', { 'trail-name': name, destination: state.destination, score: String(score(state, data)) });
  } else if (action === 'submit-failure') {
    const epitaph = document.querySelector('#failure-epitaph').value.trim();
    if (!epitaph) { document.querySelector('#failure-epitaph').setCustomValidity('Enter an epitaph.'); document.querySelector('#failure-epitaph').reportValidity(); return; }
    document.querySelector('#failure-epitaph').setCustomValidity('');
    showSubmission(document.querySelector('#submission-link'), 'tombstone', { 'trail-name': alive(state)[0]?.name || state.party[0].name, location: location(state, data).id, epitaph });
  } else if (action === 'submit-death') {
    const i = Number(control.dataset.index), d = state.deaths[i];
    const epitaph = document.querySelector(`#epitaph-${i}`).value.trim();
    if (!epitaph) { document.querySelector(`#epitaph-${i}`).setCustomValidity('Enter an epitaph.'); document.querySelector(`#epitaph-${i}`).reportValidity(); return; }
    document.querySelector(`#epitaph-${i}`).setCustomValidity('');
    showSubmission(document.querySelector(`#death-link-${i}`), 'tombstone', { 'trail-name': d.name, location: d.location, epitaph });
  } else perform({ type: action, id: control.dataset.id, index: Number(control.dataset.index) });
});
document.querySelector('#help-button').addEventListener('click', () => document.querySelector('#help').showModal());

async function load(path) {
  const response = await fetch(new URL(`../data/${path}.json`, import.meta.url));
  if (!response.ok) throw new Error(`Could not load ${path} (${response.status}).`);
  return response.json();
}
async function boot() {
  try {
    const [config, routes, events] = await Promise.all(['config', 'routes', 'events'].map(load));
    data = { config, routes, events, community: { tombstones: [], scores: [] } };
    try {
      const community = await load('community');
      if (!Array.isArray(community.tombstones) || !Array.isArray(community.scores) ||
          !community.tombstones.every(t => validEntry(t, 'tombstone', routes)) || !community.scores.every(s => validEntry(s, 'score', routes))) throw new Error('Community data is malformed.');
      data.community = community;
    } catch (error) { communityNotice = `Community records unavailable: ${error.message} You can still play.`; }
    try { const raw = localStorage.getItem(key); if (raw) saved = restore(raw, data); }
    catch (error) { notice = `Save not loaded: ${error.message} Start a new run to continue.`; }
    render();
  } catch (error) {
    main.replaceChildren();
    const heading = document.createElement('h1'), p = document.createElement('p'), retry = document.createElement('button');
    heading.textContent = 'The trail is temporarily closed.';
    p.textContent = `${error.message} Serve this site over HTTP, then reload.`;
    retry.textContent = 'Try again'; retry.addEventListener('click', boot);
    main.append(heading, p, retry);
  }
}
boot();
