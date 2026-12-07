import { fetchIncidents, ack } from './api.js';

const REFRESH_MS = 2000;

const board = document.querySelector('[data-testid="board"]');
const list = document.querySelector('[data-testid="incident-list"]');

const ackedIds = new Set();
const pendingAckIds = new Set();

let currentIncidents = [];
let lastSignature = null;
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

function escapeHtml(value) {
  return String(value ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

function formatLocalTime(iso) {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return String(iso ?? '');
  return timeFormatter.format(date);
}

function signatureFor(incidents) {
  return incidents
    .map((i) => `${i.id}|${i.openedAt}|${ackedIds.has(i.id) ? 1 : 0}|${pendingAckIds.has(i.id) ? 1 : 0}`)
    .join('\n');
}

function render(incidents, force = false) {
  const loader = board.querySelector('[data-testid="loader"]');
  if (loader) loader.remove();

  const existingEmpty = board.querySelector('[data-testid="empty"]');

  if (incidents.length === 0) {
    list.hidden = true;
    list.innerHTML = '';
    lastSignature = '';
    if (!existingEmpty) {
      const empty = document.createElement('p');
      empty.dataset.testid = 'empty';
      empty.className = 'empty';
      empty.textContent = 'No incidents right now.';
      board.appendChild(empty);
    }
    return;
  }

  if (existingEmpty) existingEmpty.remove();
  list.hidden = false;

  const sig = signatureFor(incidents);
  if (!force && sig === lastSignature) return;
  lastSignature = sig;

  list.innerHTML = incidents
    .map((i) => {
      const isAcked = ackedIds.has(i.id);
      const isPending = pendingAckIds.has(i.id);
      const actionHtml = isAcked
        ? '<span class="acked" data-testid="acked">Acked</span>'
        : `<button type="button" class="ack-btn" data-testid="ack"${isPending ? ' disabled' : ''}>${isPending ? 'Acking…' : 'Ack'}</button>`;
      return `<li data-testid="incident-row" data-id="${escapeHtml(i.id)}" class="row ${escapeHtml(i.severity)}${isAcked ? ' is-acked' : ''}">
        <span class="id">${escapeHtml(i.id)}</span>
        <span class="sev">${escapeHtml(i.severity)}</span>
        <span class="what">${escapeHtml(i.service)} · ${escapeHtml(i.region)} · ${escapeHtml(i.summary)}</span>
        <time datetime="${escapeHtml(i.openedAt)}">${escapeHtml(formatLocalTime(i.openedAt))}</time>
        <span class="actions">${actionHtml}</span>
      </li>`;
    })
    .join('');
}

list.addEventListener('click', async (event) => {
  const btn = event.target.closest('[data-testid="ack"]');
  if (!btn) return;
  const row = btn.closest('[data-testid="incident-row"]');
  const id = row?.dataset.id;
  if (!id || ackedIds.has(id) || pendingAckIds.has(id)) return;

  pendingAckIds.add(id);
  render(currentIncidents, true);
  try {
    await ack(id);
    ackedIds.add(id);
  } catch (err) {
    console.error('ack failed', id, err);
  } finally {
    pendingAckIds.delete(id);
    render(currentIncidents, true);
  }
});

async function refresh() {
  if (inFlight) return;
  inFlight = true;
  try {
    const page = await fetchIncidents();
    currentIncidents = Array.isArray(page.incidents) ? page.incidents : [];
    loaded = true;
    render(currentIncidents);
  } catch (err) {
    console.error('refresh failed', err);
    if (!loaded) render([]);
  } finally {
    inFlight = false;
  }
}

await refresh();
setInterval(refresh, REFRESH_MS);
