// Utilitários de interface: canvas com alta densidade, laço de animação, controles e relógios.

export const COLORS = {
  ink: "#05060f",
  text: "#eceaff",
  dim: "#9a9cc4",
  faint: "#6b6d94",
  line: "rgba(160,170,255,0.14)",
  gold: "#f5c66b",
  violet: "#a094ff",
  cyan: "#7dd3fc",
  rose: "#ff8fa3",
  green: "#86efac",
};

export const FONT = {
  mono: '"IBM Plex Mono", ui-monospace, monospace',
  sans: '"Inter", system-ui, sans-serif',
  serif: '"Fraunces", Georgia, serif',
};

export const reducedMotion = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/** Cria elementos a partir de HTML. */
export function html(markup) {
  const t = document.createElement("template");
  t.innerHTML = markup.trim();
  return t.content.childElementCount === 1 ? t.content.firstElementChild : t.content;
}

/**
 * Canvas que acompanha o tamanho do elemento e a densidade da tela.
 * draw(ctx, w, h, t, dt) é chamado a cada quadro enquanto a página está visível.
 */
export function stage(canvas, draw, { animate = true } = {}) {
  const ctx = canvas.getContext("2d");
  let w = 0, h = 0, raf = 0, last = performance.now(), running = true, t = 0;

  const resize = () => {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const rect = canvas.getBoundingClientRect();
    w = Math.max(1, rect.width);
    h = Math.max(1, rect.height);
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    if (!animate) frame(performance.now());
  };
  const frame = (now) => {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    t += dt;
    ctx.clearRect(0, 0, w, h);
    draw(ctx, w, h, t, dt);
    if (animate && running) raf = requestAnimationFrame(frame);
  };
  const ro = new ResizeObserver(resize);
  ro.observe(canvas);
  resize();
  const onVis = () => {
    if (document.hidden) cancelAnimationFrame(raf);
    else if (animate && running) { last = performance.now(); raf = requestAnimationFrame(frame); }
  };
  document.addEventListener("visibilitychange", onVis);
  if (animate) raf = requestAnimationFrame(frame);
  return {
    redraw: () => frame(performance.now()),
    stop() {
      running = false;
      cancelAnimationFrame(raf);
      ro.disconnect();
      document.removeEventListener("visibilitychange", onVis);
    },
    size: () => ({ w, h }),
  };
}

/** Liga um <input type=range> a uma função, atualiza o <output> e a cor da trilha. */
export function bindRange(root, name, onChange, format = (v) => v) {
  const input = root.querySelector(`input[name="${name}"]`);
  const out = root.querySelector(`output[for="${name}"]`);
  const update = () => {
    const v = Number(input.value);
    const p = ((v - Number(input.min)) / (Number(input.max) - Number(input.min))) * 100;
    input.style.setProperty("--p", `${p}%`);
    if (out) out.textContent = format(v);
    onChange(v);
  };
  input.addEventListener("input", update);
  update();
  return {
    input,
    set(v) { input.value = v; update(); },
    get value() { return Number(input.value); },
  };
}

/** Grupo de botões com um selecionado (classe .on). */
export function bindChoice(container, onChange) {
  const buttons = [...container.querySelectorAll("button")];
  const select = (btn) => {
    buttons.forEach((b) => b.classList.toggle("on", b === btn));
    onChange(btn.dataset.value, btn);
  };
  buttons.forEach((b) => b.addEventListener("click", () => select(b)));
  const initial = buttons.find((b) => b.classList.contains("on")) || buttons[0];
  if (initial) select(initial);
  return {
    select(value) { const b = buttons.find((x) => x.dataset.value === value); if (b) select(b); },
    clear() { buttons.forEach((b) => b.classList.remove("on")); },
  };
}

export function rangeControl({ name, label, min, max, step = "any", value }) {
  return `<div class="control">
    <label for="${name}">${label}<output for="${name}"></output></label>
    <input type="range" id="${name}" name="${name}" min="${min}" max="${max}" step="${step}" value="${value}">
  </div>`;
}

