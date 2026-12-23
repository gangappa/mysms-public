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
})();
