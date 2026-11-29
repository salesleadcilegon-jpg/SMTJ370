import { createMeadowWorldEngine } from "./voxel/meadow_engine.js";
import { createCharacterBuilderController } from "./character_builder.js";
import { createMultiplayerClient } from "./multiplayer_client.js";

const urlParams = new URLSearchParams(location.search);
const isOgCapture = urlParams.get("og") === "1";
if (isOgCapture) {
  document.body.dataset.ogCapture = "1";
}

const worldCanvas = document.getElementById("world-canvas");
const islandBrandSub = document.getElementById("island-brand-sub");

const hoverCard = document.getElementById("hover-card");
const hoverName = document.getElementById("hover-name");
const hoverFeed = document.getElementById("hover-feed");
const hoverStatus = document.getElementById("hover-status");
const weaveToast = document.getElementById("weave-toast");

const camPanBtn = document.getElementById("cam-pan-btn");
const camOrbitBtn = document.getElementById("cam-orbit-btn");
const camWalkBtn = document.getElementById("cam-walk-btn");
const recenterBtn = document.getElementById("recenter-btn");
const recenterCompass = document.getElementById("recenter-compass");
const avatarBtn = document.getElementById("avatar-btn");
const avatarBtnLabel = document.getElementById("avatar-btn-label");
const avatarSwatchDot = document.getElementById("avatar-swatch-dot");
const onlinePill = document.getElementById("online-pill");
const onlineCountEl = document.getElementById("online-count");
const interactPromptBtn = document.getElementById("interact-prompt");
const interactKeyEl = document.getElementById("interact-key");
const interactLabelEl = document.getElementById("interact-label");
const walkEscHintBtn = document.getElementById("walk-esc-hint");
const avatarDialog = document.getElementById("avatar-dialog");

const walkJoystick = document.getElementById("walk-joystick");
const walkJoystickKnob = document.getElementById("walk-joystick-knob");
const walkJoyUp = document.getElementById("walk-joy-up");
const walkJoyDown = document.getElementById("walk-joy-down");
const walkJoyLeft = document.getElementById("walk-joy-left");
const walkJoyRight = document.getElementById("walk-joy-right");

// Hologram Inspector DOM
const holoPanel = document.getElementById("smt-hologram-panel");
const holoPrevBtn = document.getElementById("holo-prev-btn");
const holoNextBtn = document.getElementById("holo-next-btn");
const holoBuildingBtn = document.getElementById("holo-building-btn");
const holoCloseBtn = document.getElementById("holo-close-btn");
const holoAvatarWrap = document.getElementById("holo-avatar-wrap");
const holoNik = document.getElementById("holo-nik");
const holoName = document.getElementById("holo-name");
const holoSummarySub = document.getElementById("holo-summary-sub");
const holoEditCharBtn = document.getElementById("holo-edit-char-btn");
const holoTabSales = document.getElementById("holo-tab-sales");
const holoTabTargets = document.getElementById("holo-tab-targets");
const holoViewSales = document.getElementById("holo-view-sales");
const holoViewTargets = document.getElementById("holo-view-targets");
const holoKpiGrid = document.getElementById("holo-kpi-grid");
const holoWeeklyTotal = document.getElementById("holo-weekly-total");
const holoWeeklyBars = document.getElementById("holo-weekly-bars");
const holoTargetFoot = document.getElementById("holo-target-foot");
const holoTargetsSummary = document.getElementById("holo-targets-summary");
const holoTargetsTbody = document.getElementById("holo-targets-tbody");

// SMT Login Dialog DOM
const smtLoginDialog = document.getElementById("smt-login-dialog");
const smtLoginForm = document.getElementById("smt-login-form");
const smtLoginUsername = document.getElementById("smt-login-username");
const smtLoginPassword = document.getElementById("smt-login-password");
const smtLoginTogglePw = document.getElementById("smt-login-toggle-pw");
const smtLoginError = document.getElementById("smt-login-error");
const smtLoginCloseBtn = document.getElementById("smt-login-close-btn");
const smtLoginCancelBtn = document.getElementById("smt-login-cancel-btn");
const smtLoginSubmitBtn = document.getElementById("smt-login-submit-btn");

// Directory Dock DOM
const smtDirectory = document.getElementById("smt-directory");
const smtSearchInput = document.getElementById("smt-search-input");
const smtDirCloseBtn = document.getElementById("smt-dir-close-btn");
const smtDirectoryList = document.getElementById("smt-directory-list");
const smtDockToggleBtn = document.getElementById("smt-dock-toggle-btn");
const smtDockLabel = document.getElementById("smt-dock-label");

const NUM_ID = new Intl.NumberFormat("id-ID");

function formatRp(val) {
  if (val === null || val === undefined || !Number.isFinite(val)) return "-";
  const sign = val < 0 ? "-" : "";
  return `${sign}Rp ${NUM_ID.format(Math.abs(Math.round(val)))}`;
}

function getInitials(name) {
  const parts = String(name || "SMT").trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "SM";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
}

let worldData = null;
let selectedVillagerData = null;
let activeHoloTab = "sales";
// Session token lives strictly in JS memory (never written to localStorage/sessionStorage)
let smtAuthSession = null;
let lastAvatarSavedFlag = false;
let hoveringChar = false;
let toastTimer = null;

const VISITOR_STORAGE_KEY = "island_j370_visitor_token_v1";
let cachedVisitorToken = (() => {
  try {
    return typeof localStorage !== "undefined" ? localStorage.getItem(VISITOR_STORAGE_KEY) : null;
  } catch {
    return null;
  }
})();

