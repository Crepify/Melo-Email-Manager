/* boot: theme before first paint (extracted from index.html for strict CSP) */
/* theme before first paint */
    try {
      var st = JSON.parse(localStorage.getItem("melo_state_v3") || "{}");
      document.documentElement.dataset.theme = st.theme === "dark" ? "dark" : "light";
      document.documentElement.dataset.round = st.roundness || "squircle";
    } catch (e) {
      document.documentElement.dataset.theme = "light";
      document.documentElement.dataset.round = "squircle";
    }
