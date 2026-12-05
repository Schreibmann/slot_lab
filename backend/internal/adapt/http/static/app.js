const el = (id) => document.getElementById(id);

const AUTO_SPIN_DELAY_MS = 500;

let sessionId = null;
let autoSpinning = false;
let autoTimer = null;
let spinInFlight = false;
let publishedItems = [];
let previewItems = [];
let lastBiggestWinRoundId = "";

let labModelId = "";
let labDraftId = "";
let labSnapshotId = "";
let labReportId = "";
let labSimJobId = "";
let labSimTimer = null;

function newIdempotencyKey() {
  if (crypto.randomUUID) return crypto.randomUUID();
  return `${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

function sleep(ms) {
  return new Promise((resolve) => {
    autoTimer = setTimeout(resolve, ms);
  });
}

function labToken() {
  const input = el("lab-token");
  if (!input) return "";
  return input.value.trim();
}

async function api(path, opts = {}) {
  const headers = { "Content-Type": "application/json", ...(opts.headers || {}) };
  const token = labToken();
  if (token) headers["X-Lab-Token"] = token;
  const res = await fetch(path, {
    headers,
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

function setTab(name) {
  const isLab = name === "lab";
  el("panel-emulator").hidden = isLab;
  el("panel-lab").hidden = !isLab;
  el("page-title").textContent = isLab ? "Math Lab" : "Эмулятор";
  el("page-lead").textContent = isLab
    ? "Шаблоны, exact analysis, сравнение отчётов и Monte Carlo jobs."
    : "Серверные исходы, виртуальные кредиты (VC). Без реальных денег.";
  document.querySelectorAll(".tab").forEach((btn) => {
    const on = btn.getAttribute("data-tab") === name;
    btn.classList.toggle("active", on);
    btn.setAttribute("aria-pressed", on ? "true" : "false");
  });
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

function fillSimVersionSelect() {
  const select = el("lab-sim-version");
  select.innerHTML = "";
  for (const item of publishedItems) {
    const opt = document.createElement("option");
    opt.value = item.version_id;
    opt.textContent = `${item.label} (${item.mode})`;
    select.appendChild(opt);
  }
}

function updateLabIds() {
  el("lab-model-id").textContent = labModelId || "—";
  el("lab-draft-id").textContent = labDraftId || "—";
  el("lab-snapshot-id").textContent = labSnapshotId || "—";
  el("lab-report-id").textContent = labReportId || "—";
  el("btn-lab-analyze").disabled = !labSnapshotId;
}

function formatMetrics(metrics) {
  if (!metrics || typeof metrics !== "object") return String(metrics);
  const keys = Object.keys(metrics).sort();
  return keys.map((k) => `${k}: ${JSON.stringify(metrics[k])}`).join("\n");
}

async function loadCatalogs() {
  const [published, previews] = await Promise.all([
    api("/api/v1/catalog"),
    api("/api/v1/preview-snapshots"),
  ]);
  publishedItems = published.items || [];
  previewItems = previews.items || [];
  fillModelSelect();
  fillSimVersionSelect();
}

async function loadTemplates() {
  const data = await api("/api/v1/templates");
  const select = el("lab-template");
  select.innerHTML = "";
  for (const item of data.items || []) {
    const opt = document.createElement("option");
    opt.value = item.id;
    opt.textContent = `${item.id} — ${item.label || item.name || item.id}`;
    select.appendChild(opt);
  }
  const preferred = [...select.options].find((o) => o.value.includes("3x3"));
  if (preferred) select.value = preferred.value;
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

async function labCreateFromTemplate() {
  showError("");
  const template_id = el("lab-template").value;
  const name = el("lab-model-name").value.trim() || "Lab draft";
  const data = await api("/api/v1/models/from-template", {
    method: "POST",
    body: JSON.stringify({ name, template_id }),
  });
  labModelId = data.model.id;
  labDraftId = data.draft.id;
  const snap = await api(`/api/v1/drafts/${labDraftId}/snapshots`, { method: "POST" });
  labSnapshotId = snap.id;
  labReportId = "";
  updateLabIds();
  el("lab-metrics").textContent = `Snapshot ${labSnapshotId} готов. Можно запускать Exact analyze (3×3 быстрее 3×5).`;
  el("lab-left-id").value = "";
  el("lab-right-id").value = "";
}

async function labAnalyze() {
  showError("");
  if (!labSnapshotId) throw new Error("нет snapshot");
  el("lab-metrics").textContent = "Exact analyze… (может занять время на 3×5)";
  const report = await api(`/api/v1/snapshots/${labSnapshotId}/analyze`, { method: "POST" });
  labReportId = report.id;
  updateLabIds();
  el("lab-metrics").textContent = [
    `report=${report.id}`,
    `algorithm=${report.algorithm}`,
    `evidence=${report.evidence_class}`,
    `hash=${report.content_hash}`,
    "",
    formatMetrics(report.metrics),
  ].join("\n");
  if (!el("lab-left-id").value) {
    el("lab-left-id").value = report.id;
  } else if (!el("lab-right-id").value) {
    el("lab-right-id").value = report.id;
  }
}

async function labCompare() {
  showError("");
  const left_id = el("lab-left-id").value.trim();
  const right_id = el("lab-right-id").value.trim();
  if (!left_id || !right_id) throw new Error("нужны left_id и right_id");
  const out = await api("/api/v1/analysis/compare", {
    method: "POST",
    body: JSON.stringify({ left_id, right_id }),
  });
  const deltas = Object.keys(out.deltas || {})
    .sort()
    .map((k) => `${k}: ${out.deltas[k]}`)
    .join("\n");
  el("lab-compare-out").textContent = [
    `same_model=${out.same_model}  same_content_hash=${out.same_content_hash}`,
    `left_hash=${out.left_content_hash}`,
    `right_hash=${out.right_content_hash}`,
    "",
    deltas || "(no deltas)",
  ].join("\n");
}

function stopSimPoll() {
  if (labSimTimer) {
    clearTimeout(labSimTimer);
    labSimTimer = null;
  }
}

function renderSimJob(job) {
  el("lab-sim-out").textContent = JSON.stringify(job, null, 2);
  const done = job.status === "COMPLETED" || job.status === "FAILED" || job.status === "CANCELLED";
  el("btn-lab-sim-refresh").disabled = !labSimJobId;
  if (!done && labSimJobId) {
    stopSimPoll();
    labSimTimer = setTimeout(() => {
      labRefreshSim().catch((e) => showError(e.message));
    }, 700);
  }
}

async function labStartSim() {
  showError("");
  stopSimPoll();
  const version_id = el("lab-sim-version").value;
  const trial_count = Number(el("lab-sim-trials").value) || 1000;
  const seed = Number(el("lab-sim-seed").value) || 1;
  if (!version_id) throw new Error("нет catalog version");
  const job = await api("/api/v1/simulation-jobs", {
    method: "POST",
    body: JSON.stringify({ version_id, trial_count, seed, start_index: 0 }),
  });
  labSimJobId = job.id;
  renderSimJob(job);
}

async function labRefreshSim() {
  showError("");
  if (!labSimJobId) throw new Error("нет job");
  const job = await api(`/api/v1/simulation-jobs/${labSimJobId}`);
  renderSimJob(job);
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

document.querySelectorAll(".tab").forEach((btn) => {
  btn.addEventListener("click", () => setTab(btn.getAttribute("data-tab")));
});

el("btn-lab-create").addEventListener("click", () => {
  labCreateFromTemplate().catch((e) => showError(e.message));
});
el("btn-lab-analyze").addEventListener("click", () => {
  labAnalyze().catch((e) => showError(e.message));
});
el("btn-lab-compare").addEventListener("click", () => {
  labCompare().catch((e) => showError(e.message));
});
el("btn-lab-sim").addEventListener("click", () => {
  labStartSim().catch((e) => showError(e.message));
});
el("btn-lab-sim-refresh").addEventListener("click", () => {
  labRefreshSim().catch((e) => showError(e.message));
});

const savedToken = sessionStorage.getItem("slotlab_gate_token") || "";
if (savedToken) el("lab-token").value = savedToken;
el("lab-token").addEventListener("change", () => {
  sessionStorage.setItem("slotlab_gate_token", labToken());
  loadCatalogs().catch((e) => showError(e.message));
});

async function bootFromQuery() {
  const q = new URLSearchParams(window.location.search);
  const version = q.get("version");
  const snapshot = q.get("snapshot");
  if (!version && !snapshot) return;
  setTab("emulator");
  if (snapshot) {
    el("source").value = "preview";
    fillModelSelect();
    el("catalog").value = snapshot;
    if (![...el("catalog").options].some((o) => o.value === snapshot)) {
      const opt = document.createElement("option");
      opt.value = snapshot;
      opt.textContent = snapshot;
      el("catalog").appendChild(opt);
      el("catalog").value = snapshot;
    }
  } else if (version) {
    el("source").value = "published";
    fillModelSelect();
    el("catalog").value = version;
    if (![...el("catalog").options].some((o) => o.value === version)) {
      const opt = document.createElement("option");
      opt.value = version;
      opt.textContent = version;
      el("catalog").appendChild(opt);
      el("catalog").value = version;
    }
  }
  await newSession();
}

updateLabIds();
Promise.all([loadCatalogs(), loadTemplates()])
  .then(() => bootFromQuery())
  .catch((e) => showError(e.message));
