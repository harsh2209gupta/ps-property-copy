const elements = {
  clearSession: document.querySelector("#clear-session"),
  copyProperty: document.querySelector("#copy-property"),
  copiedValue: document.querySelector("#copied-value"),
  cookieString: document.querySelector("#cookie-string"),
  entityId: document.querySelector("#entity_id"),
  entityType: document.querySelector("#entity_type"),
  endTime: document.querySelector("#endTime"),
  feature: document.querySelector("#feature"),
  fetchSource: document.querySelector("#fetch-source"),
  fillNow: null,
  manualValue: document.querySelector("#manualValue"),
  property: document.querySelector("#property"),
  resultPill: document.querySelector("#result-pill"),
  saveSession: document.querySelector("#save-session"),
  sessionMeta: document.querySelector("#session-meta"),
  sessionPill: document.querySelector("#session-pill"),
  sessionDot: document.querySelector("#session-dot"),
  sessionInfo: document.querySelector("#session-info"),
  sourceCsrfToken: document.querySelector("#sourceCsrfToken"),
  sourceForceServer: null,
  sourceResponse: document.querySelector("#source-response"),
  startTime: document.querySelector("#startTime"),
  targetCsrfToken: document.querySelector("#targetCsrfToken"),
  targetForceServer: document.querySelector("#targetForceServer"),
  targetResponse: document.querySelector("#target-response"),
  toast: document.querySelector("#toast"),
  ttl: document.querySelector("#ttl"),
  valueDtype: document.querySelector("#valueDtype"),
  context: document.querySelector("#context"),
  serviceStatus: document.querySelector("#service-status-text"),
  advancedToggle: document.querySelector("#advanced-toggle"),
  advancedPanel: document.querySelector("#advanced-panel"),
  advancedArrow: document.querySelector("#advanced-arrow"),
  loginScreen: document.querySelector("#login-screen"),
  dashboardScreen: document.querySelector("#dashboard-screen"),
};

function showScreen(screen) {
  elements.loginScreen.style.display = "none";
  elements.dashboardScreen.style.display = "none";
  const bulkScreen = document.querySelector("#bulk-screen");
  if (bulkScreen) bulkScreen.style.display = "none";
  const topBarActions = document.querySelector("#top-bar-actions");

  if (screen === "dashboard") {
    elements.dashboardScreen.style.display = "block";
    if (topBarActions) topBarActions.style.display = "flex";
  } else if (screen === "bulk") {
    bulkScreen.style.display = "block";
    if (topBarActions) topBarActions.style.display = "none";
  } else {
    elements.loginScreen.style.display = "flex";
    if (topBarActions) topBarActions.style.display = "none";
  }
}

function setResultState(label, tone = "idle") {
  elements.resultPill.textContent = label;
  elements.resultPill.className = `pill ${tone === "good" ? "pill-good" : tone === "bad" ? "pill-bad" : "pill-idle"}`;
}

function setSessionState(label, tone = "idle") {
  elements.sessionPill.textContent = label;
  elements.sessionDot.className = `session-dot ${tone === "good" ? "active" : tone === "bad" ? "error" : ""}`;
}

function showToast(message, tone = "info") {
  elements.toast.hidden = false;
  elements.toast.dataset.tone = tone;
  elements.toast.textContent = message;
  window.clearTimeout(showToast.timer);
  showToast.timer = window.setTimeout(() => {
    elements.toast.hidden = true;
  }, 4200);
}

function prettyPrint(value) {
  if (typeof value === "string") return value;
  return JSON.stringify(value, null, 2);
}

function buildPropertyKey(property) {
  return `${property.property}|${property.entity_type}|${property.context}|${property.feature || ""}`;
}

function describeEntityIdConfig(property) {
  if ((property.entityIdField || "") === "compound") {
    return property.compoundNote ? `compound (${property.compoundNote})` : "compound";
  }
  return `${property.entityIdField || "-"}${property.entityIdSuffix || ""}`;
}

