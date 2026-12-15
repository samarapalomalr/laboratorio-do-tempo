// Roteador, página inicial e fundo de estrelas.
import { fmt, staticClockRate } from "./physics.js";
import { COLORS, html, rng, stage, hexA, reducedMotion } from "./ui.js";

export const EXPERIMENTS = [
  {
    id: "gemeos", nav: "Gêmeos", n: "01", year: "1911", tag: "Relatividade especial", glow: "rgba(245,198,107,0.22)",
    title: "O paradoxo dos gêmeos",
    short: "Uma gêmea viaja até outra estrela quase na velocidade da luz. Quando volta, quem está mais velha?",
    load: () => import("./exp/gemeos.js"),
  },
  {
    id: "muons", nav: "Múons", n: "02", year: "1963", tag: "Experimento real", glow: "rgba(125,211,252,0.22)",
    title: "Múons que não deveriam chegar",
    short: "Partículas que vivem 2 milionésimos de segundo atravessam quase 2 km de atmosfera. Como?",
    load: () => import("./exp/muons.js"),
  },
  {
    id: "avioes", nav: "Aviões", n: "03", year: "1971", tag: "Experimento real", glow: "rgba(160,148,255,0.25)",
    title: "Relógios atômicos ao redor do mundo",
    short: "Hafele e Keating compraram passagens para quatro relógios atômicos e deram a volta na Terra duas vezes.",
    load: () => import("./exp/avioes.js"),
  },
  {
    id: "gps", nav: "GPS", n: "04", year: "1978", tag: "Tecnologia", glow: "rgba(134,239,172,0.18)",
    title: "O GPS precisa de Einstein",
    short: "Sem corrigir a relatividade, o GPS do seu celular erraria 11 km por dia.",
    load: () => import("./exp/gps.js"),
  },
  {
    id: "relogios", nav: "33 cm", n: "05", year: "2010", tag: "Experimento real", glow: "rgba(255,143,163,0.2)",
    title: "Sua cabeça é mais velha que seus pés",
    short: "Relógios atômicos do NIST mediram o tempo passando diferente a apenas 33 cm de altura.",
    load: () => import("./exp/relogios.js"),
  },
  {
    id: "buraco-negro", nav: "Buraco negro", n: "06", year: "2019", tag: "Relatividade geral", glow: "rgba(245,198,107,0.2)",
    title: "Um relógio à beira de um buraco negro",
    short: "Leve um relógio até perto do horizonte de eventos e descubra o planeta de Miller, de Interestelar.",
    load: () => import("./exp/buraco-negro.js"),
  },
];

const app = document.getElementById("app");
const nav = document.getElementById("nav");
let cleanup = null;

nav.innerHTML = EXPERIMENTS.map((e) => `<a href="#/${e.id}" data-id="${e.id}"><b style="font-family:var(--mono);font-weight:500;opacity:.55;margin-right:6px">${e.n}</b>${e.nav}</a>`).join("");

