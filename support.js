/*!
 * MySMS voluntary UPI support module.
 * Zero backend, zero trackers, zero external QR APIs.
 *
 * Update payment configuration below when needed, then redeploy website.
 */
(() => {
  "use strict";

  const SUPPORT_CONFIG = Object.freeze({
    payeeAddress: "hugarg29@nyes",
    payeeName: "MySMS Developer",
    currency: "INR",
    transactionNote: "Voluntary support for MySMS development",
    presets: Object.freeze([5, 10, 15]),
    defaultAmount: 10,
    minAmount: 1,
    maxAmount: 10000
  });

  /**
   * Validates user-supplied INR amount as untrusted input.
   * Rejects empty, negative, zero, NaN, Infinity, exponents, >2 decimals, and out-of-range values.
   */
  function validateAmount(raw, config = SUPPORT_CONFIG) {
    if (typeof raw === "number") {
      if (!Number.isFinite(raw)) {
        return { ok: false, error: `Enter an amount between \u20B9${config.minAmount} and \u20B9${config.maxAmount.toLocaleString("en-IN")}.` };
      }
      raw = raw.toString();
    }
    const text = String(raw ?? "").trim();
    if (!text) {
      return { ok: false, error: `Enter an amount between \u20B9${config.minAmount} and \u20B9${config.maxAmount.toLocaleString("en-IN")}.` };
    }
    // Strictly digits with optional fractional part (up to 2 decimals); rejects signs, spaces, and exponents.
    if (!/^\d+(?:\.\d{1,2})?$/.test(text)) {
      if (/[eE]/.test(text)) {
        return { ok: false, error: "Scientific notation is not allowed. Enter a plain INR amount." };
      }
      if (/^-/.test(text)) {
        return { ok: false, error: `Amount must be at least \u20B9${config.minAmount}.` };
      }
      if (/^\d+\.\d{3,}$/.test(text)) {
        return { ok: false, error: "Use at most 2 decimal places (e.g. 10 or 10.50)." };
      }
      return { ok: false, error: "Enter a valid INR amount using digits only." };
    }
    const num = Number(text);
    if (!Number.isFinite(num) || num < config.minAmount) {
      return { ok: false, error: `Minimum amount is \u20B9${config.minAmount}.` };
    }
    if (num > config.maxAmount) {
      return { ok: false, error: `Maximum amount is \u20B9${config.maxAmount.toLocaleString("en-IN")}.` };
    }
    const formatted = num.toFixed(2);
    const display = Number.isInteger(num) ? String(num) : formatted;
    return { ok: true, value: num, formatted, display };
  }

  /**
   * Builds the canonical UPI payment URI using encodeURIComponent (%20 for spaces).
   * Shared identically between the mobile one-tap deep link and the scannable QR code.
   */
  function buildUpiUri(amountFormatted, config = SUPPORT_CONFIG) {
    const check = validateAmount(amountFormatted, config);
    if (!check.ok) {
      throw new RangeError(check.error);
    }
    const params = [
      ["pa", config.payeeAddress],
      ["pn", config.payeeName],
      ["am", check.formatted],
      ["cu", config.currency],
      ["tn", config.transactionNote]
    ];
    const query = params
      .map(([k, v]) => `${encodeURIComponent(k)}=${encodeURIComponent(v)}`)
      .join("&");
    return `upi://pay?${query}`;
  }

  function renderQrSvg(uri) {
    if (typeof window === "undefined" || typeof window.qrcode !== "function") return null;
    if (window.qrcode.stringToBytesFuncs && window.qrcode.stringToBytesFuncs["UTF-8"]) {
      window.qrcode.stringToBytes = window.qrcode.stringToBytesFuncs["UTF-8"];
    }
    const qr = window.qrcode(0, "M");
    qr.addData(uri, "Byte");
    qr.make();
    const count = qr.getModuleCount();
    const quiet = 4;
    const size = count + quiet * 2;
    let d = "";
    for (let r = 0; r < count; r += 1) {
      for (let c = 0; c < count; c += 1) {
        if (qr.isDark(r, c)) {
          d += `M${c + quiet},${r + quiet}h1v1h-1z`;
        }
      }
    }
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${size} ${size}" width="212" height="212" shape-rendering="crispEdges" role="img" aria-label="UPI QR code for ${escapeAttr(uri)}"><rect width="${size}" height="${size}" fill="#ffffff"/><path d="${d}" fill="#11102a"/></svg>`;
  }

  function escapeAttr(str) {
    return String(str).replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  }

  if (typeof module !== "undefined" && module.exports) {
    module.exports = { SUPPORT_CONFIG, validateAmount, buildUpiUri };
  }
  if (typeof window === "undefined" || typeof document === "undefined") return;
  window.MySmsSupport = { SUPPORT_CONFIG, validateAmount, buildUpiUri };

  const section = document.getElementById("support");
  if (!section) return;

  const chipBtns = Array.from(section.querySelectorAll(".amt-chip[data-amount]"));
  const customWrap = document.getElementById("custom-amount-wrap");
  const customInput = document.getElementById("custom-amount-input");
  const errorEl = document.getElementById("custom-amount-error");
  const payBtn = document.getElementById("upi-pay-btn");
  const statusEl = document.getElementById("upi-status");
  const qrBox = document.getElementById("upi-qr-box");
  const qrLabel = document.getElementById("upi-qr-label");
  const copyBtn = document.getElementById("copy-upi-btn");
  const payeeEl = document.getElementById("upi-payee-id");

  if (payeeEl) payeeEl.textContent = SUPPORT_CONFIG.payeeAddress;

  let mode = String(SUPPORT_CONFIG.defaultAmount);
  let qrLoading = false;
  let qrReady = typeof window.qrcode === "function";
  let lastUri = "";

  function loadQrLibrary(onReady) {
    if (qrReady || typeof window.qrcode === "function") {
      qrReady = true;
      onReady();
      return;
    }
    if (qrLoading) return;
    qrLoading = true;
    const script = document.createElement("script");
    script.src = "./vendor/qrcode.min.js";
    script.async = true;
    script.onload = () => {
      qrReady = typeof window.qrcode === "function";
      qrLoading = false;
      onReady();
    };
    script.onerror = () => {
      qrLoading = false;
      if (qrBox) {
        qrBox.innerHTML = `<div class="qr-fallback">QR generator could not load. Use the UPI ID below to pay manually.</div>`;
      }
    };
    document.head.appendChild(script);
  }

  function setStatus(text) {
    if (statusEl) statusEl.textContent = text;
  }

  function updateQr(uri, displayAmount) {
    if (!qrBox) return;
    if (!uri) {
      qrBox.innerHTML = `<div class="qr-fallback">Enter a valid amount to update the QR code.</div>`;
      if (qrLabel) qrLabel.textContent = "Waiting for valid amount";
      return;
    }
    if (qrLabel) qrLabel.textContent = `QR amount: \u20B9${displayAmount}`;
    if (!qrReady) {
      qrBox.innerHTML = `<div class="qr-fallback">Loading local QR&hellip;</div>`;
      return;
    }
    try {
      const svg = renderQrSvg(uri);
      if (svg) qrBox.innerHTML = svg;
    } catch (_) {
      qrBox.innerHTML = `<div class="qr-fallback">Could not render QR code. Copy the UPI ID below instead.</div>`;
    }
  }

  function syncUi() {
    const isCustom = mode === "custom";
    if (customWrap) customWrap.hidden = !isCustom;

    chipBtns.forEach((btn) => {
      const active = btn.getAttribute("data-amount") === mode;
      btn.classList.toggle("active", active);
      btn.setAttribute("aria-pressed", String(active));
    });

    const raw = isCustom ? (customInput ? customInput.value : "") : mode;
    const result = validateAmount(raw, SUPPORT_CONFIG);

    if (!result.ok) {
      lastUri = "";
      if (errorEl) {
        errorEl.textContent = isCustom ? result.error : "";
        errorEl.hidden = !isCustom;
      }
      if (customInput && isCustom) customInput.setAttribute("aria-invalid", "true");
      if (payBtn) {
        payBtn.removeAttribute("href");
        payBtn.setAttribute("aria-disabled", "true");
        payBtn.classList.add("is-disabled");
        payBtn.textContent = "Enter a valid amount";
      }
      updateQr("", "");
      return;
    }

    if (errorEl) {
      errorEl.textContent = "";
      errorEl.hidden = true;
    }
    if (customInput) customInput.removeAttribute("aria-invalid");

    const uri = buildUpiUri(result.formatted, SUPPORT_CONFIG);
    lastUri = uri;

    if (payBtn) {
      payBtn.setAttribute("href", uri);
      payBtn.removeAttribute("aria-disabled");
      payBtn.classList.remove("is-disabled");
      payBtn.textContent = `Pay \u20B9${result.display} with UPI`;
    }
    updateQr(uri, result.display);
  }

  chipBtns.forEach((btn) => {
    btn.addEventListener("click", () => {
      mode = btn.getAttribute("data-amount") || String(SUPPORT_CONFIG.defaultAmount);
      setStatus("");
      syncUi();
      if (mode === "custom" && customInput) customInput.focus();
      if (!qrReady) loadQrLibrary(syncUi);
    });
  });

  if (customInput) {
    customInput.addEventListener("input", () => {
      setStatus("");
      syncUi();
    });
  }

  if (payBtn) {
    payBtn.addEventListener("click", (event) => {
      if (!lastUri || payBtn.getAttribute("aria-disabled") === "true") {
        event.preventDefault();
        return;
      }
      setStatus("Complete your payment in your UPI app. If nothing opens, scan the QR code or copy the UPI ID.");
    });
  }

  if (copyBtn) {
    copyBtn.addEventListener("click", async () => {
      const value = SUPPORT_CONFIG.payeeAddress;
      let copied = false;
      try {
        if (navigator.clipboard && window.isSecureContext) {
          await navigator.clipboard.writeText(value);
          copied = true;
        }
      } catch (_) {}
      if (!copied) {
        try {
          const ta = document.createElement("textarea");
          ta.value = value;
          ta.setAttribute("readonly", "");
          ta.style.position = "fixed";
          ta.style.left = "-9999px";
          document.body.appendChild(ta);
          ta.select();
          copied = document.execCommand("copy");
          document.body.removeChild(ta);
        } catch (_) {}
      }
      setStatus(copied ? `UPI ID copied: ${value}` : `Copy manually: ${value}`);
      copyBtn.textContent = copied ? "Copied" : "Copy UPI ID";
      if (copied) {
        window.setTimeout(() => { copyBtn.textContent = "Copy UPI ID"; }, 2200);
      }
    });
  }

  // Initial state (default ₹10); lazy-load local QR script when section nears viewport or #support is targeted.
  syncUi();
  if (window.location.hash === "#support") {
    loadQrLibrary(syncUi);
  }
  window.addEventListener("hashchange", () => {
    if (window.location.hash === "#support") loadQrLibrary(syncUi);
  });
  if ("IntersectionObserver" in window) {
    const obs = new IntersectionObserver((entries) => {
      if (entries.some((e) => e.isIntersecting)) {
        obs.disconnect();
        loadQrLibrary(syncUi);
      }
    }, { rootMargin: "600px 0px" });
    obs.observe(section);
  } else {
    loadQrLibrary(syncUi);
  }
})();