function normalizeEntityIdInput(value) {
  return String(value || "")
    .replace(/\u00a0/g, " ")
    .replace(/\uff0c/g, ",")
    .split(/[,\n]/)
    .map((fragment) => fragment.replace(/\s+/g, " ").trim())
    .filter(Boolean)
    .join(",");
}

function buildFetchBatchPreview(data) {
  return {
    summary: data.summary,
    results: data.results.map((result) => result.error
      ? { entityId: result.entityId, error: result.error }
      : {
          entityId: result.entityId,
          parseStrategy: result.parseStrategy,
          parsedValue: result.parsedValue,
          sourceStatusCode: result.sourceStatusCode,
          tokenSource: result.sourceTokenSource,
          requestPreview: result.requestPreview,
          rawResponse: result.rawResponse,
        }),
  };
}

function buildCopyBatchPreview(data, side) {
  return {
    summary: data.summary,
    results: data.results.map((result) => {
      const preview = {
        entityId: result.entityId,
        success: result.success,
      };
      if (result.error) preview.error = result.error;
      if (side === "source") {
        preview.source = result.source || (data.usedManualValue ? "Source fetch skipped (manual override)." : null);
      } else {
        preview.target = result.target || null;
      }
      if (result.copiedValue !== undefined) preview.copiedValue = result.copiedValue;
      return preview;
    }),
  };
}

function fillCurrentTimestamps() {
  const unixNow = Math.floor(Date.now() / 1000).toString();
  const farFuture = String(Math.floor(Date.now() / 1000) + 2000000000); // ~63 years
  elements.startTime.value = unixNow;
  elements.endTime.value = farFuture;
  const bulkStart = document.querySelector("#bulk-start-time");
  const bulkEnd = document.querySelector("#bulk-end-time");
  if (bulkStart) bulkStart.value = unixNow;
  if (bulkEnd) bulkEnd.value = farFuture;
}

function readForm() {
  const normalizedEntityId = normalizeEntityIdInput(elements.entityId.value);
  elements.entityId.value = normalizedEntityId;

  return {
    context: elements.context.value.trim(),
    entity_id: normalizedEntityId,
    entity_type: elements.entityType.value.trim(),
    endTime: elements.endTime.value.trim(),
    feature: elements.feature.value.trim(),
    manualValue: elements.manualValue.value,
    property: elements.property.value.trim(),
    sourceCsrfToken: elements.sourceCsrfToken.value.trim(),
    sourceForceServer: "",
    startTime: elements.startTime.value.trim(),
    targetCsrfToken: elements.targetCsrfToken.value.trim(),
    targetForceServer: elements.targetForceServer.value.trim(),
    ttl: elements.ttl.value.trim(),
    valueDtype: elements.valueDtype.value.trim(),
  };
}

async function callApi(path, method = "GET", payload) {
  const response = await fetch(path, {
    method,
    headers: { "Content-Type": "application/json" },
    body: payload ? JSON.stringify(payload) : undefined,
  });
  const data = await response.json();
  if (!response.ok) throw new Error(data.error || "Request failed.");
  return data;
}

function setBusy(isBusy) {
  const buttons = [elements.saveSession, elements.clearSession, elements.fetchSource, elements.copyProperty, document.querySelector("#bulk-copy-btn")];
  for (const button of buttons) {
    if (button) button.disabled = isBusy;
  }
}

async function refreshSessionStatus() {
  try {
    const data = await callApi("/api/session");
    elements.serviceStatus.textContent = "On";
    elements.serviceStatus.className = "on";
    if (data.hasSession) {
      setSessionState("Authenticated", "good");
      showScreen("dashboard");
    } else {
      setSessionState("No session", "idle");
      elements.sessionMeta.textContent = "";
      showScreen("login");
    }
  } catch (error) {
    setSessionState("Error", "bad");
    showScreen("login");
  }
}

