const el = (id) => document.getElementById(id);

const AUTO_SPIN_DELAY_MS = 500;

let sessionId = null;
let autoSpinning = false;
let autoTimer = null;
let spinInFlight = false;
let publishedItems = [];
let previewItems = [];
let lastBiggestWinRoundId = "";

function newIdempotencyKey() {
  if (crypto.randomUUID) return crypto.randomUUID();
  return `${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

function sleep(ms) {
  return new Promise((resolve) => {
    autoTimer = setTimeout(resolve, ms);
  });
}

async function api(path, opts = {}) {
  const res = await fetch(path, {
    headers: { "Content-Type": "application/json", ...(opts.headers || {}) },
    ...opts,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || res.statusText);
  }
  return data;
}

function showError(msg) {
  const box = el("error");
  if (!msg) {
    box.hidden = true;
    box.textContent = "";
    return;
  }
  box.hidden = false;
  box.textContent = msg;
}

function setAutoSpin(active) {
  autoSpinning = active;
  const btn = el("btn-auto");
  btn.setAttribute("aria-pressed", active ? "true" : "false");
  btn.textContent = active ? "Стоп" : "Авто";
  btn.classList.toggle("active", active);
  if (!active && autoTimer) {
    clearTimeout(autoTimer);
    autoTimer = null;
  }
}

function stopAutoSpin() {
  setAutoSpin(false);
}

function renderSession(session) {
  const kind = session.kind || "STANDARD";
  el("session-kind").textContent = kind;
  el("session-kind").classList.toggle("preview", kind === "PREVIEW");
  el("preview-banner").hidden = kind !== "PREVIEW";
  document.body.classList.toggle("preview-mode", kind === "PREVIEW");

  el("balance").textContent = session.balance + " VC";
  el("stake").textContent = session.stake_per_spin + " VC";
  el("rounds").textContent = session.round_count;
  el("biggest-win").textContent = (session.biggest_win || "0.0000") + " VC";
  el("session-id").textContent = session.id;
  sessionId = session.id;
  el("btn-spin").disabled = autoSpinning;
  el("btn-auto").disabled = false;
}

function renderGrid(grid) {
  const root = el("reels");
  root.innerHTML = "";
  if (!grid || !grid.length) return;
  for (let r = 0; r < grid.length; r++) {
    const reel = document.createElement("div");
    reel.className = "reel";
    for (let y = 0; y < grid[r].length; y++) {
      const cell = document.createElement("div");
      const sym = grid[r][y];
      cell.className = "cell";
      if (sym === "SCATTER") cell.classList.add("scatter");
      if (sym === "WILD") cell.classList.add("wild");
      cell.textContent = sym;
      reel.appendChild(cell);
    }
    root.appendChild(reel);
  }
}

function renderRound(round) {
  renderGrid(round.base.grid);
  const bonus = (round.bonus || [])
    .map((b, i) => `  FS#${i + 1} payout=${b.spin_payout} scatter=${b.scatter_count} wins=${b.standard_win_count} phase=${b.phase}`)
    .join("\n");
  el("round-log").textContent = [
    `id=${round.id}  key=${round.idempotency_key}`,
    `stake=${round.paid_stake}  payout=${round.total_payout}  net=${round.net_result}`,
    `balance_after=${round.balance_after}`,
    `base stops=${JSON.stringify(round.base.stops)} scatter=${round.base.scatter_count} wins=${round.base.standard_win_count} fs_grant=${round.base.free_spins_grant}`,
    `base payout=${round.base.spin_payout}`,
    bonus ? `bonus:\n${bonus}` : "bonus: none",
  ].join("\n");
}

function renderRounds(items, biggestWinRoundId) {
  const list = el("rounds-list");
  list.innerHTML = "";
  const ordered = (items || []).slice().reverse();
  if (!ordered.length) {
    list.innerHTML = "<li class=\"empty\">Пока нет раундов</li>";
    return;
  }
  for (const round of ordered) {
    const li = document.createElement("li");
    if (biggestWinRoundId && round.id === biggestWinRoundId) {
      li.classList.add("biggest");
    }
    li.innerHTML = `<button type="button" data-round="${round.id}">#${round.round_index}</button>` +
      `<span>net ${round.net_result}</span>` +
      `<span>pay ${round.total_payout}</span>`;
    list.appendChild(li);
  }
}

function renderLedger(items) {
  const list = el("ledger-list");
  list.innerHTML = "";
  const ordered = (items || []).slice().reverse();
  if (!ordered.length) {
    list.innerHTML = "<li class=\"empty\">Ledger пуст</li>";
    return;
  }
  for (const entry of ordered) {
    const li = document.createElement("li");
    li.innerHTML =
      `<code>${entry.type}</code>` +
      `<strong>${entry.amount}</strong>` +
      `<span>${entry.round_id ? "round " + entry.round_id.slice(0, 8) : "—"}</span>`;
    list.appendChild(li);
  }
}