const CLIENT_TIMEZONE = (() => {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || "";
  } catch {
    return "";
  }
})();

function storeVisitorToken(token) {
  if (typeof token !== "string" || !token.includes(".")) return;
  cachedVisitorToken = token;
  try {
    if (typeof localStorage !== "undefined") {
      localStorage.setItem(VISITOR_STORAGE_KEY, token);
    }
  } catch {
    // ignore storage limits inside iframes
  }
}

function buildVisitorHeaders(extra = {}) {
  const headers = { ...extra };
  if (cachedVisitorToken) {
    headers["x-meadow-visitor"] = cachedVisitorToken;
  }
  if (CLIENT_TIMEZONE) {
    headers["x-meadow-tz"] = CLIENT_TIMEZONE;
  }
  return headers;
}
window.__geminIslandVisitorHeaders = buildVisitorHeaders;

function showToast(text, durationMs = 3800) {
  if (!text || isOgCapture || !weaveToast) return;
  weaveToast.textContent = text;
  weaveToast.hidden = false;
  if (toastTimer) clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    weaveToast.hidden = true;
  }, durationMs);
}

let engine = null;
let characterBuilder = null;
let mpClient = null;
let activeInteractionPrompt = null;
let lastAvatarDialogCloseMs = -1000;
let currentCamMode = "pan";
let sawTouchInput = false;
let joyPointerId = null;

function syncAvatarSwatchDot(app) {
  if (!avatarSwatchDot || !app || typeof app !== "object") return;
  const swatchColor =
    (typeof app.topColor === "string" && app.topColor) ||
    (typeof app.hatColor === "string" && app.hatColor) ||
    "#4c82d4";
  avatarSwatchDot.style.backgroundColor = swatchColor;
}

function updateOnlinePill(count) {
  if (!onlinePill) return;
  if (isOgCapture || typeof count !== "number" || !Number.isFinite(count) || count < 1) {
    onlinePill.hidden = true;
    return;
  }
  const clean = Math.max(1, Math.trunc(count));
  if (onlineCountEl) {
    onlineCountEl.textContent = String(clean);
  }
  onlinePill.hidden = false;
}

function isMobileWalkViewport() {
  if (sawTouchInput) return true;
  if (window.matchMedia?.("(pointer: coarse)")?.matches) return true;
  return window.innerWidth <= 768;
}

function resetWalkJoystick() {
  joyPointerId = null;
  walkJoystick?.classList.remove("is-active");
  walkJoystickKnob?.setAttribute("transform", "translate(0 0)");
  walkJoyUp?.classList.remove("is-lit");
  walkJoyDown?.classList.remove("is-lit");
  walkJoyLeft?.classList.remove("is-lit");
  walkJoyRight?.classList.remove("is-lit");
  engine?.setJoystickInput(0, 0);
}

function syncWalkJoystickVisibility() {
  const show = !isOgCapture && currentCamMode === "walk" && isMobileWalkViewport();
  if (walkJoystick) {
    walkJoystick.hidden = !show;
  }
  if (show) {
    document.body.dataset.walkMobile = "1";
  } else {
    delete document.body.dataset.walkMobile;
    resetWalkJoystick();
  }
}

function syncCameraModeUI(mode) {
  currentCamMode = mode;
  const isPan = mode === "pan";
  const isOrbit = mode === "orbit";
  const isWalk = mode === "walk";
  if (camPanBtn) {
    camPanBtn.classList.toggle("is-active", isPan);
    camPanBtn.setAttribute("aria-pressed", isPan ? "true" : "false");
  }
  if (camOrbitBtn) {
    camOrbitBtn.classList.toggle("is-active", isOrbit);
    camOrbitBtn.setAttribute("aria-pressed", isOrbit ? "true" : "false");
  }
  if (camWalkBtn) {
    camWalkBtn.classList.toggle("is-active", isWalk);
    camWalkBtn.setAttribute("aria-pressed", isWalk ? "true" : "false");
  }
  syncWalkJoystickVisibility();
  if (walkEscHintBtn) {
    walkEscHintBtn.hidden = isOgCapture || !isWalk || isMobileWalkViewport();
  }
}

const demoClickTimers = new WeakMap();

function triggerCameraButtonClickFX(mode) {
  syncCameraModeUI(mode);
  const btn = mode === "walk" ? camWalkBtn : mode === "orbit" ? camOrbitBtn : camPanBtn;
  if (!btn || isOgCapture) return;
  const prevTimer = demoClickTimers.get(btn);
  if (prevTimer) clearTimeout(prevTimer);
  btn.classList.remove("is-demo-click");
  void btn.offsetWidth;
  btn.classList.add("is-demo-click");
  demoClickTimers.set(
    btn,
    setTimeout(() => {
      btn.classList.remove("is-demo-click");
    }, 740),
  );
}

function setHoloTab(tab) {
  activeHoloTab = tab === "targets" ? "targets" : "sales";
  const isTargets = activeHoloTab === "targets";
  if (holoTabSales) {
    holoTabSales.classList.toggle("is-active", !isTargets);
    holoTabSales.setAttribute("aria-selected", isTargets ? "false" : "true");
  }
  if (holoTabTargets) {
    holoTabTargets.classList.toggle("is-active", isTargets);
    holoTabTargets.setAttribute("aria-selected", isTargets ? "true" : "false");
  }
  if (holoViewSales) holoViewSales.hidden = isTargets;
  if (holoViewTargets) holoViewTargets.hidden = !isTargets;
}