async function saveSession() {
  const cookieString = elements.cookieString.value.trim();
  if (!cookieString) {
    showToast("Paste an authenticated Cookie header first.", "error");
    return;
  }
  setBusy(true);
  try {
    const data = await callApi("/api/session", "POST", { cookieString });
    setSessionState("Authenticated", "good");
    showToast("Logged in successfully.");
    showScreen("dashboard");
  } catch (error) {
    setSessionState("Error", "bad");
    showToast(error.message, "error");
  } finally {
    setBusy(false);
  }
}

async function clearSession() {
  setBusy(true);
  try {
    await callApi("/api/session", "DELETE");
    elements.cookieString.value = "";
    setSessionState("No session", "idle");
    elements.sessionMeta.textContent = "";
    showToast("Logged out.");
    showScreen("login");
  } catch (error) {
    showToast(error.message, "error");
  } finally {
    setBusy(false);
  }
}

async function fetchSourceValue() {
  setBusy(true);
  setResultState("Reading...", "idle");
  try {
    const data = await callApi("/api/get-property", "POST", readForm());

    if (data.multiEntity) {
      const fetchedCount = data.summary ? data.summary.fetched : 0;
      const totalCount = data.summary ? data.summary.total : data.results.length;
      const errorCount = data.summary ? data.summary.errors : Math.max(0, totalCount - fetchedCount);
      elements.copiedValue.textContent = `Fetched ${fetchedCount} / ${totalCount} entity IDs.`;
      elements.sourceResponse.textContent = prettyPrint(buildFetchBatchPreview(data));
      elements.targetResponse.textContent = "No target request yet.";
      setResultState(errorCount > 0 && fetchedCount === 0 ? "Failed" : (errorCount > 0 ? "Partial" : "Fetched"), errorCount > 0 && fetchedCount === 0 ? "bad" : "good");
      showToast(errorCount > 0
        ? `Fetched ${fetchedCount}/${totalCount} entity IDs. ${errorCount} failed.`
        : `Fetched ${fetchedCount}/${totalCount} entity IDs.`);
      return;
    }

    const val = data.parsedValue === null || data.parsedValue === undefined || data.parsedValue === ""
      ? "(empty)"
      : data.parsedValue;
    const dtype = data.parseStrategy === "json" ? "string" : data.parseStrategy;
    elements.copiedValue.textContent = `${dtype}: "${val}"`;
    elements.sourceResponse.textContent = prettyPrint({
      sourceStatusCode: data.sourceStatusCode,
      tokenSource: data.sourceTokenSource,
      requestPreview: data.requestPreview,
      rawResponse: data.rawResponse,
    });
    elements.targetResponse.textContent = "No target request yet.";
    setResultState("Fetched", "good");
    showToast("Source value fetched.");
  } catch (error) {
    elements.sourceResponse.textContent = error.message;
    setResultState("Failed", "bad");
    showToast(error.message, "error");
  } finally {
    setBusy(false);
  }
}

function validateManualValue(value, dtype) {
  if (!value) return null; // empty is fine — will copy from source
  if (dtype === "val_string") {
    // Must be a clean string — no unmatched quotes
    if ((value.startsWith('"') && !value.endsWith('"')) || (!value.startsWith('"') && value.endsWith('"'))) {
      return "Invalid string value: unmatched quotes. Remove quotes or close them properly.";
    }
    // Strip wrapping quotes if present
    return null;
  }
  if (dtype === "val_integer") {
    if (!/^-?\d+$/.test(value.trim())) {
      return "Invalid integer value: must be a whole number (e.g. 42, -1).";
    }
    return null;
  }
  if (dtype === "val_list_strings") {
    try {
      const parsed = JSON.parse(value);
      if (!Array.isArray(parsed) || !parsed.every(i => typeof i === "string")) {
        return 'Invalid list of strings: must be a JSON array of strings (e.g. ["a","b"]).';
      }
    } catch {
      return 'Invalid list of strings: must be valid JSON array (e.g. ["a","b"]).';
    }
    return null;
  }
  if (dtype === "val_list_integers") {
    try {
      const parsed = JSON.parse(value);
      if (!Array.isArray(parsed) || !parsed.every(i => typeof i === "number" && Number.isInteger(i))) {
        return "Invalid list of integers: must be a JSON array of integers (e.g. [1,2,3]).";
      }
    } catch {
      return "Invalid list of integers: must be valid JSON array (e.g. [1,2,3]).";
    }
    return null;
  }
  return null;
}