async function refreshHistory() {
  if (!sessionId) return;
  const [rounds, ledger] = await Promise.all([
    api(`/api/v1/sessions/${sessionId}/rounds`),
    api(`/api/v1/sessions/${sessionId}/ledger`),
  ]);
  renderRounds(rounds.items, lastBiggestWinRoundId);
  renderLedger(ledger.items);
}

function fillModelSelect() {
  const source = el("source").value;
  const select = el("catalog");
  select.innerHTML = "";
  if (source === "preview") {
    for (const item of previewItems) {
      const opt = document.createElement("option");
      opt.value = item.snapshot_id;
      opt.textContent = `${item.label} (rev ${item.draft_revision})`;
      select.appendChild(opt);
    }
  } else {
    for (const item of publishedItems) {
      const opt = document.createElement("option");
      opt.value = item.version_id;
      opt.textContent = `${item.label} (${item.mode})`;
      select.appendChild(opt);
    }
  }
}

async function loadCatalogs() {
  const [published, previews] = await Promise.all([
    api("/api/v1/catalog"),
    api("/api/v1/preview-snapshots"),
  ]);
  publishedItems = published.items || [];
  previewItems = previews.items || [];
  fillModelSelect();
}

async function newSession() {
  stopAutoSpin();
  showError("");
  const source = el("source").value;
  let data;
  if (source === "preview") {
    const snapshot_id = el("catalog").value;
    if (!snapshot_id) throw new Error("нет preview snapshot");
    data = await api("/api/v1/preview-sessions", {
      method: "POST",
      body: JSON.stringify({ snapshot_id }),
    });
  } else {
    const version_id = el("catalog").value;
    data = await api("/api/v1/sessions", {
      method: "POST",
      body: JSON.stringify({ version_id }),
    });
  }
  lastBiggestWinRoundId = data.session.biggest_win_round_id || "";
  renderSession(data.session);
  renderLedger(data.ledger || []);
  renderRounds([]);
  el("reels").innerHTML = "";
  const tip = data.session.kind === "PREVIEW"
    ? "PREVIEW-сессия создана. Нажмите Spin или Авто."
    : "Сессия создана. Нажмите Spin или Авто.";
  el("round-log").textContent = tip;
}

async function spinOnce() {
  if (!sessionId || spinInFlight) return null;
  spinInFlight = true;
  try {
    const key = newIdempotencyKey();
    const data = await api(`/api/v1/sessions/${sessionId}/spins`, {
      method: "POST",
      headers: { "Idempotency-Key": key },
      body: JSON.stringify({ idempotency_key: key }),
    });
    lastBiggestWinRoundId = data.session.biggest_win_round_id || "";
    renderSession(data.session);
    renderRound(data.round);
    await refreshHistory();
    return data;
  } finally {
    spinInFlight = false;
  }
}

async function spin() {
  showError("");
  if (!sessionId || autoSpinning) return;
  await spinOnce();
}

async function autoSpinLoop() {
  while (autoSpinning) {
    try {
      showError("");
      await spinOnce();
    } catch (err) {
      showError(err.message);
      stopAutoSpin();
      el("btn-spin").disabled = !sessionId;
      break;
    }
    if (!autoSpinning) break;
    await sleep(AUTO_SPIN_DELAY_MS);
  }
  el("btn-spin").disabled = !sessionId;
}

function toggleAutoSpin() {
  if (!sessionId) return;
  if (autoSpinning) {
    stopAutoSpin();
    el("btn-spin").disabled = false;
    return;
  }
  setAutoSpin(true);
  el("btn-spin").disabled = true;
  autoSpinLoop().catch((e) => {
    showError(e.message);
    stopAutoSpin();
    el("btn-spin").disabled = !sessionId;
  });
}

async function openRound(roundId) {
  showError("");
  if (!sessionId || !roundId) return;
  const round = await api(`/api/v1/sessions/${sessionId}/rounds/${roundId}`);
  renderRound(round);
}

el("btn-session").addEventListener("click", () => {
  newSession().catch((e) => showError(e.message));
});
el("btn-spin").addEventListener("click", () => {
  spin().catch((e) => showError(e.message));
});
el("btn-auto").addEventListener("click", () => {
  toggleAutoSpin();
});
el("source").addEventListener("change", () => {
  fillModelSelect();
});
el("rounds-list").addEventListener("click", (ev) => {
  const btn = ev.target.closest("button[data-round]");
  if (!btn) return;
  openRound(btn.getAttribute("data-round")).catch((e) => showError(e.message));
});

loadCatalogs().catch((e) => showError(e.message));