function renderHoloTargetsTable(targets) {
  if (!holoTargetsTbody) return;
  const rows = Array.isArray(targets) ? targets : [];
  holoTargetsTbody.innerHTML = "";
  let totalValue = 0;
  let totalPerSmt = 0;

  for (const t of rows) {
    const val = Number(t?.totalValue || 0);
    const perSmt = Number(t?.targetPerSmt || 0);
    totalValue += val;
    totalPerSmt += perSmt;

    const tr = document.createElement("tr");
    if (val === 0 && perSmt === 0) tr.className = "is-zero";

    const tdLabel = document.createElement("td");
    tdLabel.textContent = String(t?.label || t?.code || "-");

    const tdCode = document.createElement("td");
    const badge = document.createElement("span");
    badge.className = "dept-code-badge";
    badge.textContent = String(t?.code || "-");
    tdCode.appendChild(badge);

    const tdVal = document.createElement("td");
    tdVal.className = "is-num";
    tdVal.textContent = formatRp(val);

    const tdSmt = document.createElement("td");
    tdSmt.className = "is-num dept-target-cell";
    tdSmt.textContent = formatRp(perSmt);

    tr.append(tdLabel, tdCode, tdVal, tdSmt);
    holoTargetsTbody.appendChild(tr);
  }

  if (holoTargetsSummary) {
    holoTargetsSummary.textContent = `${rows.length} Dept · Total Value ${formatRp(totalValue)} · ${formatRp(totalPerSmt)} / SMT`;
  }
  if (holoTabTargets) {
    holoTabTargets.textContent = `Target Dept (${rows.length})`;
  }
}

function renderSmtHologramPanel(villagerData) {
  selectedVillagerData = villagerData || null;
  if (!holoPanel) return;

  if (!villagerData || !villagerData.smtAccount || isOgCapture) {
    holoPanel.hidden = true;
    renderSmtDirectoryList(smtSearchInput?.value || "");
    return;
  }

  const acct = villagerData.smtAccount;
  holoPanel.hidden = false;
  if (smtDirectory) smtDirectory.hidden = true;
  setHoloTab(activeHoloTab);

  // Avatar Photo with graceful initials fallback
  holoAvatarWrap.innerHTML = "";
  const fallbackSpan = document.createElement("span");
  fallbackSpan.className = "holo-avatar-fallback";
  fallbackSpan.textContent = getInitials(acct.name);

  if (acct.photoUrl) {
    const img = document.createElement("img");
    img.className = "holo-avatar-img";
    img.alt = acct.name;
    img.referrerPolicy = "no-referrer";
    img.src = acct.photoUrl;
    img.addEventListener("error", () => {
      holoAvatarWrap.innerHTML = "";
      holoAvatarWrap.appendChild(fallbackSpan);
    });
    holoAvatarWrap.appendChild(img);
  } else {
    holoAvatarWrap.appendChild(fallbackSpan);
  }

  holoNik.textContent = `NIK ${acct.nik}`;
  holoName.textContent = acct.name;
  holoSummarySub.textContent = acct.bestWeekLabel
    ? `${acct.activeWeeksCount}/6 minggu aktif · Puncak ${acct.bestWeekLabel}`
    : `${acct.activeWeeksCount}/6 minggu aktif`;

  if (holoEditCharBtn) {
    const isSameSigned = Boolean(smtAuthSession && smtAuthSession.nik === acct.nik);
    holoEditCharBtn.textContent = isSameSigned ? "Edit Karakter Saya" : "Ubah Karakter";
  }

  // API_MASTER 4 KPIs
  const kpis = [
    {
      label: "FURNIPRO",
      text: acct.furnipro !== null ? NUM_ID.format(acct.furnipro) : "-",
      isNeg: (acct.furnipro ?? 0) < 0,
    },
    {
      label: "COMMSER",
      text: formatRp(acct.commser),
      isNeg: (acct.commser ?? 0) < 0,
    },
    {
      label: "FURNITURE",
      text: formatRp(acct.furniture),
      isNeg: (acct.furniture ?? 0) < 0,
    },
    {
      label: "ACCESSORIS",
      text: formatRp(acct.accessoris),
      isNeg: (acct.accessoris ?? 0) < 0,
    },
  ];
  holoKpiGrid.innerHTML = "";
  for (const k of kpis) {
    const card = document.createElement("div");
    card.className = `holo-kpi-card${k.isNeg ? " is-neg" : ""}`;
    const lbl = document.createElement("div");
    lbl.className = "holo-kpi-label";
    lbl.textContent = k.label;
    const val = document.createElement("div");
    val.className = "holo-kpi-value";
    val.textContent = k.text;
    card.append(lbl, val);
    holoKpiGrid.appendChild(card);
  }

  // Weekly Sales Bars (Week 1 - Week 6)
  holoWeeklyTotal.textContent = formatRp(acct.totalWeeklySales || 0);
  holoWeeklyBars.innerHTML = "";
  const weekly = Array.isArray(acct.weeks)
    ? acct.weeks
    : Array.isArray(acct.weeklySales)
      ? acct.weeklySales
      : [];
  let maxWeekVal = 1;
  for (const w of weekly) {
    if ((w?.sales || 0) > maxWeekVal) maxWeekVal = w.sales;
  }

  for (const w of weekly) {
    const sales = w?.sales || 0;
    const pct = sales > 0 ? Math.max(4, Math.round((sales / maxWeekVal) * 100)) : 0;
    const isBest = Boolean(acct.bestWeekLabel && w.label === acct.bestWeekLabel && sales > 0);

    const row = document.createElement("div");
    row.className = `holo-week-row${isBest ? " is-best" : ""}${sales === 0 ? " is-zero" : ""}`;

    const lbl = document.createElement("span");
    lbl.className = "holo-week-lbl";
    lbl.textContent = w.label;

    const track = document.createElement("div");
    track.className = "holo-week-track";
    const fill = document.createElement("div");
    fill.className = "holo-week-fill";
    fill.style.width = `${pct}%`;
    track.appendChild(fill);

    const val = document.createElement("span");
    val.className = "holo-week-val";
    val.textContent = sales > 0 ? formatRp(sales) : "Rp 0";

    row.append(lbl, track, val);
    holoWeeklyBars.appendChild(row);
  }

  const targets = Array.isArray(worldData?.smtTargets) ? worldData.smtTargets : [];
  renderHoloTargetsTable(targets);
  if (targets.length > 0) {
    const totalTargetPerSmt = targets.reduce((sum, t) => sum + Number(t?.targetPerSmt || 0), 0);
    holoTargetFoot.textContent = `Total Target ${targets.length} Dept: ${formatRp(totalTargetPerSmt)} / SMT · Buka tab "Target Dept" untuk rincian lengkap AA10:AC36.`;
    holoTargetFoot.hidden = false;
  } else {
    holoTargetFoot.hidden = true;
  }

  renderSmtDirectoryList(smtSearchInput?.value || "");
}