async function copyProperty() {
  const form = readForm();
  const valError = validateManualValue(form.manualValue, form.valueDtype);
  if (valError) {
    showToast(valError, "error");
    return;
  }
  setBusy(true);
  setResultState("Copying...", "idle");
  try {
    const data = await callApi("/api/copy-property", "POST", form);

    if (data.multiEntity) {
      const successCount = data.summary ? data.summary.success : 0;
      const totalCount = data.summary ? data.summary.total : data.results.length;
      const errorCount = data.summary ? data.summary.errors : Math.max(0, totalCount - successCount);
      elements.copiedValue.textContent = data.usedManualValue
        ? `Copied to ${successCount} / ${totalCount} entity IDs (manual override).`
        : `Copied to ${successCount} / ${totalCount} entity IDs.`;
      elements.sourceResponse.textContent = prettyPrint(buildCopyBatchPreview(data, "source"));
      elements.targetResponse.textContent = prettyPrint(buildCopyBatchPreview(data, "target"));
      setResultState(errorCount > 0 && successCount === 0 ? "Failed" : (errorCount > 0 ? "Partial" : "Copied"), errorCount > 0 && successCount === 0 ? "bad" : "good");
      showToast(errorCount > 0
        ? `Copied ${successCount}/${totalCount} entity IDs. ${errorCount} failed.`
        : `Copied ${successCount}/${totalCount} entity IDs.`);
      return;
    }

    if (data.success === false) {
      elements.targetResponse.textContent = prettyPrint(data.target);
      setResultState("Failed", "bad");
      showToast(data.error || "SET failed on staging.", "error");
    } else {
      const valueLabel = data.copiedValue === "" ? "(empty)" : String(data.copiedValue);
      elements.copiedValue.textContent = data.usedManualValue
        ? `string: "${valueLabel}" (manual override)`
        : `string: "${valueLabel}"`;
      elements.sourceResponse.textContent = data.source
        ? prettyPrint(data.source)
        : "Source fetch skipped (manual override).";
      elements.targetResponse.textContent = prettyPrint(data.target);
      setResultState("Copied", "good");
      showToast("Property copied to staging.");
    }
  } catch (error) {
    elements.targetResponse.textContent = error.message;
    setResultState("Failed", "bad");
    showToast(error.message, "error");
  } finally {
    setBusy(false);
  }
}

// Advanced toggle
elements.advancedToggle.addEventListener("click", () => {
  const isOpen = elements.advancedPanel.classList.toggle("open");
  elements.advancedArrow.classList.toggle("open", isOpen);
});

// Bulk page navigation
document.querySelector("#open-bulk-page").addEventListener("click", () => showScreen("bulk"));
document.querySelector("#bulk-back-btn").addEventListener("click", () => showScreen("dashboard"));
document.querySelector("#bulk-info-toggle").addEventListener("mouseenter", () => {
  document.querySelector("#bulk-info-desc").classList.add("visible");
});
document.querySelector("#bulk-info-toggle").addEventListener("mouseleave", () => {
  document.querySelector("#bulk-info-desc").classList.remove("visible");
});

