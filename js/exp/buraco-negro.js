import {
  BLACK_HOLES, G_SURFACE, MILLER_FACTOR, M_SUN, fmt, fmtDuration, fmtSig, hoverAcceleration,
  orbitClockRate, radiusForSlowdown, schwarzschildRadius, staticClockRate,
} from "../physics.js";
import { COLORS, FONT, bindChoice, bindRange, drawClock, hexA, html, rangeControl, rng, stage, text } from "../ui.js";

// controle → r/r_s: de 1 + 10⁻¹⁰ (colado no horizonte) até ~21 r_s
const sliderToR = (s) => 1 + 10 ** (-10 + 11.3 * s);
const rToSlider = (r) => (Math.log10(r - 1) + 10) / 11.3;

export function mount(root) {
  const page = html(`<div>
    <header class="exp-head">
      <div class="kicker">Experimento 06 · Relatividade geral</div>
      <h1>Um relógio à beira de um buraco negro</h1>
      <p>Num buraco negro, a gravidade é tão forte que, no horizonte de eventos, o tempo visto de longe <b>para</b>. Leve um relógio cada vez mais perto e compare com um relógio que ficou na Terra. Em <i>Interestelar</i>, uma hora no planeta de Miller valia sete anos aqui. Dá para chegar lá?</p>
    </header>

    <section class="lab">
      <div class="stage"><canvas id="cv" aria-label="Buraco negro com disco de acreção e relógios comparados"></canvas></div>
      <aside class="panel">
        <div>
          <h4>Buraco negro</h4>
          <div class="chips" id="mass" style="margin-top:10px">
            ${Object.entries(BLACK_HOLES).map(([id, b]) => `<button class="chip ${id === "gargantua" ? "on" : ""}" data-value="${id}">${b.name.split(" (")[0]}</button>`).join("")}
          </div>
        </div>
        <div>
          <h4>O seu relógio</h4>
          <div class="seg" id="mode" style="margin-top:10px">
            <button class="on" data-value="static">Parado, com foguete</button>
            <button data-value="orbit">Em órbita</button>
          </div>
        </div>
        ${rangeControl({ name: "r", label: "Distância do centro", min: 0, max: 1, step: "any", value: rToSlider(3) })}
        <button class="btn primary" id="miller">🪐 Ir para o planeta de Miller</button>
        <div class="readouts">
          <div class="readout wide"><div class="k">1 hora no seu relógio equivale, na Terra, a</div><div class="v gold big" id="rHour"></div></div>
          <div class="readout"><div class="k">Seu relógio anda a</div><div class="v" id="rRate"></div></div>
          <div class="readout"><div class="k">Distância do horizonte</div><div class="v cyan" id="rDist"></div></div>
          <div class="readout wide"><div class="k" id="kAcc">Aceleração para não cair</div><div class="v rose" id="rAcc"></div></div>
        </div>
        <p class="note" id="insight"></p>
      </aside>
    </section>

    <section class="explain">
      <div class="box">
        <h3>A gravidade desacelera o tempo</h3>
        <p>Para um buraco negro sem rotação (solução de Schwarzschild, 1916), um relógio parado a uma distância r do centro anda mais devagar que um relógio muito longe:</p>
        <div class="formula">dτ / dt = √(1 − r<sub>s</sub>/r), &nbsp; r<sub>s</sub> = 2GM/c²<small>r<sub>s</sub>: raio do horizonte de eventos · M: massa do buraco negro</small></div>
        <p>Em órbita, a velocidade soma um atraso extra: dτ/dt = √(1 − 1,5·r<sub>s</sub>/r). Abaixo de 1,5·r<sub>s</sub> (a esfera de fótons) não existe órbita nenhuma, e abaixo de 3·r<sub>s</sub> as órbitas são instáveis.</p>
        <p>Repare em uma coisa: o atraso depende só de r/r<sub>s</sub>, e não da massa. Mas a massa muda tudo para quem está lá. Num buraco negro pequeno, a maré estica você antes do horizonte; num gigante como Gargântua, ficar parado perto do horizonte exige um foguete absurdamente forte.</p>
      </div>
      <div class="box">
        <h3>E o planeta de Miller?</h3>
        <p>No filme, o fator é de cerca de <b>61 mil</b> (1 hora = 7 anos). Num buraco negro sem rotação, nenhuma órbita chega perto disso: o máximo, na última órbita estável, é um fator de 1,4. Só um relógio parado, a uma fração ínfima do horizonte, atrasa tanto, e precisaria de um foguete com aceleração impossível.</p>
        <p>O físico Kip Thorne, consultor do filme, resolveu isso com um buraco negro que <b>gira quase na velocidade máxima</b> (solução de Kerr). A rotação permite órbitas estáveis muito mais perto do horizonte, onde o tempo anda devagar o suficiente.</p>
        <p>Em 2019, o Event Horizon Telescope fotografou a sombra de M87*; em 2022, a de Sagitário A*, no centro da nossa galáxia.</p>
        <div class="source">K. Thorne, <i>The Science of Interstellar</i> (2014). Event Horizon Telescope Collaboration, <i>ApJ Letters</i> 875, L1 (2019) e 930, L12 (2022). Massas: Sagitário A* ≈ 4,3 milhões de sóis; M87* ≈ 6,5 bilhões; Gargântua ≈ 100 milhões (segundo o livro).</div>
      </div>
    </section>
  </div>`);
  root.appendChild(page);
  const $ = (s) => page.querySelector(s);
  const st = { bh: BLACK_HOLES.gargantua, mode: "static", r: 3, rate: 1, clock: 0 };
  let rCtl;

  const recompute = () => {
    const massKg = st.bh.solarMasses * M_SUN;
    const rs = schwarzschildRadius(massKg);
    const orbitOk = st.r > 1.5;
    st.rate = st.mode === "orbit" ? (orbitOk ? orbitClockRate(st.r) : 0) : staticClockRate(st.r);
    st.rsKm = rs / 1000;
    const factor = st.rate > 0 ? 1 / st.rate : Infinity;
    $("#rHour").textContent = st.rate > 0 ? fmtDuration(3600 * factor, 3) : "—";
    $("#rRate").textContent = st.rate > 0 ? (st.rate > 0.001 ? `${fmt(st.rate * 100, 2)}%` : `1/${fmtSig(factor, 3)}`) : "—";
    $("#rDist").textContent = distText((st.r - 1) * rs);
    if (st.mode === "static") {
      $("#kAcc").textContent = "Aceleração para ficar parado (sem cair)";
      const a = hoverAcceleration(massKg, st.r) / G_SURFACE;
      $("#rAcc").textContent = `${fmtSig(a, 3)} g`;
    } else {
      $("#kAcc").textContent = "Órbita";
      $("#rAcc").textContent = !orbitOk ? "impossível abaixo de 1,5 rₛ" : st.r < 3 ? "instável (abaixo de 3 rₛ)" : "estável";
    }
    $("#insight").innerHTML = insight(factor, orbitOk);
  };

  const insight = (factor, orbitOk) => {
    if (st.mode === "orbit" && !orbitOk) return "Abaixo da esfera de fótons nada consegue orbitar: nem a luz.";
    if (factor > 50_000) return `Aqui o seu relógio anda <b>${fmtSig(factor, 3)} vezes</b> mais devagar. Uma tarde neste lugar e, na volta, décadas teriam passado na Terra.`;
    if (factor > 2) return `Cada minuto seu equivale a <b>${fmtDuration(60 * factor, 3)}</b> na Terra.`;
    return `A ${fmt(st.r, 2)} rₛ (${distText((st.r - 1) * st.rsKm * 1000)} do horizonte) o efeito já é de ${fmt((factor - 1) * 100, 1)}%.`;
  };

  bindChoice($("#mass"), (id) => { st.bh = BLACK_HOLES[id]; recompute(); });
  bindChoice($("#mode"), (m) => { st.mode = m; recompute(); });
  rCtl = bindRange(page, "r", (s) => { st.r = sliderToR(s); recompute(); }, (s) => rText(sliderToR(s)));
  $("#miller").addEventListener("click", () => {
    page.querySelector('#mode button[data-value="static"]').click();
    rCtl.set(rToSlider(radiusForSlowdown(MILLER_FACTOR)));
  });

  const stars = (() => { const r = rng(3); return Array.from({ length: 160 }, () => ({ x: r(), y: r(), s: r() })); })();
  const s = stage($("#cv"), (ctx, w, h, t, dt) => {
    st.clock += dt;
    draw(ctx, w, h, t, st, stars);
  });
  return () => s.stop();
}

