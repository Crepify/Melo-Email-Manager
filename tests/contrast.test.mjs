/* Contrast guard — pins the measured WCAG pairs from audit 001 (fix 10).
   Run: node tests/contrast.test.mjs   (exit 1 on any regression) */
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
const shade = (hex, amt) => {
  const n = parseInt(hex.replace("#", ""), 16);
  const f = (v) => Math.max(0, Math.min(255, Math.round(v + amt)));
  return "#" + ((1 << 24) + (f((n >> 16) & 255) << 16) + (f((n >> 8) & 255) << 8) + f(n & 255)).toString(16).slice(1);
};

let fails = 0;
const assertCR = (name, a, b, min) => {
  const r = cr(a, b);
  const ok = r >= min;
  if (!ok) fails++;
  console.log(`${ok ? "PASS" : "FAIL"}  ${name}: ${r.toFixed(2)} (need ${min})`);
};

const cats = { urgent: "#E5484D", work: "#2E86E0", money: "#2FA36B", school: "#0EA5B7", personal: "#E8963C", news: "#8A93A6" };
for (const [k, h] of Object.entries(cats)) {
  assertCR(`${k} tag on light wash`, shade(h, -65), mix(h, "#FFFFFF", 0.13), 4.5);
  assertCR(`${k} tag on dark wash`, shade(h, 70), mix(h, "#242B36", 0.20), 4.5);
  assertCR(`${k} white icon on tile`, "#FFFFFF", shade(h, -30), 3);
}
assertCR("btn ink on accent", "#14243A", "#4FA3F7", 4.5);
assertCR("btn ink on accent hover", "#14243A", "#69B4FA", 4.5);
assertCR("btn ink on dark accent", "#14243A", "#6FB6FF", 4.5);
assertCR("accent ink on light soft", "#1D5FAF", "#E7F1FE", 4.5);
assertCR("accent ink on dark soft", "#8FB6EC", "#2B3342", 4.5);
assertCR("light secondary on white", "#667185", "#FFFFFF", 4.5);
assertCR("dark secondary on canvas", "#A7B1C1", "#242B36", 4.5);
assertCR("compose pill light", "#2A3242", "#FBFCFE", 4.5);

if (fails) {
  console.log(`\n${fails} contrast pair(s) regressed.`);
  process.exit(1);
}
console.log("\nAll measured contrast pairs pass.");
