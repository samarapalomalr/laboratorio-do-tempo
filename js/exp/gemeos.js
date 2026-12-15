import { YEAR, fmt, fmtDuration, fmtSig, rocketWorldline, twinsConstant, twinsRocket } from "../physics.js";
import { COLORS, FONT, bindChoice, bindRange, drawClock, hexA, html, rangeControl, stage, text } from "../ui.js";

const DESTINATIONS = [
  { id: "proxima", name: "Próxima Centauri", ly: 4.24 },
  { id: "sirius", name: "Sírius", ly: 8.6 },
  { id: "trappist", name: "TRAPPIST-1", ly: 40.7 },
  { id: "centro", name: "Centro da galáxia", ly: 26_000 },
  { id: "andromeda", name: "Andrômeda", ly: 2.5e6 },
];

// controle deslizante → β, com mais resolução perto de c
const sliderToBeta = (s) => 1 - 10 ** -(0.05 + 4.2 * s);

export function mount(root) {
  const page = html(`<div>
    <header class="exp-head">
      <div class="kicker">Experimento 01 · Relatividade especial</div>
      <h1>O paradoxo dos gêmeos</h1>
      <p>Duas gêmeas de 25 anos. Uma fica na Terra; a outra embarca numa nave rumo a uma estrela e volta. A física diz que, no reencontro, <b>a viajante está mais jovem</b>. Escolha o destino e a velocidade e veja o espaço-tempo das duas.</p>
    </header>

    <section class="lab">
      <div class="stage">
        <canvas id="cv" aria-label="Diagrama de espaço-tempo da viagem e idades das gêmeas"></canvas>
        <div class="legend">
          <span><i style="background:${COLORS.cyan}"></i>gêmea na Terra</span>
          <span><i style="background:${COLORS.gold}"></i>gêmea na nave</span>
          <span><i style="background:${COLORS.faint}"></i>luz (45°)</span>
          <span id="simLegend"><i style="background:${COLORS.rose}"></i>“agora” para a nave</span>
        </div>
      </div>

      <aside class="panel">
        <div>
          <h4>Destino</h4>
          <div class="chips" id="dest" style="margin-top:10px">
            ${DESTINATIONS.map((d, i) => `<button class="chip ${i === 0 ? "on" : ""}" data-value="${d.id}">${d.name}</button>`).join("")}
          </div>
        </div>
        <div>
          <h4>Como a nave viaja</h4>
          <div class="seg" id="mode" style="margin-top:10px">
            <button class="on" data-value="const">Velocidade constante</button>
            <button data-value="rocket">Foguete a 1 g</button>
          </div>
        </div>
        <div id="speedBox">${rangeControl({ name: "speed", label: "Velocidade", min: 0, max: 1, step: 0.001, value: 0.205 })}</div>
        <div class="readouts">
          <div class="readout"><div class="k">Passou na Terra</div><div class="v cyan" id="rEarth"></div></div>
          <div class="readout"><div class="k">Passou na nave</div><div class="v gold" id="rShip"></div></div>
          <div class="readout wide"><div class="k">No reencontro, a viajante está mais jovem em</div><div class="v big" id="rDiff"></div></div>
          <div class="readout"><div class="k" id="kGamma">Fator γ</div><div class="v" id="rGamma"></div></div>
          <div class="readout"><div class="k" id="kBeta">Velocidade</div><div class="v" id="rBeta"></div></div>
        </div>
        <button class="btn primary" id="play">▶ Rever a viagem</button>
        <p class="note" id="insight"></p>
      </aside>
    </section>

    <section class="explain">
      <div class="box">
        <h3>Por que a viajante envelhece menos?</h3>
        <p>Na relatividade especial, um relógio em movimento anda mais devagar para quem o vê passar. O quanto mais devagar é dado pelo fator de Lorentz, γ:</p>
        <div class="formula">Δτ = Δt / γ, &nbsp; γ = 1 / √(1 − v²/c²)<small>Δτ: tempo da nave · Δt: tempo da Terra · v: velocidade · c: velocidade da luz</small></div>
        <p>“Mas, do ponto de vista da nave, não é a Terra que se move?” Esse é o paradoxo. A resposta está na <b>meia-volta</b>: só a viajante troca de referencial. No diagrama, a linha rosa mostra o que a nave considera “agora” na Terra. No instante da meia-volta ela salta, e a nave “pula” anos do calendário da Terra.</p>
        <p>No modo <b>foguete a 1 g</b>, a nave acelera com a gravidade da Terra até a metade do caminho e freia na outra metade, uma viagem confortável para quem está a bordo. Com ele dá para ir até Andrômeda e voltar em menos de 60 anos de vida.</p>
      </div>
      <div class="box">
        <h3>Isso acontece de verdade?</h3>
        <p>Ninguém foi a outra estrela, mas o efeito é medido o tempo todo: partículas em aceleradores vivem dezenas de vezes mais quando estão rápidas, e relógios atômicos que viajam voltam atrasados. Os próximos experimentos mostram isso.</p>
        <p>O astronauta Scott Kelly passou cerca de um ano na Estação Espacial, a 7,7 km/s. Pela relatividade especial, voltou alguns milissegundos mais jovem que o irmão gêmeo Mark (a gravidade menor lá em cima compensa uma pequena parte disso).</p>
        <div class="source">Paul Langevin apresentou a versão com gêmeos em 1911. Distâncias: Próxima Centauri 4,24 anos-luz; Sírius 8,6; TRAPPIST-1 40,7; centro da Via Láctea ~26 mil; Andrômeda ~2,5 milhões.</div>
      </div>
    </section>
  </div>`);
  root.appendChild(page);

  const $ = (s) => page.querySelector(s);
  const state = { dest: DESTINATIONS[0], mode: "const", beta: 0.8, progress: 0, playing: true };
  let model;

  const rebuild = () => {
    const d = state.dest.ly;
    if (state.mode === "const") {
      const r = twinsConstant(d, state.beta);
      const g = r.gamma;
      model = {
        T: r.earthYears, tau: r.shipYears, gamma: g, maxBeta: state.beta,
        pos: (t) => (t <= r.earthYears / 2 ? state.beta * t : state.beta * (r.earthYears - t)),
        tauAt: (t) => t / g,
        pts: [{ t: 0, x: 0 }, { t: r.earthYears / 2, x: d }, { t: r.earthYears, x: 0 }],
      };
    } else {
      const r = twinsRocket(d);
      const pts = rocketWorldline(d, undefined, 600);
      const interp = (t, key) => {
        if (t <= 0) return pts[0][key];
        let lo = 0, hi = pts.length - 1;
        while (hi - lo > 1) { const m = (lo + hi) >> 1; if (pts[m].t < t) lo = m; else hi = m; }
        const a = pts[lo], b = pts[hi];
        const f = b.t === a.t ? 0 : (t - a.t) / (b.t - a.t);
        return a[key] + (b[key] - a[key]) * Math.min(1, Math.max(0, f));
      };
      model = {
        T: r.earthYears, tau: r.shipYears, gamma: r.maxGamma, maxBeta: r.maxBeta,
        pos: (t) => interp(t, "x"), tauAt: (t) => interp(t, "tau"), pts,
      };
    }
    $("#rEarth").textContent = fmtDuration(model.T * YEAR);
    $("#rShip").textContent = fmtDuration(model.tau * YEAR);
    $("#rDiff").textContent = fmtDuration((model.T - model.tau) * YEAR);
    $("#kGamma").textContent = state.mode === "const" ? "Fator γ" : "γ máximo (no meio)";
    $("#rGamma").textContent = fmtSig(model.gamma, 4);
    $("#kBeta").textContent = state.mode === "const" ? "Velocidade" : "Velocidade máxima";
    $("#rBeta").textContent = betaText(model.maxBeta);
    $("#speedBox").style.display = state.mode === "const" ? "" : "none";
    $("#simLegend").style.display = state.mode === "const" ? "" : "none";
    $("#insight").innerHTML = insight();
  };

  const insight = () => {
    const ratio = model.T / model.tau;
    if (state.dest.ly > 1e5 && state.mode === "rocket") {
      return `A viajante volta <b>${fmt(model.tau, 0)} anos</b> mais velha. Na Terra se passaram <b>${fmtDuration(model.T * YEAR, 2)}</b>: a humanidade que ela deixou não existe mais.`;
    }
    if (ratio < 1.01) return `A ${betaText(model.maxBeta)} o efeito é pequeno: só ${fmt((ratio - 1) * 100, 2)}% de diferença. Aumente a velocidade.`;
    return `Cada ano vivido na nave corresponde a <b>${fmtSig(ratio, 3)} anos</b> na Terra.`;
  };

  bindChoice($("#dest"), (id) => { state.dest = DESTINATIONS.find((d) => d.id === id); rebuild(); restart(); });
  bindChoice($("#mode"), (m) => { state.mode = m; rebuild(); restart(); });
  bindRange(page, "speed", (s) => { state.beta = sliderToBeta(s); rebuild(); }, (s) => betaText(sliderToBeta(s)));
  $("#play").addEventListener("click", restart);
  function restart() { state.progress = 0; state.playing = true; }
  rebuild();

  const s = stage($("#cv"), (ctx, w, h, _t, dt) => {
    if (state.playing) {
      state.progress = Math.min(1, state.progress + dt / 7);
      if (state.progress >= 1) state.playing = false;
    }
    draw(ctx, w, h, state, model);
  });
  return () => s.stop();
}