holoTabSales?.addEventListener("click", () => setHoloTab("sales"));
holoTabTargets?.addEventListener("click", () => setHoloTab("targets"));

function renderSmtDirectoryList(query = "") {
  if (!smtDirectoryList) return;
  const q = String(query || "").trim().toLowerCase();
  const villagers = Array.isArray(worldData?.villagers) ? worldData.villagers : [];
  const filtered = villagers.filter((v) => {
    if (!q) return true;
    const acct = v.smtAccount;
    return (
      String(v.name || "").toLowerCase().includes(q) ||
      String(acct?.nik || "").toLowerCase().includes(q)
    );
  });

  smtDirectoryList.innerHTML = "";
  for (const v of filtered) {
    const acct = v.smtAccount;
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = `smt-dir-item${selectedVillagerData?.id === v.id ? " is-active" : ""}`;

    const main = document.createElement("div");
    main.className = "smt-dir-main";
    const nameEl = document.createElement("div");
    nameEl.className = "smt-dir-name";
    nameEl.textContent = acct ? `${acct.nik} · ${acct.name}` : v.name;
    const metaEl = document.createElement("div");
    metaEl.className = "smt-dir-meta";
    metaEl.textContent = acct
      ? `Furnipro ${acct.furnipro ?? 0} · ${acct.activeWeeksCount} minggu aktif`
      : "Akun SMT";
    main.append(nameEl, metaEl);

    const salesEl = document.createElement("div");
    salesEl.className = "smt-dir-sales";
    salesEl.textContent = acct ? formatRp(acct.totalWeeklySales) : "-";

    btn.append(main, salesEl);
    btn.addEventListener("click", () => {
      hoverCard.hidden = true;
      engine?.selectCharacterById?.(v.id, true);
    });
    smtDirectoryList.appendChild(btn);
  }
}

function stepSelectedCharacter(delta) {
  const villagers = Array.isArray(worldData?.villagers) ? worldData.villagers : [];
  if (villagers.length === 0) return;
  const curIdx = selectedVillagerData
    ? villagers.findIndex((v) => v.id === selectedVillagerData.id)
    : -1;
  const nextIdx =
    curIdx < 0 ? 0 : (curIdx + delta + villagers.length) % villagers.length;
  engine?.selectCharacterById?.(villagers[nextIdx].id, true);
}

holoPrevBtn?.addEventListener("click", () => stepSelectedCharacter(-1));
holoNextBtn?.addEventListener("click", () => stepSelectedCharacter(1));
holoCloseBtn?.addEventListener("click", () => {
  engine?.clearCharacterSelection?.();
});
holoBuildingBtn?.addEventListener("click", () => {
  const bId = selectedVillagerData?.smtAccount?.buildingId;
  if (bId) {
    engine?.focusCreationById?.(bId);
    showToast(`Gedung ${selectedVillagerData.smtAccount.displayName}`);
  }
});

smtDockToggleBtn?.addEventListener("click", () => {
  if (!smtDirectory) return;
  const willOpen = smtDirectory.hidden;
  smtDirectory.hidden = !willOpen;
  if (willOpen) {
    renderSmtDirectoryList(smtSearchInput?.value || "");
    if (window.innerWidth > 640) {
      smtSearchInput?.focus({ preventScroll: true });
    }
  }
});

smtDirCloseBtn?.addEventListener("click", () => {
  if (smtDirectory) smtDirectory.hidden = true;
});

smtSearchInput?.addEventListener("input", () => {
  renderSmtDirectoryList(smtSearchInput.value);
});

