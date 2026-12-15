import { FRISCH_SMITH, MUON_LIFETIME, fmt, fmtDuration, fmtSig, muonSurvival } from "../physics.js";
import { COLORS, FONT, bindChoice, bindRange, hexA, html, rangeControl, rng, stage, text } from "../ui.js";

const sliderToBeta = (s) => 1 - 10 ** -(1 + 3 * s); // 0,9 … 0,9999
const HEIGHTS = { washington: 1907, atmosfera: 15000 };

export function mount(root) {
  const page = html(`<div>
    <header class="exp-head">
      <div class="kicker">Experimento 02 · Frisch e Smith, 1963</div>
      <h1>Múons que não deveriam chegar</h1>
      <p>Raios cósmicos criam múons no alto da atmosfera. Um múon vive em média <b>2,2 milionésimos de segundo</b>. Mesmo quase à velocidade da luz, nesse tempo ele percorre só uns 660 metros. Então por que tantos chegam ao chão? Em 1963, dois físicos do MIT contaram múons no alto de uma montanha e ao nível do mar para descobrir.</p>
    </header>

    <section class="lab">
      <div class="stage"><canvas id="cv" aria-label="Simulação de múons descendo pela atmosfera com e sem relatividade"></canvas></div>
      <aside class="panel">
        <div>
          <h4>Altura da descida</h4>
          <div class="seg" id="height" style="margin-top:10px">
            <button class="on" data-value="washington">Monte Washington (1.907 m)</button>
            <button data-value="atmosfera">Alta atmosfera (15 km)</button>
          </div>
        </div>
        ${rangeControl({ name: "speed", label: "Velocidade dos múons", min: 0, max: 1, step: 0.001, value: 0.434 })}
        <div class="readouts">
          <div class="readout"><div class="k">Descida medida da Terra</div><div class="v cyan" id="rLab"></div></div>
          <div class="readout"><div class="k">Descida no relógio do múon</div><div class="v gold" id="rProper"></div></div>
          <div class="readout"><div class="k">Chegam sem relatividade</div><div class="v rose" id="rClassic"></div></div>
          <div class="readout"><div class="k">Chegam com relatividade</div><div class="v gold" id="rRel"></div></div>
          <div class="readout wide"><div class="k">O relógio interno do múon anda mais devagar</div><div class="v big" id="rGamma"></div></div>
        </div>
        <button class="btn" id="reset">↺ Recomeçar contagem</button>
        <p class="note">Cada múon da esquerda e da direita tem <b>o mesmo tempo de vida sorteado</b>. A única diferença é se o relógio dele desacelera ou não.</p>
      </aside>
    </section>

    <section class="explain">
      <div class="box">
        <h3>O experimento de verdade</h3>
        <p>David Frisch e James Smith escolheram múons com velocidade entre 0,9950c e 0,9954c no topo do Monte Washington (New Hampshire) e mediram quantos sobreviviam até Cambridge, quase ao nível do mar, 1.907 m abaixo. A descida leva cerca de 6,4 μs, quase três vezes a vida média do múon.</p>
        <table class="data">
          <thead><tr><th></th><th>múons por hora</th></tr></thead>
          <tbody>
            <tr><td>Selecionados no topo</td><td>563</td></tr>
            <tr><td>Previstos no mar, sem dilatação do tempo</td><td>27</td></tr>
            <tr><td>Medidos no mar</td><td class="ok">≈ 412</td></tr>
          </tbody>
        </table>
        <p>O relógio dos múons andava <b>8,8 ± 0,8 vezes</b> mais devagar, de acordo com a previsão da relatividade para essas velocidades.</p>
        <div class="source">D. H. Frisch e J. H. Smith, “Measurement of the Relativistic Time Dilation Using μ-Mesons”, <i>American Journal of Physics</i> 31, 342 (1963). Os dois também gravaram o filme educativo <i>Time Dilation: An Experiment with Mu-Mesons</i>.</div>
      </div>
      <div class="box">
        <h3>A conta</h3>
        <p>O número de múons que sobrevive cai exponencialmente com o tempo que passa <b>para o múon</b>:</p>
        <div class="formula">N = N₀ · e<sup>−τ/τ₀</sup>, &nbsp; τ = t / γ<small>τ₀ = 2,197 μs (vida média) · t: tempo de descida medido na Terra</small></div>
        <p>Sem relatividade, τ = t ≈ 6,4 μs e quase todos decaem no caminho. Com γ ≈ 10, o múon sente só ~0,64 μs de viagem e a maioria chega.</p>
        <p>Do ponto de vista do múon, a explicação é outra e dá o mesmo resultado: para ele, a montanha é que vem correndo, e a <b>distância encolhe</b> γ vezes (contração do espaço).</p>
      </div>
    </section>
  </div>`);
  root.appendChild(page);
  const $ = (s) => page.querySelector(s);

  const state = { height: HEIGHTS.washington, beta: 0.995, model: null };
  const sim = { muons: [], spawned: 0, arrivedC: 0, arrivedR: 0, acc: 0, rand: rng(42) };

  const recompute = () => {
    state.model = muonSurvival(state.height, state.beta);
    const m = state.model;
    $("#rLab").textContent = fmtDuration(m.tLab);
    $("#rProper").textContent = fmtDuration(m.tProper);
    $("#rClassic").textContent = pct(m.classical);
    $("#rRel").textContent = pct(m.relativistic);
    $("#rGamma").textContent = `${fmtSig(m.gamma, 3)} × (γ)`;
  };
  const reset = () => { sim.muons = []; sim.spawned = 0; sim.arrivedC = 0; sim.arrivedR = 0; };

  bindChoice($("#height"), (v) => { state.height = HEIGHTS[v]; recompute(); reset(); });
  bindRange(page, "speed", (s) => { state.beta = sliderToBeta(s); recompute(); reset(); }, (s) => `${fmt(sliderToBeta(s), 4)} c`);
  $("#reset").addEventListener("click", reset);

  const FALL = 2.8; // segundos de animação para a descida
  const s = stage($("#cv"), (ctx, w, h, _t, dt) => {
    const m = state.model;
    sim.acc += dt * 14;
    while (sim.acc >= 1) {
      sim.acc -= 1;
      const life = -Math.log(1 - sim.rand()) * MUON_LIFETIME; // tempo de vida próprio sorteado
      sim.muons.push({
        p: 0, x: sim.rand(),
        decC: life / m.tLab,      // fração do caminho em que decai sem relatividade
        decR: life / m.tProper,   // … e com relatividade
        doneC: false, doneR: false, fadeC: 0, fadeR: 0,
      });
      sim.spawned++;
    }
    for (const mu of sim.muons) {
      mu.p += dt / FALL;
      if (!mu.doneC && mu.p >= Math.min(1, mu.decC)) { mu.doneC = true; if (mu.decC >= 1) sim.arrivedC++; }
      if (!mu.doneR && mu.p >= Math.min(1, mu.decR)) { mu.doneR = true; if (mu.decR >= 1) sim.arrivedR++; }
      if (mu.doneC) mu.fadeC += dt;
      if (mu.doneR) mu.fadeR += dt;
    }
    sim.muons = sim.muons.filter((mu) => mu.p < 1.25);
    draw(ctx, w, h, state, sim);
  });
  return () => s.stop();
}