function betaText(b) {
  if (1 - b < 1e-6) return `c − ${fmtSig((1 - b) * 299_792_458, 2)} m/s`;
  if (b > 0.99999) return `${fmt(b, 7)} c`;
  if (b > 0.999) return `${fmt(b, 5)} c`;
  return `${fmt(b, 3)} c`;
}

function niceStep(total, maxTicks) {
  const raw = total / maxTicks;
  const p = 10 ** Math.floor(Math.log10(raw));
  for (const m of [1, 2, 5, 10]) if (raw <= m * p) return m * p;
  return 10 * p;
}

function draw(ctx, w, h, state, model) {
  const narrow = w < 640;
  const diagW = narrow ? w : w * 0.62;
  const diagH = narrow ? h * 0.64 : h;
  const pad = { l: 56, r: 24, t: 34, b: 74 };
  const d = state.dest.ly;
  const T = model.T;
  const unit = Math.min((diagW - pad.l - pad.r) / (d * 1.12), (diagH - pad.t - pad.b) / (T * 1.04));
  const usedW = d * 1.12 * unit;
  const offX = Math.max(0, (diagW - pad.l - pad.r - usedW) / 2);
  const X = (x) => pad.l + offX + x * unit;
  const Y = (t) => diagH - pad.b - t * unit;

  // grade e eixos
  const stepT = niceStep(T, 8);
  ctx.lineWidth = 1;
  for (let t = 0; t <= T * 1.04; t += stepT) {
    ctx.strokeStyle = COLORS.line;
    ctx.beginPath(); ctx.moveTo(X(0), Y(t)); ctx.lineTo(X(d * 1.1), Y(t)); ctx.stroke();
    text(ctx, fmtShort(t), X(0) - 8, Y(t) + 4, { align: "right", size: 11, color: COLORS.faint });
  }
  ctx.strokeStyle = hexA(COLORS.text, 0.35);
  ctx.beginPath(); ctx.moveTo(X(0), Y(0)); ctx.lineTo(X(d * 1.1), Y(0)); ctx.stroke();
  text(ctx, "tempo na Terra (anos) ↑", X(0) - 40, pad.t - 14, { size: 11, color: COLORS.dim });
  text(ctx, narrow ? `→ ${state.dest.name}` : `distância → ${state.dest.name} (${fmtShort(d)} anos-luz)`, X(0), Y(0) + 24, { size: 11, color: COLORS.dim });
  // destino
  ctx.setLineDash([3, 5]);
  ctx.strokeStyle = hexA(COLORS.violet, 0.5);
  ctx.beginPath(); ctx.moveTo(X(d), Y(0)); ctx.lineTo(X(d), Y(T)); ctx.stroke();
  // cones de luz
  ctx.strokeStyle = hexA(COLORS.text, 0.18);
  ctx.beginPath(); ctx.moveTo(X(0), Y(0)); ctx.lineTo(X(Math.min(d * 1.1, T)), Y(Math.min(d * 1.1, T))); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(X(d), Y(T / 2)); ctx.lineTo(X(0), Y(T / 2 + d)); ctx.stroke();
  ctx.setLineDash([]);
  text(ctx, "★", X(d), Y(0) + 16, { align: "center", size: 14, color: COLORS.violet });

  const tNow = state.progress * T;
  const xNow = model.pos(tNow);
  const tauNow = model.tauAt(tNow);

  // linha de simultaneidade da nave (só velocidade constante)
  if (state.mode === "const" && state.progress > 0 && state.progress < 1) {
    const out = tNow < T / 2;
    const slope = out ? state.beta : -state.beta;
    const tEarth = tNow - slope * xNow; // onde cruza x=0
    ctx.strokeStyle = hexA(COLORS.rose, 0.85);
    ctx.lineWidth = 1.5;
    ctx.setLineDash([6, 4]);
    ctx.beginPath(); ctx.moveTo(X(0), Y(tEarth)); ctx.lineTo(X(xNow), Y(tNow)); ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = COLORS.rose;
    ctx.beginPath(); ctx.arc(X(0), Y(tEarth), 4, 0, Math.PI * 2); ctx.fill();
  }

  // linha de mundo da Terra
  ctx.lineWidth = 3;
  ctx.strokeStyle = hexA(COLORS.cyan, 0.3);
  ctx.beginPath(); ctx.moveTo(X(0), Y(0)); ctx.lineTo(X(0), Y(T)); ctx.stroke();
  ctx.strokeStyle = COLORS.cyan;
  ctx.beginPath(); ctx.moveTo(X(0), Y(0)); ctx.lineTo(X(0), Y(tNow)); ctx.stroke();

  // linha de mundo da nave
  const pts = model.pts;
  ctx.strokeStyle = hexA(COLORS.gold, 0.28);
  ctx.beginPath(); pts.forEach((p, i) => (i ? ctx.lineTo(X(p.x), Y(p.t)) : ctx.moveTo(X(p.x), Y(p.t)))); ctx.stroke();
  ctx.strokeStyle = COLORS.gold;
  ctx.shadowColor = COLORS.gold; ctx.shadowBlur = 8;
  ctx.beginPath();
  ctx.moveTo(X(0), Y(0));
  for (const p of pts) { if (p.t > tNow) break; ctx.lineTo(X(p.x), Y(p.t)); }
  ctx.lineTo(X(xNow), Y(tNow));
  ctx.stroke();
  ctx.shadowBlur = 0;

  // marcas de "aniversário": mesmo intervalo de tempo próprio nas duas linhas
  const stepTau = niceStep(T, 14);
  ctx.fillStyle = COLORS.cyan;
  for (let t = stepTau; t < T; t += stepTau) { ctx.beginPath(); ctx.arc(X(0), Y(t), 2.6, 0, Math.PI * 2); ctx.fill(); }
  ctx.fillStyle = COLORS.gold;
  for (let tau = stepTau; tau < model.tau; tau += stepTau) {
    const t = findT(model, tau, T);
    ctx.beginPath(); ctx.arc(X(model.pos(t)), Y(t), 2.6, 0, Math.PI * 2); ctx.fill();
  }
  text(ctx, `● = ${fmtShort(stepTau)} ano(s) vividos`, narrow ? X(0) : diagW - pad.r, narrow ? Y(0) + 42 : pad.t - 14, { align: narrow ? "left" : "right", size: 11, color: COLORS.dim });

  // posições atuais
  for (const [x, t, c] of [[0, tNow, COLORS.cyan], [xNow, tNow, COLORS.gold]]) {
    ctx.fillStyle = c; ctx.shadowColor = c; ctx.shadowBlur = 16;
    ctx.beginPath(); ctx.arc(X(x), Y(t), 6, 0, Math.PI * 2); ctx.fill();
  }
  ctx.shadowBlur = 0;

  // painel das gêmeas
  const px = narrow ? 0 : diagW;
  const py = narrow ? diagH : 0;
  const pw = narrow ? w : w - diagW;
  const ph = narrow ? h - diagH : h;
  ctx.fillStyle = "rgba(5,6,15,0.35)";
  ctx.fillRect(px, py, pw, ph);
  ctx.strokeStyle = COLORS.line;
  ctx.beginPath();
  if (narrow) { ctx.moveTo(0, py); ctx.lineTo(w, py); } else { ctx.moveTo(px, 0); ctx.lineTo(px, h); }
  ctx.stroke();

  const big = d < 100;
  const twins = [
    { label: "Na Terra", years: tNow, color: COLORS.cyan },
    { label: "Na nave", years: tauNow, color: COLORS.gold },
  ];
  twins.forEach((tw, i) => {
    const cx = narrow ? px + pw * (0.27 + i * 0.46) : px + pw / 2;
    const cy = narrow ? py + ph * 0.38 : py + ph * (0.27 + i * 0.44);
    const r = narrow ? Math.min(ph * 0.22, 46) : Math.min(pw * 0.2, ph * 0.12, 62);
    // relógio: um ano de vida = uma volta do ponteiro de segundos
    drawClock(ctx, cx, cy, r, tw.years * 60, { color: tw.color, label: tw.label });
    const main = big ? `${fmt(25 + tw.years, 1)} anos` : fmtDuration(tw.years * YEAR, 3);
    text(ctx, main, cx, cy + r + (narrow ? 44 : 50), { align: "center", size: narrow ? 15 : 20, font: FONT.mono, color: tw.color, weight: 500 });
    text(ctx, big ? "de idade" : "se passaram", cx, cy + r + (narrow ? 60 : 70), { align: "center", size: 11, color: COLORS.dim, font: FONT.sans });
  });
  const phase = state.progress === 0 ? "partida" : state.progress >= 1 ? "reencontro" : tNow < T / 2 ? "indo" : "voltando";
  text(ctx, phase.toUpperCase(), px + pw / 2, py + (narrow ? 18 : 26), { align: "center", size: 11, color: COLORS.faint });
}

function findT(model, tau, T) {
  let lo = 0, hi = T;
  for (let i = 0; i < 40; i++) {
    const m = (lo + hi) / 2;
    if (model.tauAt(m) < tau) lo = m; else hi = m;
  }
  return (lo + hi) / 2;
}

function fmtShort(v) {
  if (v >= 1e6) return `${fmt(v / 1e6, 1)} mi`;
  if (v >= 1e4) return `${fmt(v / 1e3, 0)} mil`;
  if (v >= 100) return fmt(v, 0);
  return fmt(v, v < 10 ? 1 : 0);
}
