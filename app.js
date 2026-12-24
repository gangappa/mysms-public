(() => {
  const root = document.documentElement;
  const toggle = document.getElementById("theme-toggle");
  const modes = ["system", "light", "dark"];
  const labels = { system: "System", light: "Light", dark: "Dark" };

  function applyTheme(mode) {
    if (mode === "system") root.removeAttribute("data-theme");
    else root.setAttribute("data-theme", mode);
    if (toggle) {
      toggle.textContent = labels[mode] || labels.system;
      toggle.setAttribute("aria-label", `Color theme: ${labels[mode] || labels.system}. Click to switch.`);
    }
  }

  let current = "system";
  try {
    const saved = localStorage.getItem("mysms_theme");
    if (modes.includes(saved)) current = saved;
  } catch (_) {}
  applyTheme(current);

  if (toggle) {
    toggle.addEventListener("click", () => {
      current = modes[(modes.indexOf(current) + 1) % modes.length];
      applyTheme(current);
      try { localStorage.setItem("mysms_theme", current); } catch (_) {}
    });
  }

  // Interactive v1.3 app icon & theme preset preview
  const preview = document.getElementById("theme-preview");
  const caption = document.getElementById("preset-caption");
  const buttons = document.querySelectorAll(".icon-choice[data-preset]");
  const captions = {
    violet: "Violet launcher icon + matching purple app accent.",
    blue: "Blue launcher icon + crisp cobalt app accent.",
    teal: "Teal launcher icon + calm emerald-teal app accent.",
    green: "Green launcher icon + clean forest-green app accent.",
    black: "Black launcher icon + minimal OLED dark monochrome theme.",
    white: "White launcher icon + clean Paper white monochrome theme."
  };

  if (preview && buttons.length) {
    buttons.forEach((btn) => {
      btn.addEventListener("click", () => {
        const preset = btn.getAttribute("data-preset") || "violet";
        preview.setAttribute("data-preset", preset);
        if (caption) caption.textContent = captions[preset] || captions.violet;
        buttons.forEach((other) => {
          const isActive = other === btn;
          other.classList.toggle("active", isActive);
          other.setAttribute("aria-pressed", String(isActive));
        });
      });
    });
  }
})();