engine = createMeadowWorldEngine(
  worldCanvas,
  {
    onHoverCharacter(villager, clientX, clientY) {
      if (!villager || isOgCapture || (activeInteractionPrompt && engine?.isFirstPerson?.())) {
        hoveringChar = false;
        return;
      }
      hoveringChar = true;
      const acct = villager.smtAccount;
      hoverName.textContent = acct ? `${acct.nik} · ${acct.name}` : villager.name;
      if (acct) {
        hoverFeed.textContent = `Sales W1–W6: ${formatRp(acct.totalWeeklySales)}`;
        hoverFeed.hidden = false;
        hoverStatus.textContent = "Klik karakter untuk tampilkan 3D Hologram";
      } else {
        hoverFeed.hidden = true;
        hoverStatus.textContent = "Klik karakter";
      }
      hoverCard.style.left = `${clientX}px`;
      hoverCard.style.top = `${clientY}px`;
      hoverCard.hidden = false;
    },
    onHoverCreation(creation, clientX, clientY, reading) {
      if (hoveringChar) return;
      if (
        !creation ||
        isOgCapture ||
        (activeInteractionPrompt && engine?.isFirstPerson?.())
      ) {
        hoverCard.hidden = true;
        return;
      }
      hoverName.textContent = creation.name;
      if (reading?.summary) {
        hoverFeed.textContent = reading.summary;
        hoverFeed.hidden = false;
      } else if (creation.smtAccount) {
        hoverFeed.textContent = `Furnipro ${creation.smtAccount.furnipro ?? 0} · W1–W6 ${formatRp(creation.smtAccount.totalWeeklySales)}`;
        hoverFeed.hidden = false;
      } else {
        hoverFeed.hidden = true;
      }
      hoverStatus.textContent = creation.description || creation.behavior?.statusLine || "";
      hoverCard.style.left = `${clientX}px`;
      hoverCard.style.top = `${clientY}px`;
      hoverCard.hidden = false;
    },
    onSelectCharacter(villagerData) {
      renderSmtHologramPanel(villagerData);
    },
    onSelectCreation(creation, reading) {
      if (!creation || isOgCapture) return;
      if (creation.smtAccount && worldData?.villagers) {
        const matchChar = worldData.villagers.find(
          (v) => v.smtAccount?.nik === creation.smtAccount.nik || v.id === creation.smtAccount.villagerId,
        );
        if (matchChar) {
          engine?.selectCharacterById?.(matchChar.id, false);
        }
      }
      const baseDesc = creation.description || creation.behavior?.statusLine || "";
      const detail = reading?.summary
        ? baseDesc
          ? `${reading.summary} · ${baseDesc}`
          : reading.summary
        : baseDesc;
      showToast(detail ? `${creation.name} — ${detail}` : creation.name);
    },
    onInteractiveEvent(_creation, message) {
      if (!message || isOgCapture) return;
      showToast(message);
    },
    onDragModeChange(mode) {
      syncCameraModeUI(mode);
    },
    onIntroDemoStep(mode) {
      triggerCameraButtonClickFX(mode);
    },
    onCameraChange(camState) {
      if (recenterCompass && typeof camState?.azDeltaFromHome === "number") {
        const deg = ((camState.azDeltaFromHome * 180) / Math.PI).toFixed(1);
        recenterCompass.setAttribute("transform", `rotate(${deg} 12 12)`);
      }
    },
    onInteractionPromptChange(promptInfo) {
      activeInteractionPrompt = promptInfo || null;
      if (!interactPromptBtn) return;
      if (!promptInfo || isOgCapture) {
        interactPromptBtn.hidden = true;
        return;
      }
      if (interactKeyEl) {
        interactKeyEl.textContent = promptInfo.keyHint || "E";
      }
      if (interactLabelEl) {
        interactLabelEl.textContent = promptInfo.label || "Interaksi";
      }
      interactPromptBtn.hidden = false;
      if (engine?.isFirstPerson?.()) {
        hoverCard.hidden = true;
      }
    },
    onLocalEmote(kind) {
      mpClient?.sendEmote(kind);
    },
    onInteriorChange(roomInfo) {
      if (roomInfo) {
        document.body.dataset.inInterior = "1";
      } else {
        delete document.body.dataset.inInterior;
      }
      hoverCard.hidden = true;
      mpClient?.forcePoseSync();
    },
  },
  { ogMode: isOgCapture },
);

window.__geminIslandCam = () => engine.getCameraState();
window.__geminIslandEngine = engine;

interactPromptBtn?.addEventListener("click", (e) => {
  e.stopPropagation();
  engine?.triggerActiveInteraction?.();
  interactPromptBtn.blur();
});

function syncAuthButtonUI() {
  if (avatarBtnLabel) {
    if (smtAuthSession?.name) {
      const first = String(smtAuthSession.name).trim().split(/\s+/)[0] || "SMT";
      avatarBtnLabel.textContent = `Edit: ${first}`;
    } else {
      avatarBtnLabel.textContent = "Ubah Karakter";
    }
  }
  if (smtAuthSession?.avatar) {
    syncAvatarSwatchDot(smtAuthSession.avatar);
  }
  if (holoEditCharBtn && selectedVillagerData?.smtAccount) {
    const isSame = smtAuthSession && smtAuthSession.nik === selectedVillagerData.smtAccount.nik;
    holoEditCharBtn.textContent = isSame ? "Edit Karakter Saya" : "Ubah Karakter";
  }
}

function getVillagerSavedAvatar(villagerId) {
  const v = (worldData?.villagers || []).find((item) => item.id === villagerId);
  return v?.avatar || smtAuthSession?.avatar || null;
}

