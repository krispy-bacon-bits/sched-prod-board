import { fetchIncidents, ack } from './api.js';

const REFRESH_MS = 2000;

const board = document.querySelector('[data-testid="board"]');
const list = document.querySelector('[data-testid="incident-list"]');
const newBar = document.querySelector('[data-testid="new-bar"]');

const displayedIds = new Set();
const ackedIds = new Set();
const pendingAckIds = new Set();

let pendingIncidents = [];
let hasInitialList = false;
let loaded = false;
let inFlight = false;

const timeFormatter = new Intl.DateTimeFormat(undefined, {
  day: '2-digit',
  month: '2-digit',
  year: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
  second: '2-digit',
  hourCycle: 'h23',
  timeZoneName: 'short',
});

function formatLocalTime(iso) {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return String(iso ?? '');
  return timeFormatter.format(date);
}

function buildActionElement(id) {
  if (ackedIds.has(id)) {
    const badge = document.createElement('span');
    badge.className = 'acked';
    badge.dataset.testid = 'acked';
    badge.textContent = 'Acked';
    return badge;
  }
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className = 'ack-btn';
  btn.dataset.testid = 'ack';
  const isPending = pendingAckIds.has(id);
  btn.disabled = isPending;
  btn.textContent = isPending ? 'Acking…' : 'Ack';
  return btn;
}

function createRowElement(incident) {
  const li = document.createElement('li');
  li.dataset.testid = 'incident-row';
  li.dataset.id = incident.id;
  li.className = `row ${incident.severity}${ackedIds.has(incident.id) ? ' is-acked' : ''}`;

  const idSpan = document.createElement('span');
  idSpan.className = 'id';
  idSpan.textContent = incident.id;

  const sevSpan = document.createElement('span');
  sevSpan.className = 'sev';
  sevSpan.textContent = incident.severity;

  const whatSpan = document.createElement('span');
  whatSpan.className = 'what';
  whatSpan.textContent = `${incident.service} · ${incident.region} · ${incident.summary}`;

  const timeEl = document.createElement('time');
  timeEl.setAttribute('datetime', incident.openedAt);
  timeEl.textContent = formatLocalTime(incident.openedAt);

  const actionsSpan = document.createElement('span');
  actionsSpan.className = 'actions';
  actionsSpan.appendChild(buildActionElement(incident.id));

  li.append(idSpan, sevSpan, whatSpan, timeEl, actionsSpan);
  return li;
}

function updateRowAction(id) {
  const row = list.querySelector(`[data-testid="incident-row"][data-id="${CSS.escape(id)}"]`);
  if (!row) return;
  row.classList.toggle('is-acked', ackedIds.has(id));
  const actions = row.querySelector('.actions');
  if (actions) actions.replaceChildren(buildActionElement(id));
}

function removeLoader() {
  const loader = board.querySelector('[data-testid="loader"]');
  if (loader) loader.remove();
}

function showEmptyState() {
  list.hidden = true;
  if (!board.querySelector('[data-testid="empty"]')) {
    const empty = document.createElement('p');
    empty.dataset.testid = 'empty';
    empty.className = 'empty';
    empty.textContent = 'No incidents right now.';
    board.appendChild(empty);
  }
}

function hideEmptyState() {
  const empty = board.querySelector('[data-testid="empty"]');
  if (empty) empty.remove();
}

function updateNewBar() {
  const count = pendingIncidents.length;
  if (count > 0) {
    newBar.textContent = `${count} new · Show`;
    newBar.hidden = false;
  } else {
    newBar.textContent = '';
    newBar.hidden = true;
  }
}

function renderInitial(incidents) {
  removeLoader();
  if (incidents.length === 0) {
    showEmptyState();
    return;
  }
  hideEmptyState();
  list.hidden = false;
  const fragment = document.createDocumentFragment();
  for (const incident of incidents) {
    if (displayedIds.has(incident.id)) continue;
    displayedIds.add(incident.id);
    fragment.appendChild(createRowElement(incident));
  }
  list.appendChild(fragment);
  hasInitialList = true;
}

function applyIncoming(incidents) {
  if (!hasInitialList) {
    renderInitial(incidents);
    return;
  }
  const queued = [];
  for (const incident of incidents) {
    if (!displayedIds.has(incident.id)) queued.push(incident);
  }
  pendingIncidents = queued;
  updateNewBar();
}

newBar.addEventListener('click', () => {
  if (pendingIncidents.length === 0) return;
  hideEmptyState();
  list.hidden = false;
  const newRows = [];
  for (const incident of pendingIncidents) {
    if (displayedIds.has(incident.id)) continue;
    displayedIds.add(incident.id);
    newRows.push(createRowElement(incident));
  }
  if (newRows.length > 0) {
    list.prepend(...newRows);
  }
  pendingIncidents = [];
  updateNewBar();
});

list.addEventListener('click', async (event) => {
  const btn = event.target.closest('[data-testid="ack"]');
  if (!btn) return;
  const row = btn.closest('[data-testid="incident-row"]');
  const id = row?.dataset.id;
  if (!id || ackedIds.has(id) || pendingAckIds.has(id)) return;

  pendingAckIds.add(id);
  updateRowAction(id);
  try {
    await ack(id);
    ackedIds.add(id);
  } catch (err) {
    console.error('ack failed', id, err);
  } finally {
    pendingAckIds.delete(id);
    updateRowAction(id);
  }
});

async function refresh() {
  if (inFlight) return;
  inFlight = true;
  try {
    const page = await fetchIncidents();
    const incidents = Array.isArray(page.incidents) ? page.incidents : [];
    loaded = true;
    applyIncoming(incidents);
  } catch (err) {
    console.error('refresh failed', err);
    if (!loaded) {
      removeLoader();
      showEmptyState();
    }
  } finally {
    inFlight = false;
  }
}

await refresh();
setInterval(refresh, REFRESH_MS);
