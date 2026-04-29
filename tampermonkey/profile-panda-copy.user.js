// ==UserScript==
// @name         Profile Panda Copier
// @namespace    zomans.tools
// @version      1.0.0
// @description  Copy Profile Panda properties from prod/default to a target forceserver directly inside admin.zomans.com.
// @match        https://admin.zomans.com/admin/profile-panda/property_dashboard.php*
// @grant        GM_addStyle
// @run-at       document-idle
// ==/UserScript==

(function () {
  "use strict";

  const DEFAULTS = {
    context: "o2.experiments",
    entity_type: "user",
    targetForceServer: "aa110",
    ttl: "0",
    valueDtype: "val_string",
  };

  const state = {
    busy: false,
  };

  const css = `
    #ppc-root {
      bottom: 20px;
      color: #eef5fb;
      font-family: "Segoe UI Variable", "Avenir Next", sans-serif;
      position: fixed;
      right: 20px;
      width: min(460px, calc(100vw - 24px));
      z-index: 2147483647;
    }

    #ppc-root * {
      box-sizing: border-box;
    }

    .ppc-card {
      backdrop-filter: blur(14px);
      background:
        radial-gradient(circle at top right, rgba(142, 225, 199, 0.16), transparent 28%),
        linear-gradient(160deg, rgba(10, 21, 33, 0.96), rgba(13, 26, 39, 0.96));
      border: 1px solid rgba(166, 191, 217, 0.2);
      border-radius: 22px;
      box-shadow: 0 24px 50px rgba(0, 0, 0, 0.28);
      overflow: hidden;
    }

    .ppc-header {
      align-items: center;
      display: flex;
      gap: 12px;
      justify-content: space-between;
      padding: 16px 18px 12px;
    }

    .ppc-title {
      margin: 0;
      font-family: Georgia, serif;
      font-size: 20px;
      line-height: 1.1;
    }

    .ppc-subtitle {
      color: #aab8c8;
      font-size: 12px;
      margin-top: 4px;
    }

    .ppc-pill {
      background: rgba(255, 255, 255, 0.08);
      border-radius: 999px;
      color: #bcd0e2;
      font-size: 12px;
      font-weight: 700;
      padding: 7px 10px;
      white-space: nowrap;
    }

    .ppc-pill.good {
      background: rgba(37, 184, 154, 0.18);
      color: #8ee1c7;
    }

    .ppc-pill.bad {
      background: rgba(255, 122, 122, 0.16);
      color: #ffb1b1;
    }

    .ppc-body {
      display: grid;
      gap: 14px;
      padding: 0 18px 18px;
    }

    .ppc-label {
      display: flex;
      flex-direction: column;
      gap: 7px;
    }

    .ppc-label span {
      color: #dbe7f1;
      font-size: 12px;
      font-weight: 700;
      letter-spacing: 0.02em;
    }

    .ppc-grid {
      display: grid;
      gap: 12px;
      grid-template-columns: repeat(2, minmax(0, 1fr));
    }

    .ppc-wide {
      grid-column: 1 / -1;
    }

    .ppc-input,
    .ppc-textarea,
    .ppc-pre {
      background: rgba(3, 11, 18, 0.72);
      border: 1px solid rgba(255, 255, 255, 0.12);
      border-radius: 14px;
      color: #eef5fb;
      font: inherit;
      min-width: 0;
      padding: 11px 12px;
      width: 100%;
    }

    .ppc-input:focus,
    .ppc-textarea:focus {
      border-color: rgba(142, 225, 199, 0.75);
      box-shadow: 0 0 0 4px rgba(37, 184, 154, 0.14);
      outline: none;
    }

    .ppc-textarea {
      line-height: 1.45;
      min-height: 90px;
      resize: vertical;
    }

    .ppc-buttons {
      display: flex;
      flex-wrap: wrap;
      gap: 10px;
    }

    .ppc-button {
      align-items: center;
      appearance: none;
      background: linear-gradient(135deg, #8ee1c7 0%, #d7ffb4 100%);
      border: 0;
      border-radius: 999px;
      color: #072117;
      cursor: pointer;
      display: inline-flex;
      font-weight: 700;
      justify-content: center;
      min-height: 40px;
      padding: 0 14px;
    }

    .ppc-button.ghost {
      background: rgba(255, 255, 255, 0.08);
      border: 1px solid rgba(255, 255, 255, 0.12);
      color: #eef5fb;
    }

    .ppc-button:disabled {
      cursor: wait;
      opacity: 0.65;
    }

    .ppc-note {
      color: #aab8c8;
      font-size: 12px;
      line-height: 1.5;
      margin: 0;
    }

    .ppc-pre {
      font-size: 12px;
      line-height: 1.45;
      margin: 0;
      max-height: 180px;
      min-height: 100px;
      overflow: auto;
      white-space: pre-wrap;
      word-break: break-word;
    }

    .ppc-row {
      align-items: center;
      display: flex;
      gap: 10px;
      justify-content: space-between;
    }

    .ppc-row strong {
      font-size: 13px;
    }

    .ppc-mini {
      color: #aab8c8;
      font-size: 12px;
    }

    @media (max-width: 640px) {
      #ppc-root {
        bottom: 12px;
        left: 12px;
        right: 12px;
        width: auto;
      }

      .ppc-grid {
        grid-template-columns: 1fr;
      }
    }
  `;

  function addStyle(styleText) {
    if (typeof GM_addStyle === "function") {
      GM_addStyle(styleText);
      return;
    }

    const tag = document.createElement("style");
    tag.textContent = styleText;
    document.head.appendChild(tag);
  }

  function nowUnix() {
    return Math.floor(Date.now() / 1000).toString();
  }

  function delay(milliseconds) {
    return new Promise((resolve) => window.setTimeout(resolve, milliseconds));
  }

  function prettyPrint(value) {
    if (typeof value === "string") {
      return value;
    }

    return JSON.stringify(value, null, 2);
  }

  function getCookieValue(name) {
    const encodedName = `${encodeURIComponent(name)}=`;
    const cookies = document.cookie ? document.cookie.split("; ") : [];

    for (const entry of cookies) {
      if (!entry.startsWith(encodedName)) {
        continue;
      }

      return decodeURIComponent(entry.slice(encodedName.length));
    }

    return "";
  }

  function clearForceServerCookie() {
    const expires = "expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/; SameSite=Lax";
    const host = window.location.hostname;
    document.cookie = `forceserver=; ${expires}`;
    document.cookie = `forceserver=; domain=${host}; ${expires}`;
    document.cookie = `forceserver=; domain=.zomans.com; ${expires}`;
  }

  function setForceServerCookie(value) {
    clearForceServerCookie();

    if (!value) {
      return;
    }

    const encoded = encodeURIComponent(String(value).trim());
    document.cookie = `forceserver=${encoded}; domain=.zomans.com; path=/; SameSite=Lax`;
  }

  async function runInEnvironment(forceserver, task) {
    const originalForceServer = getCookieValue("forceserver");
    setForceServerCookie(forceserver);
    await delay(50);

    try {
      return await task();
    } finally {
      if (originalForceServer) {
        setForceServerCookie(originalForceServer);
      } else {
        clearForceServerCookie();
      }
      await delay(50);
    }
  }

  function extractCsrfTokenFromHtml(html) {
    const patterns = [
      /name=["']csrf_token["'][^>]*value=["']([^"']+)["']/i,
      /["']csrf_token["']\s*[:=]\s*["']([^"']+)["']/i,
      /csrf_token\s*=\s*["']([^"']+)["']/i,
      /csrfToken\s*[:=]\s*["']([^"']+)["']/i,
    ];

    for (const pattern of patterns) {
      const match = pattern.exec(html);
      if (match && match[1]) {
        return match[1];
      }
    }

    return "";
  }

  async function fetchDashboardHtml() {
    const response = await fetch("/admin/profile-panda/property_dashboard.php", {
      cache: "no-store",
      credentials: "same-origin",
      headers: {
        Accept: "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
      },
    });

    const html = await response.text();
    return {
      html,
      ok: response.ok,
      status: response.status,
      url: response.url,
    };
  }

  async function fetchCsrfTokenInEnvironment(forceserver) {
    return runInEnvironment(forceserver, async () => {
      const page = await fetchDashboardHtml();
      const token = extractCsrfTokenFromHtml(page.html);

      if (!token) {
        throw new Error(
          `Could not find csrf_token for ${forceserver ? `forceserver=${forceserver}` : "prod/default"}. Make sure you are logged in and the dashboard page is accessible.`
        );
      }

      return {
        page,
        token,
      };
    });
  }

  async function postForm(path, payload) {
    const body = new URLSearchParams();
    for (const [key, value] of Object.entries(payload)) {
      if (value === undefined || value === null) {
        continue;
      }
      body.set(key, String(value));
    }

    const response = await fetch(path, {
      body,
      cache: "no-store",
      credentials: "same-origin",
      headers: {
        Accept: "application/json, text/plain, */*",
        "Content-Type": "application/x-www-form-urlencoded; charset=UTF-8",
        "X-Requested-With": "XMLHttpRequest",
      },
      method: "POST",
    });

    const raw = await response.text();
    return {
      ok: response.ok,
      raw,
      status: response.status,
      url: response.url,
    };
  }

  function stripWrappingQuotes(text) {
    if (
      (text.startsWith('"') && text.endsWith('"')) ||
      (text.startsWith("'") && text.endsWith("'"))
    ) {
      return text.slice(1, -1);
    }

    return text;
  }

  function looksLikeHtml(text) {
    return /<(?:!doctype|html|head|body|script|form)\b/i.test(text);
  }

  function tryParseJson(text) {
    try {
      return {
        ok: true,
        value: JSON.parse(text),
      };
    } catch (error) {
      return {
        ok: false,
      };
    }
  }

  function findLikelyValue(input, depth = 0) {
    if (depth > 4 || input === null || input === undefined) {
      return null;
    }

    if (["string", "number", "boolean"].includes(typeof input)) {
      return String(input);
    }

    if (Array.isArray(input)) {
      for (const entry of input) {
        const found = findLikelyValue(entry, depth + 1);
        if (found !== null) {
          return found;
        }
      }
      return null;
    }

    if (typeof input === "object") {
      const keys = [
        "value",
        "property_value",
        "propertyValue",
        "property_value_string",
        "data",
        "result",
        "response",
      ];

      for (const key of keys) {
        if (!(key in input)) {
          continue;
        }

        const found = findLikelyValue(input[key], depth + 1);
        if (found !== null) {
          return found;
        }
      }

      for (const entry of Object.values(input)) {
        const found = findLikelyValue(entry, depth + 1);
        if (found !== null) {
          return found;
        }
      }
    }

    return null;
  }

  function parsePropertyValue(raw) {
    const trimmed = String(raw || "").trim();
    if (!trimmed) {
      return {
        strategy: "empty",
        value: "",
      };
    }

    const parsedJson = tryParseJson(trimmed);
    if (parsedJson.ok) {
      return {
        parsedJson: parsedJson.value,
        strategy: "json",
        value: findLikelyValue(parsedJson.value),
      };
    }

    const unquoted = stripWrappingQuotes(trimmed);
    if (!looksLikeHtml(unquoted)) {
      return {
        strategy: "text",
        value: unquoted,
      };
    }

    return {
      strategy: "unparsed",
      value: null,
    };
  }

  function parsePayloadIntoForm(rawPayload, elements) {
    const normalized = rawPayload.trim().replace(/^\?/, "");
    if (!normalized) {
      throw new Error("Paste a payload before parsing it.");
    }

    const params = new URLSearchParams(normalized);
    const assign = (key, element) => {
      const value = params.get(key);
      if (value !== null) {
        element.value = value;
      }
    };

    assign("entity_type", elements.entityType);
    assign("entity_id", elements.entityId);
    assign("context", elements.context);
    assign("property", elements.property);
    assign("feature", elements.feature);
    assign("value", elements.manualValue);
    assign("valueDtype", elements.valueDtype);
    assign("ttl", elements.ttl);
    assign("startTime", elements.startTime);
    assign("endTime", elements.endTime);

    const action = params.get("action");
    if (action === "set_property_value") {
      const maybeForce = params.get("forceserver");
      if (maybeForce) {
        elements.targetForceServer.value = maybeForce;
      }
    }
  }

  function readForm(elements) {
    return {
      context: elements.context.value.trim(),
      entity_id: elements.entityId.value.trim(),
      entity_type: elements.entityType.value.trim(),
      endTime: elements.endTime.value.trim(),
      feature: elements.feature.value.trim(),
      manualValue: elements.manualValue.value,
      property: elements.property.value.trim(),
      sourceForceServer: elements.sourceForceServer.value.trim(),
      startTime: elements.startTime.value.trim(),
      targetForceServer: elements.targetForceServer.value.trim(),
      ttl: elements.ttl.value.trim(),
      valueDtype: elements.valueDtype.value.trim(),
    };
  }

  function validateSharedFields(form) {
    const required = ["entity_type", "entity_id", "context", "property"];
    for (const field of required) {
      if (!form[field]) {
        throw new Error(`Missing required field: ${field}`);
      }
    }
  }

  async function readSourceValue(form) {
    validateSharedFields(form);

    return runInEnvironment(form.sourceForceServer, async () => {
      const csrf = await fetchDashboardHtml();
      const token = extractCsrfTokenFromHtml(csrf.html);
      if (!token) {
        throw new Error("Could not find a source csrf_token.");
      }

      const requestPayload = {
        action: "get_property_value",
        context: form.context,
        csrf_token: token,
        entity_id: form.entity_id,
        entity_type: form.entity_type,
        feature: form.feature,
        property: form.property,
      };

      const response = await postForm("/admin/profile-panda/property_dashboard.php", requestPayload);
      const parsed = parsePropertyValue(response.raw);

      return {
        parsed,
        requestPayload,
        response,
      };
    });
  }

  async function writeTargetValue(form, valueToSet) {
    validateSharedFields(form);

    return runInEnvironment(form.targetForceServer || DEFAULTS.targetForceServer, async () => {
      const csrf = await fetchDashboardHtml();
      const token = extractCsrfTokenFromHtml(csrf.html);
      if (!token) {
        throw new Error("Could not find a target csrf_token.");
      }

      const requestPayload = {
        action: "set_property_value",
        context: form.context,
        csrf_token: token,
        endTime: form.endTime || form.startTime || nowUnix(),
        entity_id: form.entity_id,
        entity_type: form.entity_type,
        feature: form.feature,
        property: form.property,
        startTime: form.startTime || nowUnix(),
        ttl: form.ttl || DEFAULTS.ttl,
        value: valueToSet,
        valueDtype: form.valueDtype || DEFAULTS.valueDtype,
      };

      const response = await postForm(
        "/php/profile_panda/profile_panda_handler.php",
        requestPayload
      );

      return {
        requestPayload,
        response,
      };
    });
  }

  function setBusy(elements, busy) {
    state.busy = busy;
    for (const element of [elements.parseButton, elements.fillNowButton, elements.readButton, elements.copyButton]) {
      element.disabled = busy;
    }
  }

  function setStatus(elements, label, tone) {
    elements.status.textContent = label;
    elements.status.className = tone ? `ppc-pill ${tone}` : "ppc-pill";
  }

  function renderValue(elements, value) {
    if (value === "" || value === undefined || value === null) {
      elements.value.textContent = "(empty)";
      return;
    }

    elements.value.textContent = String(value);
  }

  function renderLog(element, value) {
    element.textContent = typeof value === "string" ? value : prettyPrint(value);
  }

  function showToast(elements, message, tone) {
    elements.toast.textContent = message;
    elements.toast.className = tone ? `ppc-pill ${tone}` : "ppc-pill";
  }

  function buildUI() {
    const root = document.createElement("section");
    root.id = "ppc-root";
    root.innerHTML = `
      <div class="ppc-card">
        <div class="ppc-header">
          <div>
            <h1 class="ppc-title">Profile Panda Copier</h1>
            <div class="ppc-subtitle">Uses your current admin.zomans.com login automatically</div>
          </div>
          <div id="ppc-status" class="ppc-pill">Ready</div>
        </div>

        <div class="ppc-body">
          <label class="ppc-label">
            <span>Raw payload helper</span>
            <textarea id="ppc-raw-payload" class="ppc-textarea" placeholder="Paste a get/set payload here to auto-fill the form."></textarea>
          </label>

          <div class="ppc-buttons">
            <button id="ppc-parse" type="button" class="ppc-button ghost">Parse Payload</button>
            <button id="ppc-fill-now" type="button" class="ppc-button ghost">Set Times To Now</button>
          </div>

          <div class="ppc-grid">
            <label class="ppc-label">
              <span>Entity type</span>
              <input id="ppc-entity-type" class="ppc-input" type="text" value="${DEFAULTS.entity_type}" />
            </label>

            <label class="ppc-label">
              <span>Entity ID</span>
              <input id="ppc-entity-id" class="ppc-input" type="text" />
            </label>

            <label class="ppc-label ppc-wide">
              <span>Context</span>
              <input id="ppc-context" class="ppc-input" type="text" value="${DEFAULTS.context}" />
            </label>

            <label class="ppc-label ppc-wide">
              <span>Property</span>
              <input id="ppc-property" class="ppc-input" type="text" />
            </label>

            <label class="ppc-label ppc-wide">
              <span>Feature</span>
              <input id="ppc-feature" class="ppc-input" type="text" />
            </label>

            <label class="ppc-label">
              <span>Source forceserver</span>
              <input id="ppc-source-force" class="ppc-input" type="text" placeholder="Blank means prod/default" />
            </label>

            <label class="ppc-label">
              <span>Target forceserver</span>
              <input id="ppc-target-force" class="ppc-input" type="text" value="${DEFAULTS.targetForceServer}" />
            </label>

            <label class="ppc-label">
              <span>Value dtype</span>
              <input id="ppc-value-dtype" class="ppc-input" type="text" value="${DEFAULTS.valueDtype}" />
            </label>

            <label class="ppc-label">
              <span>TTL</span>
              <input id="ppc-ttl" class="ppc-input" type="text" value="${DEFAULTS.ttl}" />
            </label>

            <label class="ppc-label">
              <span>Start time</span>
              <input id="ppc-start-time" class="ppc-input" type="text" />
            </label>

            <label class="ppc-label">
              <span>End time</span>
              <input id="ppc-end-time" class="ppc-input" type="text" />
            </label>

            <label class="ppc-label ppc-wide">
              <span>Manual value override</span>
              <input id="ppc-manual-value" class="ppc-input" type="text" placeholder="Optional. Leave blank to read the live source value." />
            </label>
          </div>

          <div class="ppc-buttons">
            <button id="ppc-read" type="button" class="ppc-button ghost">Read Source Value</button>
            <button id="ppc-copy" type="button" class="ppc-button">Copy To Target</button>
          </div>

          <p class="ppc-note">
            The script temporarily switches the <code>forceserver</code> cookie for each request, fetches a fresh CSRF token in that environment, then restores your original cookie.
          </p>

          <div class="ppc-row">
            <strong>Current value</strong>
            <span id="ppc-value" class="ppc-mini">No value fetched yet.</span>
          </div>

          <div class="ppc-grid">
            <div class="ppc-wide">
              <div class="ppc-mini">Source response</div>
              <pre id="ppc-source" class="ppc-pre">No source request yet.</pre>
            </div>
            <div class="ppc-wide">
              <div class="ppc-mini">Target response</div>
              <pre id="ppc-target" class="ppc-pre">No target request yet.</pre>
            </div>
          </div>

          <div id="ppc-toast" class="ppc-pill">Ready to use.</div>
        </div>
      </div>
    `;

    document.body.appendChild(root);

    const elements = {
      context: root.querySelector("#ppc-context"),
      copyButton: root.querySelector("#ppc-copy"),
      endTime: root.querySelector("#ppc-end-time"),
      entityId: root.querySelector("#ppc-entity-id"),
      entityType: root.querySelector("#ppc-entity-type"),
      feature: root.querySelector("#ppc-feature"),
      fillNowButton: root.querySelector("#ppc-fill-now"),
      manualValue: root.querySelector("#ppc-manual-value"),
      parseButton: root.querySelector("#ppc-parse"),
      property: root.querySelector("#ppc-property"),
      rawPayload: root.querySelector("#ppc-raw-payload"),
      readButton: root.querySelector("#ppc-read"),
      source: root.querySelector("#ppc-source"),
      sourceForceServer: root.querySelector("#ppc-source-force"),
      startTime: root.querySelector("#ppc-start-time"),
      status: root.querySelector("#ppc-status"),
      target: root.querySelector("#ppc-target"),
      targetForceServer: root.querySelector("#ppc-target-force"),
      toast: root.querySelector("#ppc-toast"),
      ttl: root.querySelector("#ppc-ttl"),
      value: root.querySelector("#ppc-value"),
      valueDtype: root.querySelector("#ppc-value-dtype"),
    };

    return elements;
  }

  function fillCurrentTimes(elements) {
    const current = nowUnix();
    elements.startTime.value = current;
    elements.endTime.value = current;
  }

  async function handleRead(elements) {
    if (state.busy) {
      return;
    }

    setBusy(elements, true);
    setStatus(elements, "Reading source", "");
    showToast(elements, "Reading source value from the selected environment.", "");

    try {
      const result = await readSourceValue(readForm(elements));
      renderValue(elements, result.parsed.value);
      renderLog(elements.source, {
        parseStrategy: result.parsed.strategy,
        requestPayload: result.requestPayload,
        response: result.response,
      });
      renderLog(elements.target, "No target request yet.");
      setStatus(elements, "Source ready", "good");
      showToast(elements, "Source value fetched successfully.", "good");
    } catch (error) {
      renderLog(elements.source, error.message);
      setStatus(elements, "Source failed", "bad");
      showToast(elements, error.message, "bad");
    } finally {
      setBusy(elements, false);
    }
  }

  async function handleCopy(elements) {
    if (state.busy) {
      return;
    }

    setBusy(elements, true);
    setStatus(elements, "Copying", "");
    showToast(elements, "Copying property to the target environment.", "");

    try {
      const form = readForm(elements);
      let sourceResult = null;
      let valueToSet = form.manualValue;

      if (!valueToSet) {
        sourceResult = await readSourceValue(form);
        valueToSet = sourceResult.parsed.value;
      }

      if (valueToSet === null || valueToSet === undefined) {
        throw new Error(
          "Could not parse the source value automatically. Provide a manual override if the source response is not a plain value."
        );
      }

      const targetResult = await writeTargetValue(form, valueToSet);

      renderValue(elements, valueToSet);
      renderLog(
        elements.source,
        sourceResult
          ? {
              parseStrategy: sourceResult.parsed.strategy,
              requestPayload: sourceResult.requestPayload,
              response: sourceResult.response,
            }
          : "Source fetch skipped because a manual override value was provided."
      );
      renderLog(elements.target, {
        copiedValue: valueToSet,
        requestPayload: targetResult.requestPayload,
        response: targetResult.response,
      });
      setStatus(elements, "Copy complete", "good");
      showToast(elements, "Property copied to the target environment.", "good");
    } catch (error) {
      renderLog(elements.target, error.message);
      setStatus(elements, "Copy failed", "bad");
      showToast(elements, error.message, "bad");
    } finally {
      setBusy(elements, false);
    }
  }

  function wireUp(elements) {
    elements.parseButton.addEventListener("click", () => {
      try {
        parsePayloadIntoForm(elements.rawPayload.value, elements);
        showToast(elements, "Payload parsed into the form.", "good");
      } catch (error) {
        showToast(elements, error.message, "bad");
      }
    });

    elements.fillNowButton.addEventListener("click", () => {
      fillCurrentTimes(elements);
      showToast(elements, "Timestamps updated to the current Unix time.", "good");
    });

    elements.readButton.addEventListener("click", () => {
      void handleRead(elements);
    });

    elements.copyButton.addEventListener("click", () => {
      void handleCopy(elements);
    });
  }

  function boot() {
    if (document.querySelector("#ppc-root")) {
      return;
    }

    addStyle(css);
    const elements = buildUI();
    fillCurrentTimes(elements);
    wireUp(elements);
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", boot, { once: true });
  } else {
    boot();
  }
})();