function sup(n) {
  const map = { "-": "⁻", 0: "⁰", 1: "¹", 2: "²", 3: "³", 4: "⁴", 5: "⁵", 6: "⁶", 7: "⁷", 8: "⁸", 9: "⁹" };
  return String(n).split("").map((c) => map[c]).join("");
}

function rText(r) {
  if (r - 1 < 1e-3) return `rₛ + ${fmtSig(r - 1, 2)} rₛ`;
  return `${fmt(r, r < 2 ? 4 : 2)} rₛ`;
}

function distText(m) {
  if (m < 1e-3) return `${fmtSig(m * 1000, 2)} mm`;
  if (m < 1) return `${fmt(m * 100, 1)} cm`;
  if (m < 1000) return `${fmt(m, 0)} m`;
  if (m < 1e9) return `${fmtSig(m / 1000, 3)} km`;
  return `${fmtSig(m / 1.496e11, 3)} UA`;
}

function draw(ctx, w, h, t, st, stars) {
  const narrow = w < 640;
  const sceneW = narrow ? w : w * 0.64;
  const sceneH = narrow ? h * 0.6 : h;
  const cx = sceneW * 0.42, cy = sceneH * 0.5;
  const Rh = Math.min(sceneW, sceneH) * 0.12; // raio do horizonte na tela

  // estrelas com lente gravitacional simples (empurradas para fora perto do buraco)
  for (const s of stars) {
    let x = s.x * sceneW, y = s.y * sceneH;
    const dx = x - cx, dy = y - cy;
    const d = Math.hypot(dx, dy);
    const push = (Rh * Rh * 2.2) / Math.max(d, 1);
    x += (dx / d) * push; y += (dy / d) * push;
    if (Math.hypot(x - cx, y - cy) < Rh * 2.6) continue;
    ctx.fillStyle = hexA(COLORS.text, 0.25 + s.s * 0.5);
    ctx.fillRect(x, y, 1.3, 1.3);
  }

  // disco de acreção (atrás), arco lenteado por cima e por baixo da sombra
  const tilt = 0.22;
  const disk = (front) => {
    for (let i = 0; i < 26; i++) {
      const rr = Rh * (2.4 + i * 0.16);
      const alpha = 0.55 * (1 - i / 26);
      const start = front ? 0 : Math.PI, end = front ? Math.PI : Math.PI * 2;
      const steps = 60;
      for (let k = 0; k < steps; k++) {
        const a0 = start + ((end - start) * k) / steps;
        const a1 = start + ((end - start) * (k + 1)) / steps;
        const doppler = 0.55 + 0.45 * Math.cos(a0 + Math.PI); // lado esquerdo vem em nossa direção: mais brilhante
        const flicker = 0.85 + 0.15 * Math.sin(a0 * 7 - t * 2.4 + i);
        ctx.strokeStyle = `rgba(255,${Math.round(170 + 60 * doppler)},${Math.round(90 + 80 * doppler)},${alpha * doppler * flicker})`;
        ctx.lineWidth = Rh * 0.22;
        ctx.beginPath();
        ctx.ellipse(cx, cy, rr, rr * tilt, 0, a0, a1);
        ctx.stroke();
      }
    }
  };
  disk(false);
  // imagem lenteada da parte de trás do disco
  for (let i = 0; i < 12; i++) {
    const rr = Rh * (1.75 + i * 0.09);
    ctx.strokeStyle = `rgba(255,205,140,${0.42 * (1 - i / 12)})`;
    ctx.lineWidth = Rh * 0.08;
    ctx.beginPath(); ctx.ellipse(cx, cy - Rh * 0.12, rr, rr * 0.92, 0, Math.PI * 1.02, Math.PI * 1.98); ctx.stroke();
    ctx.beginPath(); ctx.ellipse(cx, cy + Rh * 0.12, rr * 0.92, rr * 0.8, 0, Math.PI * 0.08, Math.PI * 0.92); ctx.stroke();
  }
  // anel de fótons e sombra
  const ring = ctx.createRadialGradient(cx, cy, Rh * 1.3, cx, cy, Rh * 1.9);
  ring.addColorStop(0, "rgba(255,230,180,0)");
  ring.addColorStop(0.45, "rgba(255,230,180,0.9)");
  ring.addColorStop(1, "rgba(255,230,180,0)");
  ctx.fillStyle = ring;
  ctx.beginPath(); ctx.arc(cx, cy, Rh * 1.9, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = "#000";
  ctx.beginPath(); ctx.arc(cx, cy, Rh * 1.55, 0, Math.PI * 2); ctx.fill();
  disk(true);

  // posição da sonda: raio para a direita do buraco, em escala log de (r − rₛ)
  const frac = (r) => Math.min(1, Math.max(0, (Math.log10(Math.max(r - 1, 1e-10)) + 10) / 11.3));
  const x0 = cx + Rh * 1.7, x1 = sceneW - 30;
  const px = x0 + frac(st.r) * (x1 - x0);
  const py = cy - Rh * 2.1 + Math.sin(t * 1.4) * 2;
  ctx.fillStyle = COLORS.gold; ctx.shadowColor = COLORS.gold; ctx.shadowBlur = 16;
  ctx.beginPath(); ctx.arc(px, py, 5, 0, Math.PI * 2); ctx.fill();
  ctx.shadowBlur = 0;
  if (st.mode === "static") {
    // jato do foguete apontado para o buraco: é o empuxo que segura a sonda
    ctx.fillStyle = hexA(COLORS.rose, 0.7 + 0.3 * Math.sin(t * 20));
    ctx.beginPath(); ctx.moveTo(px - 5, py - 3); ctx.lineTo(px - 15 - 4 * Math.abs(Math.sin(t * 13)), py); ctx.lineTo(px - 5, py + 3); ctx.fill();
  }

  // régua: distância até o horizonte (escala logarítmica)
  const ry = sceneH - 46;
  const rx0 = 24, rx1 = sceneW - 24;
  ctx.lineWidth = 1;
  const RX = (r) => rx0 + frac(r) * (rx1 - rx0);
  ctx.strokeStyle = hexA(COLORS.text, 0.3);
  ctx.beginPath(); ctx.moveTo(rx0, ry); ctx.lineTo(rx1, ry); ctx.stroke();
  text(ctx, narrow ? "DISTÂNCIA ATÉ O HORIZONTE (LOG)" : "DISTÂNCIA ATÉ O HORIZONTE (rₛ = raio do horizonte, escala log)", rx0, ry - 30, { size: 9.5, color: COLORS.faint });
  for (const e of [-10, -8, -6, -4, -2, 0, 1]) {
    const x = RX(1 + 10 ** e);
    ctx.beginPath(); ctx.moveTo(x, ry - 3); ctx.lineTo(x, ry + 3); ctx.stroke();
    text(ctx, e === 0 ? "1 rₛ" : e === 1 ? "10 rₛ" : `10${sup(e)}`, x, ry + 16, { align: "center", size: 9.5, color: COLORS.faint });
  }
  const named = [[1 + 2.66e-10, "Miller", COLORS.violet], [1.5, "fótons", COLORS.cyan], [3, "órbita estável", COLORS.green]];
  named.forEach(([r, lbl, c], i) => {
    const x = RX(r);
    ctx.fillStyle = c;
    ctx.beginPath(); ctx.arc(x, ry, 3, 0, Math.PI * 2); ctx.fill();
    text(ctx, lbl, x + (i === 2 ? 6 : 0), ry + (i === 1 ? -9 : 30), { align: i === 2 ? "left" : "center", size: 9.5, color: c });
  });
  // marcador da sonda na régua
  const mx = RX(st.r);
  ctx.fillStyle = COLORS.gold;
  ctx.beginPath(); ctx.moveTo(mx, ry - 5); ctx.lineTo(mx - 6, ry - 15); ctx.lineTo(mx + 6, ry - 15); ctx.closePath(); ctx.fill();
  text(ctx, "você", px, py - 14, { align: "center", size: 11, color: COLORS.gold, weight: 600 });
  text(ctx, `${st.bh.name}`, 16, 24, { size: 11, color: COLORS.dim, font: FONT.sans });
  text(ctx, `horizonte: rₛ = ${distText(st.rsKm * 1000)} · ilustração fora de escala`, 16, 40, { size: 10, color: COLORS.faint });

  // relógios: o seu anda no tempo real, o da Terra corre 1/rate mais rápido
  const pX = narrow ? 0 : sceneW;
  const pY = narrow ? sceneH : 0;
  const pW = narrow ? w : w - sceneW;
  const pH = narrow ? h - sceneH : h;
  ctx.fillStyle = "rgba(5,6,15,0.4)";
  ctx.fillRect(pX, pY, pW, pH);
  const mine = st.clock;
  const earth = st.rate > 0 ? st.clock / st.rate : Infinity;
  const r = narrow ? Math.min(pH * 0.24, 44) : Math.min(pW * 0.2, 58);
  const pos = narrow
    ? [[pX + pW * 0.27, pY + pH * 0.4], [pX + pW * 0.73, pY + pH * 0.4]]
    : [[pX + pW / 2, pY + pH * 0.26], [pX + pW / 2, pY + pH * 0.7]];
  drawClock(ctx, pos[0][0], pos[0][1], r, mine, { color: COLORS.gold, label: "Seu relógio" });
  text(ctx, fmtDuration(mine, 3), pos[0][0], pos[0][1] + r + (narrow ? 40 : 46), { align: "center", size: 14, color: COLORS.gold, weight: 500 });
  // relógio da Terra: quando gira rápido demais, mostra um borrão
  const fast = st.rate < 0.02;
  drawClock(ctx, pos[1][0], pos[1][1], r, fast ? (t * 997) % 43200 : earth, { color: COLORS.cyan, label: "Relógio na Terra" });
  text(ctx, Number.isFinite(earth) ? fmtDuration(earth, 3) : "parado para você", pos[1][0], pos[1][1] + r + (narrow ? 40 : 46), { align: "center", size: 14, color: COLORS.cyan, weight: 500 });
  if (fast) text(ctx, "(gira rápido demais para ver)", pos[1][0], pos[1][1] + r + (narrow ? 56 : 64), { align: "center", size: 10, color: COLORS.faint, font: FONT.sans });
}