function openSmtCharacterBuilderForSession() {
  if (!smtAuthSession || !characterBuilder) return;
  lastAvatarSavedFlag = false;
  const currentAvatar = getVillagerSavedAvatar(smtAuthSession.villagerId);
  engine?.selectCharacterById?.(smtAuthSession.villagerId, true);
  characterBuilder.open(currentAvatar, {
    lockedName: smtAuthSession.name,
    showLogout: true,
    saveLabel: "Simpan Karakter",
    onLogout() {
      const prevVid = smtAuthSession?.villagerId;
      if (prevVid) {
        const saved = getVillagerSavedAvatar(prevVid);
        if (saved) engine?.setVillagerAppearance?.(prevVid, saved);
      }
      smtAuthSession = null;
      syncAuthButtonUI();
      showToast("Berhasil keluar dari akun SMT.");
    },
  });
}

function showLoginError(msg) {
  if (!smtLoginError) return;
  if (!msg) {
    smtLoginError.textContent = "";
    smtLoginError.hidden = true;
  } else {
    smtLoginError.textContent = msg;
    smtLoginError.hidden = false;
  }
}

function openSmtLoginDialog(prefillUsername = "") {
  if (isOgCapture || !smtLoginDialog) return;
  hoverCard.hidden = true;
  resetWalkJoystick();
  engine?.releaseWalkPointerLock?.();
  showLoginError("");
  if (smtLoginUsername) {
    smtLoginUsername.value = prefillUsername || smtAuthSession?.name || "";
  }
  if (smtLoginPassword) {
    smtLoginPassword.value = "";
    smtLoginPassword.type = "password";
  }
  if (smtLoginTogglePw) smtLoginTogglePw.textContent = "Lihat";

  if (!smtLoginDialog.open) {
    if (typeof smtLoginDialog.showModal === "function") {
      smtLoginDialog.showModal();
    } else {
      smtLoginDialog.setAttribute("open", "");
    }
  }
  queueMicrotask(() => {
    if (smtLoginUsername?.value) {
      smtLoginPassword?.focus();
    } else {
      smtLoginUsername?.focus();
    }
  });
}

function closeSmtLoginDialog() {
  if (!smtLoginDialog?.open) return;
  if (typeof smtLoginDialog.close === "function") {
    smtLoginDialog.close();
  } else {
    smtLoginDialog.removeAttribute("open");
  }
}

function requestEditCharacter(targetVillager = null) {
  if (isOgCapture) return;
  hoverCard.hidden = true;
  resetWalkJoystick();
  engine?.releaseWalkPointerLock?.();

  const targetAcct = targetVillager?.smtAccount || selectedVillagerData?.smtAccount || null;
  if (!smtAuthSession) {
    openSmtLoginDialog(targetAcct?.name || "");
    return;
  }
  if (targetAcct && targetAcct.nik !== smtAuthSession.nik) {
    openSmtLoginDialog(targetAcct.name);
    return;
  }
  openSmtCharacterBuilderForSession();
}

smtLoginTogglePw?.addEventListener("click", () => {
  if (!smtLoginPassword) return;
  const showPw = smtLoginPassword.type === "password";
  smtLoginPassword.type = showPw ? "text" : "password";
  if (smtLoginTogglePw) smtLoginTogglePw.textContent = showPw ? "Sembunyi" : "Lihat";
});

smtLoginCloseBtn?.addEventListener("click", closeSmtLoginDialog);
smtLoginCancelBtn?.addEventListener("click", closeSmtLoginDialog);
smtLoginDialog?.addEventListener("click", (e) => {
  if (e.target === smtLoginDialog) closeSmtLoginDialog();
});
smtLoginDialog?.addEventListener("keydown", (e) => {
  if (e.key !== "Escape") e.stopPropagation();
});
smtLoginDialog?.addEventListener("keyup", (e) => {
  if (e.key !== "Escape") e.stopPropagation();
});