async function route() {
  const id = (location.hash.replace(/^#\/?/, "") || "").split("?")[0];
  if (cleanup) { try { cleanup(); } catch { /* página anterior já saiu */ } cleanup = null; }
  nav.querySelectorAll("a").forEach((a) => a.classList.toggle("active", a.dataset.id === id));
  const exp = EXPERIMENTS.find((e) => e.id === id);
  app.innerHTML = "";
  window.scrollTo({ top: 0 });
  if (!exp) {
    document.title = "Laboratório do Tempo · Relatividade em experimentos interativos";
    cleanup = home(app);
    return;
  }
  document.title = `${exp.title} · Laboratório do Tempo`;
  const mod = await exp.load();
  const page = html(`<div class="wrap fade-in"></div>`);
  app.appendChild(page);
  cleanup = mod.mount(page, exp);
  page.appendChild(pager(exp));
  nav.querySelector(`a[data-id="${exp.id}"]`)?.scrollIntoView({ block: "nearest", inline: "center" });
}

function pager(exp) {
  const i = EXPERIMENTS.indexOf(exp);
  const prev = EXPERIMENTS[i - 1];
  const next = EXPERIMENTS[i + 1];
  return html(`<nav class="pager">
    ${prev ? `<a href="#/${prev.id}"><span>← Anterior</span>${prev.title}</a>` : `<a href="#/"><span>← Início</span>Todos os experimentos</a>`}
    ${next ? `<a class="next" href="#/${next.id}"><span>Próximo →</span>${next.title}</a>` : `<a class="next" href="#/"><span>Fim da visita →</span>Voltar ao início</a>`}
  </nav>`);
}

// ------------------------------------------------------------------ página inicial
function home(root) {
  const page = html(`<div class="wrap fade-in">
    <section class="hero">
      <div>
        <div class="kicker">Einstein · 1905 e 1915</div>
        <h1>O tempo não passa <em>igual</em> para todo mundo.</h1>
        <p class="lede">A relatividade diz que velocidade e gravidade mudam o ritmo dos relógios. Parece ficção científica, mas foi medido em montanhas, em aviões, em satélites e num laboratório a 33 cm de altura. Aqui você refaz esses experimentos.</p>
        <a class="cta" href="#/gemeos">Começar pelo paradoxo dos gêmeos →</a>
        <a class="cta ghost" href="#experimentos">Ver os 6 experimentos</a>
        <div class="dual-clock" aria-live="off">
          <div class="tile far"><div class="lbl">Relógio longe de tudo</div><div class="val" id="t-far">0,0 s</div></div>
          <div class="tile near"><div class="lbl">Relógio a 0,01% do horizonte de um buraco negro</div><div class="val" id="t-near">0,0 s</div></div>
        </div>
      </div>
      <div class="hero-visual"><canvas id="hero" aria-label="Grade do espaço-tempo curvada por um buraco negro"></canvas></div>
    </section>

    <div class="facts">
      <div class="fact"><b>38 μs</b><span>por dia é quanto os relógios do GPS adiantariam sem correção</span></div>
      <div class="fact"><b>8,8×</b><span>mais devagar anda o “relógio” dos múons medidos em 1963</span></div>
      <div class="fact"><b>273 ns</b><span>ganhos pelo relógio que deu a volta ao mundo para o oeste</span></div>
      <div class="fact"><b>33 cm</b><span>de altura bastam para relógios atômicos perceberem a diferença</span></div>
    </div>

    <h2 class="section-title" id="experimentos">Seis experimentos</h2>
    <p class="section-sub">Cada página tem uma simulação que você controla, a física por trás em uma fórmula e, quando existe, a comparação com o experimento de verdade.</p>
    <div class="cards">
      ${EXPERIMENTS.map((e) => `<a class="card" href="#/${e.id}" style="--glow:${e.glow}">
        <span class="year">${e.year}</span>
        <span class="num">${e.n}</span>
        <span class="tag">${e.tag}</span>
        <h3>${e.title}</h3>
        <p>${e.short}</p>
        <span class="go">Abrir experimento →</span>
      </a>`).join("")}
    </div>
  </div>`);
  root.appendChild(page);

  const rate = staticClockRate(1.0001); // ≈ 0,01
  const far = page.querySelector("#t-far");
  const near = page.querySelector("#t-near");
  const start = performance.now();
  const tick = setInterval(() => {
    const s = (performance.now() - start) / 1000;
    far.textContent = clockText(s);
    near.textContent = clockText(s * rate);
  }, 100);

  const s = stage(page.querySelector("#hero"), (ctx, w, h, t) => drawWarp(ctx, w, h, t, rate), { animate: !reducedMotion() });
  return () => { clearInterval(tick); s.stop(); };
}

function clockText(s) {
  if (s < 60) return `${s.toFixed(2).replace(".", ",")} s`;
  return `${Math.floor(s / 60)} min ${fmt(s % 60, 0).padStart(2, "0")} s`;
}

/** Grade do espaço-tempo como um funil (embutimento de Flamm), girando devagar. */
function drawWarp(ctx, w, h, t, rate) {
  const cx = w / 2, cy = h * 0.42;
  const scale = Math.min(w, h) * 0.46;
  const rot = t * 0.08;
  const tilt = 1.05;
  const project = (x, z, y) => {
    const xr = x * Math.cos(rot) - z * Math.sin(rot);
    const zr = x * Math.sin(rot) + z * Math.cos(rot);
    const yy = y * Math.sin(tilt) + zr * Math.cos(tilt);
    const zz = -y * Math.cos(tilt) + zr * Math.sin(tilt);
    const p = 3.2 / (3.2 + zz);
    return [cx + xr * scale * p, cy + yy * scale * p, p, zz];
  };
  const depth = (r) => -0.62 / Math.sqrt(Math.max(r, 0.16)) + 0.62; // 0 na borda
  const N = 22, R = 1.25;

  // linhas radiais e círculos
  ctx.lineWidth = 1;
  for (let k = 1; k <= N; k++) {
    const r = 0.16 + (k / N) ** 1.6 * R;
    const y = depth(r) + 0.12;
    ctx.beginPath();
    for (let i = 0; i <= 96; i++) {
      const a = (i / 96) * Math.PI * 2;
      const [px, py] = project(Math.cos(a) * r, Math.sin(a) * r, y);
      i ? ctx.lineTo(px, py) : ctx.moveTo(px, py);
    }
    const fade = 1 - k / (N + 4);
    ctx.strokeStyle = `rgba(160,148,255,${0.08 + 0.4 * fade * fade})`;
    ctx.stroke();
  }
  for (let j = 0; j < 36; j++) {
    const a = (j / 36) * Math.PI * 2;
    ctx.beginPath();
    for (let i = 0; i <= 40; i++) {
      const r = 0.16 + (i / 40) ** 1.6 * R;
      const [px, py] = project(Math.cos(a) * r, Math.sin(a) * r, depth(r) + 0.12);
      i ? ctx.lineTo(px, py) : ctx.moveTo(px, py);
    }
    ctx.strokeStyle = "rgba(125,211,252,0.13)";
    ctx.stroke();
  }

  // buraco negro no fundo do funil
  const [bx, by] = project(0, 0, depth(0.16) + 0.22);
  const glow = ctx.createRadialGradient(bx, by, 4, bx, by, scale * 0.42);
  glow.addColorStop(0, "rgba(245,198,107,0.55)");
  glow.addColorStop(0.25, "rgba(245,198,107,0.16)");
  glow.addColorStop(1, "rgba(245,198,107,0)");
  ctx.fillStyle = glow;
  ctx.beginPath(); ctx.arc(bx, by, scale * 0.42, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = "#000";
  ctx.beginPath(); ctx.arc(bx, by, scale * 0.075, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = "rgba(255,220,150,0.9)";
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(bx, by, scale * 0.082, 0, Math.PI * 2); ctx.stroke();

  // dois relógios: um longe, outro descendo pelo funil
  const farA = rot * -1 + 0.7;
  const [fx, fy, fp] = project(Math.cos(farA) * 1.15, Math.sin(farA) * 1.15, depth(1.15) + 0.12);
  const nearA = t * 0.9;
  const nr = 0.26;
  const [nx, ny, np] = project(Math.cos(nearA) * nr, Math.sin(nearA) * nr, depth(nr) + 0.12);
  miniClock(ctx, fx, fy, 15 * fp, t, COLORS.cyan);
  miniClock(ctx, nx, ny, 13 * np, t * rate, COLORS.gold);
}

function miniClock(ctx, x, y, r, s, color) {
  ctx.save();
  ctx.translate(x, y);
  ctx.fillStyle = "rgba(5,6,15,0.85)";
  ctx.strokeStyle = color;
  ctx.lineWidth = 1.6;
  ctx.shadowColor = color;
  ctx.shadowBlur = 12;
  ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  ctx.shadowBlur = 0;
  const a = (s / 60) * Math.PI * 2 * 6; // ponteiro rápido para ver o ritmo
  ctx.strokeStyle = color;
  ctx.lineCap = "round";
  ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(Math.sin(a) * r * 0.75, -Math.cos(a) * r * 0.75); ctx.stroke();
  ctx.restore();
}

// ------------------------------------------------------------------ estrelas de fundo
function stars() {
  const canvas = document.getElementById("stars");
  const rand = rng(7);
  const list = Array.from({ length: 260 }, () => ({
    x: rand(), y: rand(), r: rand() ** 3 * 1.4 + 0.25, tw: rand() * Math.PI * 2, sp: 0.4 + rand() * 1.4,
    c: rand() < 0.12 ? COLORS.gold : rand() < 0.3 ? COLORS.cyan : COLORS.text,
  }));
  stage(canvas, (ctx, w, h, t) => {
    for (const s of list) {
      const a = 0.25 + 0.55 * (0.5 + 0.5 * Math.sin(s.tw + t * s.sp));
      ctx.fillStyle = hexA(s.c, a * (s.r > 1 ? 1 : 0.7));
      ctx.beginPath(); ctx.arc(s.x * w, s.y * h, s.r, 0, Math.PI * 2); ctx.fill();
    }
  }, { animate: !reducedMotion() });
}

stars();
window.addEventListener("hashchange", route);
route();