// Bulk copy elements
const bulkElements = {
  userId: document.querySelector("#bulk-user-id"),
  resId: document.querySelector("#bulk-res-id"),
  chainId: document.querySelector("#bulk-chain-id"),
  copyBtn: document.querySelector("#bulk-copy-btn"),
  progress: document.querySelector("#bulk-progress"),
  progressFill: document.querySelector("#bulk-progress-fill"),
  progressText: document.querySelector("#bulk-progress-text"),
  modal: document.querySelector("#bulk-modal"),
  modalClose: document.querySelector("#bulk-modal-close"),
  modalSummary: document.querySelector("#bulk-modal-summary"),
  modalTbody: document.querySelector("#bulk-modal-tbody"),
};

async function bulkCopy() {
  const userId = normalizeEntityIdInput(bulkElements.userId.value);
  const resId = normalizeEntityIdInput(bulkElements.resId.value);
  const chainId = normalizeEntityIdInput(bulkElements.chainId.value);

  bulkElements.userId.value = userId;
  bulkElements.resId.value = resId;
  bulkElements.chainId.value = chainId;

  if (!userId && !resId && !chainId) {
    showToast("Provide at least one ID (user, restaurant, or chain).", "error");
    return;
  }

  setBusy(true);
  bulkElements.progress.style.display = "block";
  bulkElements.progressFill.style.width = "2%";
  bulkElements.progressText.textContent = "Resolving CSRF tokens...";
  bulkElements.modalTbody.innerHTML = "";

  const params = new URLSearchParams({
    user_id: userId,
    res_id: resId,
    chain_id: chainId,
    target_server: document.querySelector("#bulk-target-server").value,
    start_time: document.querySelector("#bulk-start-time").value.trim(),
    end_time: document.querySelector("#bulk-end-time").value.trim(),
    ttl: document.querySelector("#bulk-ttl").value.trim(),
  });
  const evtSource = new EventSource(`/api/bulk-copy-stream?${params}`);
  const allResults = [];

  evtSource.addEventListener("progress", (e) => {
    const d = JSON.parse(e.data);
    bulkElements.progressText.textContent = d.message || `Processing ${d.current}/${d.total}...`;
  });

  evtSource.addEventListener("result", (e) => {
    const r = JSON.parse(e.data);
    allResults.push(r);
    const pct = Math.max(5, Math.round((r.current / r.total) * 100));
    bulkElements.progressFill.style.width = pct + "%";
    const entityIdLabel = r.entity_id ? ` [${r.entity_id}]` : "";
    bulkElements.progressText.textContent = `${r.current} / ${r.total} — ${r.property}${entityIdLabel} → ${r.status}`;
  });

  evtSource.addEventListener("done", (e) => {
    evtSource.close();
    const data = JSON.parse(e.data);
    bulkElements.progressFill.style.width = "100%";
    bulkElements.progressText.textContent = "Done!";

    const s = data.summary;
    bulkElements.modalSummary.innerHTML =
      `<span class="stat set">Set: ${s.set}</span>` +
      `<span class="stat skipped">Skipped: ${s.skipped}</span>` +
      `<span class="stat error">Errors: ${s.errors}</span>` +
      `<span>Total: ${s.total}</span>`;

    bulkElements.modalTbody.innerHTML = data.results.map(r => {
      const cls = `row-${r.status}`;
      const statusIcon = r.status === "set" ? "&#10003;" : r.status === "skipped" ? "&#8212;" : "&#10007;";
      const detail = r.status === "set" ? "" : (r.reason || "");
      return `<tr class="${cls}"><td>${r.property}</td><td>${r.entity_type}</td><td>${r.entity_id || "-"}</td><td>${statusIcon} ${r.status.toUpperCase()}</td><td>${detail}</td></tr>`;
    }).join("");

    bulkElements.modal.style.display = "flex";
    showToast(`Bulk copy complete: ${s.set} set, ${s.skipped} skipped, ${s.errors} errors.`);
    setBusy(false);
    setTimeout(() => {
      bulkElements.progress.style.display = "none";
      bulkElements.progressFill.style.width = "0%";
    }, 3000);
  });

  evtSource.addEventListener("error_msg", (e) => {
    evtSource.close();
    const d = JSON.parse(e.data);
    bulkElements.progressText.textContent = "Failed.";
    showToast(d.error || "Bulk copy failed.", "error");
    setBusy(false);
    setTimeout(() => {
      bulkElements.progress.style.display = "none";
      bulkElements.progressFill.style.width = "0%";
    }, 3000);
  });

  // EventSource fires generic "error" on any connection issue AND after close.
  // Only treat it as a real error if we haven't received "done" or "error_msg".
  let streamFinished = false;
  const origDone = evtSource.listeners?.done;
  evtSource.addEventListener("done", () => { streamFinished = true; });
  evtSource.addEventListener("error_msg", () => { streamFinished = true; });

  evtSource.onerror = () => {
    evtSource.close();
    if (streamFinished) return; // Normal close after done/error_msg
    bulkElements.progressText.textContent = "Connection lost.";
    showToast("SSE connection lost. Check server logs.", "error");
    setBusy(false);
    setTimeout(() => {
      bulkElements.progress.style.display = "none";
      bulkElements.progressFill.style.width = "0%";
    }, 3000);
  };
}

