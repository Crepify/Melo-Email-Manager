/* Contrast guard — verifies WCAG AA pairs for Melo's Light & Dark paper/glass tokens.
   Run: node tests/contrast.test.mjs */
const lum = (c) => {
  const s = c.map((v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); });
  return 0.2126 * s[0] + 0.7152 * s[1] + 0.0722 * s[2];
};
const rgb = (h) => {
  h = h.replace("#", "");
  if (h.length === 3) h = h.split("").map((c) => c + c).join("");
  return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)];
};
const cr = (a, b) => {
  const l1 = lum(rgb(a)), l2 = lum(rgb(b));
  return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
};
const mix = (a, b, t) => {
  const A = rgb(a), B = rgb(b);
  return "#" + A.map((v, i) => Math.round(v * t + B[i] * (1 - t)).toString(16).padStart(2, "0")).join("");
};

let fails = 0;
const assertCR = (name, a, b, min) => {
  const r = cr(a, b);
  const ok = r >= min;
  if (!ok) fails++;
  console.log(`${ok ? "PASS" : "FAIL"}  ${name}: ${r.toFixed(2)} (need ${min})`);
};

// Light mode
assertCR("light primary on surface", "#1D1D1F", "#FFFFFF", 4.5);
assertCR("light secondary on surface", "#5C5C62", "#FFFFFF", 4.5);
assertCR("light tertiary on surface", "#6E6E73", "#FFFFFF", 4.5);
assertCR("light primary on canvas", "#1D1D1F", "#FBFBFD", 4.5);
assertCR("light accent-on on accent", "#FFFFFF", "#0071E3", 4.5);
assertCR("light accent-ink on selected", "#0066CC", mix("#0071E3", "#FFFFFF", 0.085), 4.5);
assertCR("light danger on surface", "#C9342D", "#FFFFFF", 4.5);
assertCR("light success on surface", "#1F7A3E", "#FFFFFF", 4.5);

// Dark mode
assertCR("dark primary on surface", "#F5F5F7", "#1B1C20", 4.5);
assertCR("dark secondary on surface", "#A1A1A6", "#1B1C20", 4.5);
assertCR("dark tertiary on surface", "#8E8E93", "#1B1C20", 4.5);
assertCR("dark primary on canvas", "#F5F5F7", "#141518", 4.5);
assertCR("dark accent-on on accent", "#0B121C", "#3DA0FF", 4.5);
assertCR("dark accent-ink on selected", "#5CB0FF", mix("#3DA0FF", "#1B1C20", 0.14), 4.5);
assertCR("dark danger on surface", "#FF6B63", "#1B1C20", 4.5);
assertCR("dark success on surface", "#46D17B", "#1B1C20", 4.5);

if (fails) {
  console.log(`\n${fails} contrast pair(s) regressed.`);
  process.exit(1);
}
console.log("\nAll measured contrast pairs pass.");
