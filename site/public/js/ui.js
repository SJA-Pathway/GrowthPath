// Page chrome: theme toggle, scroll reveals, nav state, challenge counter, copy buttons and the growth-curve hero.
(() => {
  const root = document.documentElement;
  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  root.classList.add("js");

  // Theme: system by default, toggle saves a choice.
  const isDark = () => root.dataset.theme ? root.dataset.theme === "dark" : matchMedia("(prefers-color-scheme: dark)").matches;
  const themeBtn = document.getElementById("theme");
  const label = () => themeBtn.setAttribute("aria-label", isDark() ? "Switch to light mode" : "Switch to dark mode");
  label();
  themeBtn.addEventListener("click", () => {
    root.dataset.theme = isDark() ? "light" : "dark";
    try { localStorage.setItem("sja-theme", root.dataset.theme); } catch (e) { /* storage blocked: still works this visit */ }
    label();
  });

  // Nav gets a surface once you scroll.
  const nav = document.getElementById("nav");
  const onScroll = () => nav.classList.toggle("scrolled", scrollY > 12);
  onScroll(); addEventListener("scroll", onScroll, { passive: true });

  // Reveal on scroll, with a small stagger for siblings.
  const io = new IntersectionObserver((entries) => {
    entries.forEach((e) => {
      if (!e.isIntersecting) return;
      const sibs = [...e.target.parentElement.children].filter((c) => c.classList.contains("reveal"));
      e.target.style.transitionDelay = `${Math.min(sibs.indexOf(e.target), 6) * 70}ms`;
      e.target.classList.add("in"); io.unobserve(e.target);
    });
  }, { rootMargin: "0px 0px -8% 0px" });
  document.querySelectorAll(".reveal").forEach((el) => io.observe(el));

  // Challenge counter counts up to 50 when it comes into view.
  const count = document.getElementById("count");
  if (count) new IntersectionObserver(([e], o) => {
    if (!e.isIntersecting) return; o.disconnect();
    if (reduce) { count.textContent = "50"; return; }
    const t0 = performance.now();
    const step = (t) => { const p = Math.min(1, (t - t0) / 1600); count.textContent = Math.round(50 * (1 - Math.pow(1 - p, 3))); if (p < 1) requestAnimationFrame(step); };
    requestAnimationFrame(step);
  }, { threshold: .5 }).observe(count);

  // Copy buttons.
  document.querySelectorAll(".copy").forEach((b) => b.addEventListener("click", async () => {
    try { await navigator.clipboard.writeText(document.querySelector(b.dataset.copy).innerText); b.textContent = "Copied"; setTimeout(() => (b.textContent = "Copy"), 1600); } catch (e) { /* clipboard blocked: text stays selectable */ }
  }));

  // Hero: weekly bars rise, then a compounding growth curve climbs over them like a vine,
  // sprouting leaves as it passes each week while seeds drift up from the soil.
  const cv = document.getElementById("hero-canvas");
  if (!cv) return;
  const ctx = cv.getContext("2d");
  let W = 0, H = 0;
  const resize = () => { const dpr = Math.min(2, devicePixelRatio || 1); W = cv.clientWidth; H = cv.clientHeight; cv.width = W * dpr; cv.height = H * dpr; ctx.setTransform(dpr, 0, 0, dpr, 0, 0); if (reduce) draw(0); };
  let seed = 7; const rnd = () => (seed = (seed * 9301 + 49297) % 233280) / 233280;
  const N = 12;
  const val = (i) => 0.16 + 0.68 * Math.pow(i / (N - 1), 1.7) + (i % 3 === 1 ? 0.035 : 0);
  const bars = Array.from({ length: N }, (_, i) => ({ v: val(i), wob: rnd() * 0.05 }));
  const seeds = Array.from({ length: 26 }, () => ({ x: rnd(), y: rnd(), s: 1 + rnd() * 2.2, sp: 0.02 + rnd() * 0.05, p: rnd() * 6.28 }));
  const css = (v) => getComputedStyle(root).getPropertyValue(v).trim();
  let mx = 0, my = 0;
  cv.parentElement.addEventListener("pointermove", (e) => { const r = cv.getBoundingClientRect(); mx = (e.clientX - r.left) / r.width - .5; my = (e.clientY - r.top) / r.height - .5; });
  const ease = (p) => 1 - Math.pow(1 - Math.max(0, Math.min(1, p)), 3);
  const t0 = performance.now();

  function leaf(x, y, size, ang, color, alpha) {
    ctx.save(); ctx.translate(x, y); ctx.rotate(ang); ctx.globalAlpha = alpha; ctx.fillStyle = color;
    ctx.beginPath(); ctx.moveTo(0, 0);
    ctx.bezierCurveTo(size * .35, -size * .42, size * .85, -size * .3, size, 0);
    ctx.bezierCurveTo(size * .85, size * .3, size * .35, size * .42, 0, 0);
    ctx.fill();
    ctx.globalAlpha = alpha * .5; ctx.strokeStyle = css("--paper"); ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(size * .1, 0); ctx.lineTo(size * .85, 0); ctx.stroke();
    ctx.restore();
  }

  function draw(now) {
    const t = reduce ? 20 : (now - t0) / 1000;
    const acc = css("--node"), line = css("--line"), soft = css("--accent-soft"), ink3 = css("--ink-3");
    ctx.clearRect(0, 0, W, H);
    const L = W * 0.1, R = W * 0.92, B = H * 0.84, T = H * 0.12;
    const px = (i) => L + (R - L) * (i / (N - 1));
    const py = (v) => B - (B - T) * v;
    // soil line and faint gridlines
    ctx.strokeStyle = line; ctx.lineWidth = 1;
    for (let g = 1; g <= 3; g++) { ctx.globalAlpha = .5; ctx.beginPath(); ctx.moveTo(L - 10, py(g / 4)); ctx.lineTo(R + 10, py(g / 4)); ctx.stroke(); }
    ctx.globalAlpha = 1; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(L - 16, B); ctx.lineTo(R + 16, B); ctx.stroke();
    // bars
    const bw = Math.max(6, (R - L) / N * 0.46);
    bars.forEach((b, i) => {
      const p = ease((t - 0.1 - i * 0.07) / 0.8); if (!p) return;
      const h = (B - py(b.v * 0.86)) * p, x = px(i) - bw / 2, r = Math.min(4, bw / 2);
      ctx.fillStyle = soft; ctx.globalAlpha = .95;
      ctx.beginPath(); ctx.moveTo(x, B); ctx.lineTo(x, B - h + r); ctx.quadraticCurveTo(x, B - h, x + r, B - h); ctx.lineTo(x + bw - r, B - h); ctx.quadraticCurveTo(x + bw, B - h, x + bw, B - h + r); ctx.lineTo(x + bw, B); ctx.fill();
      ctx.globalAlpha = 1;
    });
    // curve points with a gentle sway once grown
    const pts = bars.map((b, i) => ({ x: px(i) + mx * 6 * (i / N), y: py(b.v) + Math.sin(t * 0.9 + i * 0.7) * 2.2 * Math.min(1, Math.max(0, t - 2.4)) + my * 6 * (i / N) }));
    const grow = ease((t - 0.9) / 1.8) * (N - 1);
    const head = Math.floor(grow), frac = grow - head;
    ctx.strokeStyle = acc; ctx.lineWidth = 3; ctx.lineCap = "round"; ctx.lineJoin = "round";
    ctx.beginPath(); ctx.moveTo(pts[0].x, pts[0].y);
    for (let i = 1; i <= Math.min(head + 1, N - 1); i++) {
      const a = pts[i - 1], b = pts[i];
      const f = i === head + 1 ? frac : 1;
      const cx = (a.x + b.x) / 2;
      if (f >= 1) ctx.bezierCurveTo(cx, a.y, cx, b.y, b.x, b.y);
      else { ctx.lineTo(a.x + (b.x - a.x) * f, a.y + (b.y - a.y) * f); }
    }
    ctx.stroke();
    // leaves at each reached node, alternating sides, unfurling then swaying
    for (let i = 1; i <= Math.min(head, N - 1); i++) {
      const p = ease((grow - i) / 1.2 + 0.25);
      const side = i % 2 ? -1 : 1;
      const sway = Math.sin(t * 1.4 + i) * 0.12;
      const size = (10 + i * 1.4) * p * Math.min(1, W / 420);
      leaf(pts[i].x, pts[i].y, size, side * (0.9 + sway) - 1.2 * (side < 0 ? 1 : 0) - 0.6, acc, .85 * p);
      ctx.fillStyle = acc; ctx.globalAlpha = p; ctx.beginPath(); ctx.arc(pts[i].x, pts[i].y, 3.2, 0, 7); ctx.fill(); ctx.globalAlpha = 1;
    }
    // the growing tip pulses
    const tipI = Math.min(head + (frac > 0 ? 1 : 0), N - 1);
    const a = pts[Math.max(0, tipI - 1)], b = pts[tipI];
    const tx = head >= N - 1 ? pts[N - 1].x : a.x + (b.x - a.x) * frac, ty = head >= N - 1 ? pts[N - 1].y : a.y + (b.y - a.y) * frac;
    if (t > 0.9) {
      ctx.fillStyle = acc; ctx.globalAlpha = .18 + .1 * Math.sin(t * 3); ctx.beginPath(); ctx.arc(tx, ty, 16, 0, 7); ctx.fill();
      ctx.globalAlpha = 1; ctx.beginPath(); ctx.arc(tx, ty, 6, 0, 7); ctx.fill();
    }
    // seeds drifting up
    seeds.forEach((s) => {
      const y = 1 - ((s.y + t * s.sp) % 1);
      const x = s.x + Math.sin(t * .8 + s.p) * .015;
      ctx.fillStyle = ink3; ctx.globalAlpha = Math.sin(y * Math.PI) * .45 * Math.min(1, t / 2);
      ctx.beginPath(); ctx.arc(x * W, T * .4 + y * (B - T * .4), s.s, 0, 7); ctx.fill();
    });
    ctx.globalAlpha = 1;
    if (!reduce) requestAnimationFrame(draw);
  }
  new ResizeObserver(resize).observe(cv);
  if (reduce) { new MutationObserver(() => draw(0)).observe(root, { attributes: true, attributeFilter: ["data-theme"] }); matchMedia("(prefers-color-scheme: dark)").addEventListener("change", () => draw(0)); }
  else requestAnimationFrame(draw);
})();
