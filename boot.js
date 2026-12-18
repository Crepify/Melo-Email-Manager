/* boot: theme & transparency before first paint (strict CSP) */
try {
  var st = JSON.parse(localStorage.getItem("melo_state_v4") || "{}");
  var prefersDark = window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)").matches;
  var mode = st.themeMode || (st.theme === "dark" || st.theme === "light" ? st.theme : "system");
  var theme = mode === "system" ? (prefersDark ? "dark" : "light") : mode;
  document.documentElement.dataset.theme = theme;
  document.documentElement.dataset.reduceTransparency = st.reduceTransparency ? "1" : "0";
} catch (e) {
  document.documentElement.dataset.theme = "light";
  document.documentElement.dataset.reduceTransparency = "0";
}