bulkElements.copyBtn.addEventListener("click", bulkCopy);
bulkElements.modalClose.addEventListener("click", () => {
  bulkElements.modal.style.display = "none";
});
bulkElements.modal.addEventListener("click", (e) => {
  if (e.target === bulkElements.modal) bulkElements.modal.style.display = "none";
});

// removed fill-now button
elements.saveSession.addEventListener("click", saveSession);
elements.clearSession.addEventListener("click", clearSession);
elements.fetchSource.addEventListener("click", fetchSourceValue);
elements.copyProperty.addEventListener("click", copyProperty);

// --- Sync Properties ---
const syncModal = document.querySelector("#sync-modal");
const syncModalClose = document.querySelector("#sync-modal-close");
const syncLoading = document.querySelector("#sync-loading");
const syncResults = document.querySelector("#sync-results");
const syncSummary = document.querySelector("#sync-summary");
const syncAddedSection = document.querySelector("#sync-added-section");
const syncUpdatedSection = document.querySelector("#sync-updated-section");
const syncRemovedSection = document.querySelector("#sync-removed-section");
const syncAddedTbody = document.querySelector("#sync-added-tbody");
const syncUpdatedTbody = document.querySelector("#sync-updated-tbody");
const syncRemovedTbody = document.querySelector("#sync-removed-tbody");
const syncNoChanges = document.querySelector("#sync-nochanges");
const syncApplyBtn = document.querySelector("#sync-apply-btn");

let lastScanData = null;

document.querySelector("#sync-properties-btn").addEventListener("click", async () => {
  syncModal.style.display = "flex";
  syncLoading.style.display = "block";
  syncResults.style.display = "none";
  syncApplyBtn.style.display = "none";
  lastScanData = null;

  try {
    const data = await callApi("/api/sync-scan", "GET");
    lastScanData = data;
    renderSyncResults(data);
  } catch (err) {
    syncLoading.textContent = "Error: " + err.message;
  }
});