smtLoginForm?.addEventListener("submit", async (e) => {
  e.preventDefault();
  const username = smtLoginUsername?.value?.trim() || "";
  const password = smtLoginPassword?.value?.trim() || "";
  if (!username || !password) {
    showLoginError("Isi Username (NAMA SMT) dan Password (NIK).");
    return;
  }
  showLoginError("");
  if (smtLoginSubmitBtn) {
    smtLoginSubmitBtn.disabled = true;
    smtLoginSubmitBtn.textContent = "Memeriksa...";
  }
  try {
    const res = await fetch("/api/smt/login", {
      method: "POST",
      headers: buildVisitorHeaders({
        "content-type": "application/json",
        "x-meadow-client": "1",
      }),
      body: JSON.stringify({ username, password }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok || !data?.ok || !data?.token) {
      showLoginError(data?.error || "Username NAMA SMT atau NIK tidak sesuai.");
      return;
    }
    smtAuthSession = {
      token: data.token,
      nik: data.nik,
      name: data.name,
      villagerId: data.villagerId,
      avatar: data.avatar,
    };
    syncAuthButtonUI();
    closeSmtLoginDialog();
    showToast(`Berhasil masuk sebagai ${data.name}`);
    openSmtCharacterBuilderForSession();
  } catch {
    showLoginError("Gagal terhubung ke server. Coba lagi.");
  } finally {
    if (smtLoginSubmitBtn) {
      smtLoginSubmitBtn.disabled = false;
      smtLoginSubmitBtn.textContent = "Masuk & Ubah Karakter";
    }
  }
});

characterBuilder = createCharacterBuilderController({
  dialogEl: avatarDialog,
  onChange(app) {
    syncAvatarSwatchDot(app);
    if (smtAuthSession?.villagerId) {
      engine?.setVillagerAppearance?.(smtAuthSession.villagerId, app);
    } else {
      engine?.setLocalAppearance?.(app);
    }
  },
  async onSave(app) {
    if (!smtAuthSession?.token) {
      openSmtLoginDialog(selectedVillagerData?.smtAccount?.name || "");
      return false;
    }
    try {
      const res = await fetch("/api/smt/avatar", {
        method: "POST",
        headers: buildVisitorHeaders({
          "content-type": "application/json",
          "x-meadow-client": "1",
          authorization: `Bearer ${smtAuthSession.token}`,
        }),
        body: JSON.stringify({ avatar: app }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.status === 401) {
        const prevName = smtAuthSession.name;
        smtAuthSession = null;
        syncAuthButtonUI();
        showToast(data?.error || "Sesi berakhir, silakan masuk kembali.");
        openSmtLoginDialog(prevName);
        return false;
      }
      if (!res.ok || !data?.ok) {
        showToast(data?.error || "Gagal menyimpan karakter.");
        return false;
      }
      lastAvatarSavedFlag = true;
      smtAuthSession.avatar = data.avatar;
      if (data.world) {
        worldData = data.world;
        engine?.applyWorldSnapshot?.(worldData);
        renderSmtDirectoryList(smtSearchInput?.value || "");
      } else {
        engine?.setVillagerAppearance?.(smtAuthSession.villagerId, data.avatar);
      }
      syncAvatarSwatchDot(data.avatar);
      syncAuthButtonUI();
      showToast(`Tampilan karakter ${smtAuthSession.name} berhasil disimpan!`);
      return true;
    } catch {
      showToast("Koneksi bermasalah saat menyimpan karakter.");
      return false;
    }
  },
});

avatarDialog?.addEventListener("close", () => {
  lastAvatarDialogCloseMs = performance.now();
  if (smtAuthSession?.villagerId && !lastAvatarSavedFlag) {
    const saved = getVillagerSavedAvatar(smtAuthSession.villagerId);
    if (saved) engine?.setVillagerAppearance?.(smtAuthSession.villagerId, saved);
  }
  lastAvatarSavedFlag = false;
  avatarBtn?.blur();
  queueMicrotask(() => avatarBtn?.blur());
});

avatarDialog?.querySelector('[data-cb-action="wave"]')?.addEventListener("click", () => {
  engine?.triggerLocalWave?.();
  mpClient?.sendEmote("wave");
});

syncAvatarSwatchDot(engine?.getLocalAppearance?.() || characterBuilder?.getAppearance?.());
syncAuthButtonUI();

avatarBtn?.addEventListener("click", () => {
  avatarBtn?.blur();
  requestEditCharacter(selectedVillagerData);
});

holoEditCharBtn?.addEventListener("click", () => {
  requestEditCharacter(selectedVillagerData);
});

walkEscHintBtn?.addEventListener("click", () => {
  hoverCard.hidden = true;
  engine?.setDragMode("pan");
  walkEscHintBtn.blur();
});

window.__geminIslandCharacterBuilder = characterBuilder;

camPanBtn?.addEventListener("click", () => {
  engine.setDragMode("pan");
});

camOrbitBtn?.addEventListener("click", () => {
  engine.setDragMode("orbit");
});

camWalkBtn?.addEventListener("click", () => {
  hoverCard.hidden = true;
  if (engine.isFirstPerson()) {
    engine.setDragMode("pan");
    return;
  }
  engine.setDragMode("walk");
  camWalkBtn.blur();
});

recenterBtn?.addEventListener("click", () => {
  engine.recenterCamera();
  engine.setDragMode("pan");
});

window.addEventListener(
  "pointerdown",
  (e) => {
    if (e.pointerType === "touch" && !sawTouchInput) {
      sawTouchInput = true;
      syncWalkJoystickVisibility();
    }
  },
  { passive: true },
);

window.addEventListener("resize", () => {
  syncWalkJoystickVisibility();
  if (walkEscHintBtn) {
    walkEscHintBtn.hidden = isOgCapture || currentCamMode !== "walk" || isMobileWalkViewport();
  }
});

window.addEventListener("blur", () => {
  if (joyPointerId !== null) resetWalkJoystick();
});

document.addEventListener("visibilitychange", () => {
  if (document.visibilityState !== "visible" && joyPointerId !== null) {
    resetWalkJoystick();
  }
});

function updateWalkJoystickFromPoint(clientX, clientY) {
  if (!walkJoystick) return;
  const rect = walkJoystick.getBoundingClientRect();
  const cx = rect.left + rect.width * 0.5;
  const cy = rect.top + rect.height * 0.5;
  const maxPx = Math.max(24, rect.width * 0.31);
  const dx = clientX - cx;
  const dy = clientY - cy;
  const dist = Math.hypot(dx, dy);
  const clampedPx = Math.min(maxPx, dist);
  const ux = dist > 1e-4 ? dx / dist : 0;
  const uy = dist > 1e-4 ? dy / dist : 0;

  const maxSvg = 34;
  const svgX = ux * (clampedPx / maxPx) * maxSvg;
  const svgY = uy * (clampedPx / maxPx) * maxSvg;
  walkJoystickKnob?.setAttribute("transform", `translate(${svgX.toFixed(1)} ${svgY.toFixed(1)})`);

  const rawMag = clampedPx / maxPx;
  const deadzone = 0.08;
  const eff = rawMag <= deadzone ? 0 : (rawMag - deadzone) / (1 - deadzone);
  const moveRight = ux * eff;
  const moveFwd = -uy * eff;

  walkJoyUp?.classList.toggle("is-lit", moveFwd > 0.28);
  walkJoyDown?.classList.toggle("is-lit", moveFwd < -0.28);
  walkJoyLeft?.classList.toggle("is-lit", moveRight < -0.28);
  walkJoyRight?.classList.toggle("is-lit", moveRight > 0.28);

  engine?.setJoystickInput(moveRight, moveFwd);
}

if (walkJoystick) {
  walkJoystick.addEventListener("contextmenu", (e) => e.preventDefault());

  walkJoystick.addEventListener("pointerdown", (e) => {
    e.stopPropagation();
    e.preventDefault();
    if (joyPointerId !== null) return;
    joyPointerId = e.pointerId;
    walkJoystick.classList.add("is-active");
    hoverCard.hidden = true;
    try {
      walkJoystick.setPointerCapture(e.pointerId);
    } catch {
      // ignore synthetic event capture failures
    }
    updateWalkJoystickFromPoint(e.clientX, e.clientY);
  });

  walkJoystick.addEventListener("pointermove", (e) => {
    if (joyPointerId !== e.pointerId) return;
    e.stopPropagation();
    e.preventDefault();
    updateWalkJoystickFromPoint(e.clientX, e.clientY);
  });

  const endJoystickGesture = (e) => {
    if (joyPointerId !== e.pointerId) return;
    e.stopPropagation();
    resetWalkJoystick();
  };

  walkJoystick.addEventListener("pointerup", endJoystickGesture);
  walkJoystick.addEventListener("pointercancel", endJoystickGesture);
  walkJoystick.addEventListener("lostpointercapture", endJoystickGesture);
}

window.addEventListener("keydown", (e) => {
  if (e.key === "Escape") {
    if (
      smtLoginDialog?.open ||
      characterBuilder?.isOpen?.() ||
      (avatarDialog &&
        (avatarDialog.open || (e.target instanceof Node && avatarDialog.contains(e.target)))) ||
      performance.now() - lastAvatarDialogCloseMs < 80
    ) {
      return;
    }
    if (smtDirectory && !smtDirectory.hidden) {
      e.preventDefault();
      smtDirectory.hidden = true;
      return;
    }
    if (selectedVillagerData) {
      e.preventDefault();
      engine?.clearCharacterSelection?.();
      return;
    }
    if (engine.isFirstPerson()) {
      e.preventDefault();
      hoverCard.hidden = true;
      engine.setDragMode("pan");
    }
  }
});

worldCanvas.addEventListener("pointerleave", () => {
  hoveringChar = false;
  hoverCard.hidden = true;
});

function handleWorldMessage(msg) {
  if (!msg || typeof msg !== "object") return;
  if ((msg.type === "creation_placed" || msg.type === "world_updated") && msg.world) {
    worldData = msg.world;
    engine.applyWorldSnapshot(worldData);
    if (selectedVillagerData) {
      const updated = (worldData.villagers || []).find((v) => v.id === selectedVillagerData.id);
      if (updated) renderSmtHologramPanel(updated);
    }
    renderSmtDirectoryList(smtSearchInput?.value || "");
  }
}

if (!isOgCapture) {
  mpClient = createMultiplayerClient({
    multiplayerEnabled: !isOgCapture,
    getLocalPose: () => engine?.getLocalMultiplayerPose?.(),
    getLocalProfile: () => engine?.getLocalAppearance?.(),
    getExtraHeaders: () => buildVisitorHeaders(),
    onWorldMessage: handleWorldMessage,
    onWelcome(msg) {
      engine?.syncMultiplayerWelcome?.(msg?.players || []);
      if (typeof msg?.onlineCount === "number") {
        updateOnlinePill(msg.onlineCount);
      }
    },
    onPeerJoin(player, msg) {
      engine?.upsertRemotePlayer?.(player);
      if (typeof msg?.onlineCount === "number") {
        updateOnlinePill(msg.onlineCount);
      }
    },
    onPeerPose(poseMsg) {
      engine?.updateRemotePlayerPose?.(poseMsg);
    },
    onPeerProfile(profileMsg) {
      engine?.updateRemotePlayerProfile?.(profileMsg);
    },
    onPeerEmote(emoteMsg) {
      engine?.triggerRemotePlayerEmote?.(emoteMsg);
    },
    onPeerLeave(id, msg) {
      engine?.removeRemotePlayer?.(id);
      if (typeof msg?.onlineCount === "number") {
        updateOnlinePill(msg.onlineCount);
      }
    },
    onOnlineCountChange(count) {
      updateOnlinePill(count);
    },
  });
}

window.__geminIslandMp = mpClient;

async function initWorld() {
  try {
    const res = await fetch("/api/world", {
      headers: buildVisitorHeaders(),
    });
    if (res.ok) {
      worldData = await res.json();
      if (worldData?.visitorToken) storeVisitorToken(worldData.visitorToken);
      const bCount = worldData?.creations?.length ?? 34;
      const vCount = worldData?.villagers?.length ?? 34;
      if (islandBrandSub) {
        islandBrandSub.textContent = `${bCount} Gedung · ${vCount} SMT`;
      }
      if (smtDockLabel) {
        smtDockLabel.textContent = `Daftar ${vCount} SMT · Klik Karakter untuk 3D Hologram`;
      }
      engine.applyWorldSnapshot(worldData);
      renderSmtDirectoryList("");
    }
  } catch (err) {
    console.error("Failed to fetch initial world:", err);
  }
}

initWorld();