/** Relógio analógico. `seconds` é o tempo mostrado; o ponteiro de segundos gira suavemente. */
export function drawClock(ctx, x, y, r, seconds, { color = COLORS.gold, label = "", sub = "", glow = true } = {}) {
  ctx.save();
  ctx.translate(x, y);
  if (glow) {
    const g = ctx.createRadialGradient(0, 0, r * 0.2, 0, 0, r * 1.6);
    g.addColorStop(0, hexA(color, 0.18));
    g.addColorStop(1, hexA(color, 0));
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(0, 0, r * 1.6, 0, Math.PI * 2); ctx.fill();
  }
  ctx.fillStyle = "rgba(10,12,29,0.9)";
  ctx.strokeStyle = hexA(color, 0.9);
  ctx.lineWidth = Math.max(1.5, r * 0.05);
  ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  for (let i = 0; i < 60; i++) {
    const a = (i / 60) * Math.PI * 2;
    const long = i % 5 === 0;
    ctx.strokeStyle = long ? hexA(COLORS.text, 0.8) : hexA(COLORS.text, 0.25);
    ctx.lineWidth = long ? Math.max(1.2, r * 0.03) : 1;
    const r1 = r * (long ? 0.8 : 0.87);
    ctx.beginPath();
    ctx.moveTo(Math.sin(a) * r1, -Math.cos(a) * r1);
    ctx.lineTo(Math.sin(a) * r * 0.93, -Math.cos(a) * r * 0.93);
    ctx.stroke();
  }
  const s = ((seconds % 60) + 60) % 60;
  const m = (((seconds / 60) % 60) + 60) % 60;
  const hh = (((seconds / 3600) % 12) + 12) % 12;
  hand(ctx, (hh / 12) * Math.PI * 2, r * 0.5, Math.max(2.5, r * 0.07), COLORS.text);
  hand(ctx, (m / 60) * Math.PI * 2, r * 0.72, Math.max(2, r * 0.05), COLORS.text);
  hand(ctx, (s / 60) * Math.PI * 2, r * 0.82, Math.max(1, r * 0.025), color);
  ctx.fillStyle = color;
  ctx.beginPath(); ctx.arc(0, 0, Math.max(2.5, r * 0.06), 0, Math.PI * 2); ctx.fill();
  if (label) {
    ctx.fillStyle = COLORS.text;
    ctx.font = `600 ${Math.max(11, r * 0.2)}px ${FONT.sans}`;
    ctx.textAlign = "center";
    ctx.fillText(label, 0, r + Math.max(18, r * 0.32));
  }
  if (sub) {
    ctx.fillStyle = color;
    ctx.font = `500 ${Math.max(11, r * 0.18)}px ${FONT.mono}`;
    ctx.textAlign = "center";
    ctx.fillText(sub, 0, r + Math.max(36, r * 0.6));
  }
  ctx.restore();
}

function hand(ctx, angle, len, width, color) {
  ctx.save();
  ctx.rotate(angle);
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.lineCap = "round";
  ctx.beginPath(); ctx.moveTo(0, len * 0.12); ctx.lineTo(0, -len); ctx.stroke();
  ctx.restore();
}

/** Cor hex (#rrggbb) com transparência. */
export function hexA(hex, a) {
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`;
}

export function text(ctx, str, x, y, { color = COLORS.dim, size = 12, font = FONT.mono, align = "left", weight = 400, base = "alphabetic" } = {}) {
  ctx.fillStyle = color;
  ctx.font = `${weight} ${size}px ${font}`;
  ctx.textAlign = align;
  ctx.textBaseline = base;
  ctx.fillText(str, x, y);
}

/** Gerador pseudoaleatório com semente (para estrelas e partículas reproduzíveis). */
export function rng(seed = 1) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
export const lerp = (a, b, t) => a + (b - a) * t;