function renderSyncResults(data) {
  syncLoading.style.display = "none";
  syncResults.style.display = "block";

  syncSummary.innerHTML =
    `<span>Current: <strong>${data.currentCount}</strong></span>` +
    `<span>Scanned: <strong>${data.scannedCount}</strong></span>` +
    `<span class="stat set">New: <strong>${data.added.length}</strong></span>` +
    `<span class="stat skipped">Updated: <strong>${(data.updated || []).length}</strong></span>` +
    `<span class="stat error">Removed: <strong>${data.removed.length}</strong></span>`;

  if (data.added.length === 0 && data.removed.length === 0 && (data.updated || []).length === 0) {
    syncNoChanges.style.display = "block";
    syncAddedSection.style.display = "none";
    syncUpdatedSection.style.display = "none";
    syncRemovedSection.style.display = "none";
    syncApplyBtn.style.display = "none";
    return;
  }

  syncNoChanges.style.display = "none";

  if (data.added.length > 0) {
    syncAddedSection.style.display = "block";
    syncAddedTbody.innerHTML = data.added.map((p, i) =>
      `<tr class="sync-row-added"><td><input type="checkbox" class="sync-cb sync-add-cb" data-idx="${i}" checked /></td><td>${p.property}</td><td>${p.entity_type}</td><td>${p.context}</td><td>${p.feature || "-"}</td><td>${p.source || ""}</td></tr>`
    ).join("");
  } else {
    syncAddedSection.style.display = "none";
  }

  if ((data.updated || []).length > 0) {
    syncUpdatedSection.style.display = "block";
    syncUpdatedTbody.innerHTML = data.updated.map((entry, i) =>
      `<tr class="sync-row-updated"><td><input type="checkbox" class="sync-cb sync-upd-cb" data-idx="${i}" checked /></td><td>${entry.scanned.property}</td><td>${entry.scanned.entity_type}</td><td>${entry.scanned.context}</td><td>${entry.scanned.feature || "-"}</td><td>${describeEntityIdConfig(entry.current)}</td><td>${describeEntityIdConfig(entry.scanned)}</td></tr>`
    ).join("");
  } else {
    syncUpdatedSection.style.display = "none";
  }

  if (data.removed.length > 0) {
    syncRemovedSection.style.display = "block";
    syncRemovedTbody.innerHTML = data.removed.map((p, i) =>
      `<tr class="sync-row-removed"><td><input type="checkbox" class="sync-cb sync-rm-cb" data-idx="${i}" checked /></td><td>${p.property}</td><td>${p.entity_type}</td><td>${p.context}</td><td>${p.feature || "-"}</td><td>${describeEntityIdConfig(p)}</td></tr>`
    ).join("");
  } else {
    syncRemovedSection.style.display = "none";
  }

  syncApplyBtn.style.display = "inline-block";
}

syncApplyBtn.addEventListener("click", async () => {
  if (!lastScanData) return;

  // Determine which adds/removes are checked
  const addChecked = new Set();
  document.querySelectorAll(".sync-add-cb:checked").forEach(cb => addChecked.add(Number(cb.dataset.idx)));
  const updChecked = new Set();
  document.querySelectorAll(".sync-upd-cb:checked").forEach(cb => updChecked.add(Number(cb.dataset.idx)));
  const rmChecked = new Set();
  document.querySelectorAll(".sync-rm-cb:checked").forEach(cb => rmChecked.add(Number(cb.dataset.idx)));

  // Build new properties list: current - checked removals, replace checked updates, then add checked additions.
  const rmKeys = new Set();
  lastScanData.removed.forEach((p, i) => {
    if (rmChecked.has(i)) rmKeys.add(buildPropertyKey(p));
  });

  const updateMap = new Map();
  (lastScanData.updated || []).forEach((entry, i) => {
    if (updChecked.has(i)) updateMap.set(buildPropertyKey(entry.current), entry.scanned);
  });

  const newProps = [];
  lastScanData.current.forEach((property) => {
    const key = buildPropertyKey(property);
    if (rmKeys.has(key)) return;
    if (updateMap.has(key)) {
      newProps.push(updateMap.get(key));
      return;
    }
    newProps.push(property);
  });

  lastScanData.added.forEach((p, i) => {
    if (addChecked.has(i)) newProps.push(p);
  });

  try {
    const result = await callApi("/api/sync-apply", "POST", { properties: newProps });
    showToast(`Applied! ${result.count} properties in registry now.`);
    syncModal.style.display = "none";
  } catch (err) {
    showToast("Apply failed: " + err.message, "error");
  }
});

syncModalClose.addEventListener("click", () => { syncModal.style.display = "none"; });
syncModal.addEventListener("click", (e) => { if (e.target === syncModal) syncModal.style.display = "none"; });

fillCurrentTimestamps();
refreshSessionStatus();