const pct = (f) => (f < 1e-4 ? `${fmtSig(f * 100, 2)}%` : `${fmt(f * 100, f < 0.1 ? 2 : 1)}%`);

function draw(ctx, w, h, state, sim) {
  const narrow = w < 640;
  const sceneW = narrow ? w : w * 0.64;
  const sceneH = narrow ? h * 0.66 : h;
  const top = 92, bottom = sceneH - 54;
  const cols = [
    { x0: 0, label: "Sem relatividade", sub: "o relógio do múon anda normal", color: COLORS.rose, key: "C" },
    { x0: sceneW / 2, label: "Com relatividade", sub: "o relógio do múon desacelera", color: COLORS.gold, key: "R" },
  ];

  // céu → chão
  const sky = ctx.createLinearGradient(0, top, 0, bottom);
  sky.addColorStop(0, "rgba(160,148,255,0.10)");
  sky.addColorStop(1, "rgba(125,211,252,0.03)");
  ctx.fillStyle = sky;
  ctx.fillRect(0, top, sceneW, bottom - top);
  // montanha estilizada no topo e mar embaixo
  ctx.fillStyle = "rgba(236,234,255,0.06)";
  ctx.beginPath(); ctx.moveTo(0, top); ctx.lineTo(sceneW * 0.08, top - 10); ctx.lineTo(sceneW * 0.92, top - 10); ctx.lineTo(sceneW, top); ctx.fill();
  ctx.fillStyle = "rgba(125,211,252,0.12)";
  ctx.fillRect(0, bottom, sceneW, 6);

  ctx.strokeStyle = hexA(COLORS.text, 0.35);
  ctx.setLineDash([4, 6]);
  ctx.beginPath(); ctx.moveTo(0, top); ctx.lineTo(sceneW, top); ctx.moveTo(0, bottom); ctx.lineTo(sceneW, bottom); ctx.stroke();
  ctx.setLineDash([]);
  const hLabel = state.height < 5000 ? "Topo do Monte Washington" : "Alta atmosfera";
  text(ctx, `${hLabel} · ${fmt(state.height, 0)} m`, 12, top - 16, { size: 11, color: COLORS.dim });
  text(ctx, "Nível do mar", 12, bottom + 22, { size: 11, color: COLORS.dim });
  ctx.strokeStyle = COLORS.line;
  ctx.beginPath(); ctx.moveTo(sceneW / 2, top - 30); ctx.lineTo(sceneW / 2, bottom + 30); ctx.stroke();

  for (const col of cols) {
    const cw = sceneW / 2;
    text(ctx, col.label, col.x0 + cw / 2, 24, { align: "center", size: 13, color: col.color, font: FONT.sans, weight: 600 });
    text(ctx, col.sub, col.x0 + cw / 2, 41, { align: "center", size: 10.5, color: COLORS.faint, font: FONT.sans });
    for (const mu of sim.muons) {
      const dec = col.key === "C" ? mu.decC : mu.decR;
      const fade = col.key === "C" ? mu.fadeC : mu.fadeR;
      const x = col.x0 + 22 + mu.x * (cw - 44);
      if (dec < 1 && mu.p >= dec) {
        // decaiu: pequeno clarão e um elétron que se afasta
        if (fade < 0.5) {
          const y = top + dec * (bottom - top);
          const a = 1 - fade / 0.5;
          ctx.strokeStyle = hexA(COLORS.cyan, 0.6 * a);
          ctx.beginPath(); ctx.arc(x, y, 3 + fade * 22, 0, Math.PI * 2); ctx.stroke();
          ctx.fillStyle = hexA(COLORS.cyan, a);
          ctx.beginPath(); ctx.arc(x + fade * 40, y + fade * 18, 1.4, 0, Math.PI * 2); ctx.fill();
        }
        continue;
      }
      const p = Math.min(mu.p, 1);
      const y = top + p * (bottom - top);
      if (mu.p >= 1) {
        ctx.fillStyle = hexA(col.color, Math.max(0, 1 - (mu.p - 1) * 4));
        ctx.beginPath(); ctx.arc(x, bottom - 2, 3.5, 0, Math.PI * 2); ctx.fill();
        continue;
      }
      const g = ctx.createLinearGradient(x, y - 18, x, y);
      g.addColorStop(0, hexA(col.color, 0));
      g.addColorStop(1, hexA(col.color, 0.7));
      ctx.strokeStyle = g;
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(x, y - 18); ctx.lineTo(x, y); ctx.stroke();
      ctx.fillStyle = col.color;
      ctx.beginPath(); ctx.arc(x, y, 2.6, 0, Math.PI * 2); ctx.fill();
    }
    const arrived = col.key === "C" ? sim.arrivedC : sim.arrivedR;
    const done = sim.muons.length ? sim.spawned - sim.muons.filter((m) => m.p < 1).length : sim.spawned;
    const frac = done > 0 ? arrived / done : 0;
    text(ctx, `${arrived} de ${Math.max(0, done)} chegaram`, col.x0 + cw / 2, bottom + 40, { align: "center", size: 12, color: col.color });
    col.frac = frac;
  }

  // gráfico de barras: escala de 563 por hora
  const bx = narrow ? 16 : sceneW + 22;
  const by = narrow ? sceneH + 20 : 40;
  const bw = narrow ? w - 32 : w - sceneW - 44;
  const bh = narrow ? h - sceneH - 36 : h - 90;
  const m = state.model;
  const top563 = FRISCH_SMITH.topPerHour;
  const isWash = state.height < 5000;
  const bars = [
    { label: "No topo", v: top563, c: COLORS.text },
    { label: "Previsão sem relatividade", v: top563 * m.classical, c: COLORS.rose },
    { label: "Previsão com relatividade", v: top563 * m.relativistic, c: COLORS.gold },
  ];
  if (isWash) bars.push({ label: "Medido em 1963", v: FRISCH_SMITH.measuredSeaLevel, c: COLORS.green });
  text(ctx, "MÚONS POR HORA", bx, by - 12, { size: 10.5, color: COLORS.faint });
  const rowH = Math.min(52, bh / bars.length);
  bars.forEach((b, i) => {
    const y = by + i * rowH + 8;
    text(ctx, b.label, bx, y + 2, { size: 11.5, color: COLORS.dim, font: FONT.sans });
    const len = (b.v / top563) * (bw - 60);
    ctx.fillStyle = hexA(b.c, 0.18);
    ctx.fillRect(bx, y + 10, bw - 60, 12);
    ctx.fillStyle = b.c;
    ctx.fillRect(bx, y + 10, Math.max(1.5, len), 12);
    text(ctx, b.v < 1 && b.v > 0 ? "< 1" : fmt(b.v, 0), bx + bw - 54, y + 21, { size: 13, color: b.c, weight: 500 });
  });
}
