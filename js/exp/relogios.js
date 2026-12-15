import { HOUR, fmt, fmtDuration, fmtSig, heightAging, heightRate, speedRate } from "../physics.js";
import { COLORS, FONT, bindChoice, bindRange, drawClock, hexA, html, rangeControl, stage, text } from "../ui.js";

const PRESETS = [
  { id: "nist", name: "33 cm (NIST)", h: 0.33 },
  { id: "corpo", name: "Cabeça × pés", h: 1.7 },
  { id: "predio", name: "20º andar", h: 60 },
  { id: "burj", name: "Burj Khalifa", h: 828 },
  { id: "everest", name: "Everest", h: 8849 },
];
const LANDMARKS = [
  { h: 0.33, name: "mesa do NIST" },
  { h: 1.7, name: "uma pessoa" },
  { h: 60, name: "prédio de 20 andares" },
  { h: 330, name: "Torre Eiffel" },
  { h: 828, name: "Burj Khalifa" },
  { h: 8849, name: "Everest" },
];
const H_MIN = 0.1, H_MAX = 12000;
const sliderToH = (s) => H_MIN * (H_MAX / H_MIN) ** s;
const hToSlider = (h) => Math.log(h / H_MIN) / Math.log(H_MAX / H_MIN);

export function mount(root) {
  const page = html(`<div>
    <header class="exp-head">
      <div class="kicker">Experimento 05 · NIST, 2010</div>
      <h1>Sua cabeça é mais velha que seus pés</h1>
      <p>Em 2010, físicos do NIST (EUA) colocaram dois relógios atômicos de alumínio em laboratórios ligados por 75 metros de fibra óptica. Quando ergueram um deles só <b>33 centímetros</b>, ele passou a andar mais rápido. A relatividade geral não é só coisa de buraco negro: ela está na sua escada.</p>
    </header>

    <section class="lab">
      <div class="stage"><canvas id="cv" aria-label="Escala de alturas e dois relógios, em cima e embaixo"></canvas></div>
      <aside class="panel">
        <div>
          <h4>Diferença de altura</h4>
          <div class="chips" id="presets" style="margin-top:10px">
            ${PRESETS.map((p) => `<button class="chip ${p.id === "nist" ? "on" : ""}" data-value="${p.id}">${p.name}</button>`).join("")}
          </div>
        </div>
        ${rangeControl({ name: "h", label: "Altura", min: 0, max: 1, step: "any", value: hToSlider(0.33) })}
        ${rangeControl({ name: "years", label: "Durante", min: 1, max: 100, step: 1, value: 79 })}
        <div class="readouts">
          <div class="readout wide"><div class="k" id="kLife"></div><div class="v gold big" id="rLife"></div></div>
          <div class="readout"><div class="k">Diferença de ritmo</div><div class="v" id="rRate"></div></div>
          <div class="readout"><div class="k">Por dia</div><div class="v" id="rDay"></div></div>
        </div>
        <div>
          <h4>E a velocidade?</h4>
          <p class="note" style="margin-top:8px">O NIST também mediu o efeito da relatividade especial com um íon a menos de 10 m/s. Quanto mais jovem fica quem passa 1 hora por dia nesta velocidade, a vida toda?</p>
        </div>
        ${rangeControl({ name: "v", label: "Velocidade", min: 5, max: 300, step: 1, value: 36 })}
        <div class="readouts"><div class="readout wide"><div class="k">Fica mais jovem em</div><div class="v cyan" id="rSpeed"></div></div></div>
      </aside>
    </section>

    <section class="explain">
      <div class="box">
        <h3>Gravidade desacelera o tempo</h3>
        <p>Quanto mais perto de uma massa, mais devagar o tempo passa. Perto da superfície da Terra, a diferença entre dois relógios separados por uma altura Δh é:</p>
        <div class="formula">Δf / f = g · Δh / c²<small>g = 9,8 m/s² · c = 299.792.458 m/s</small></div>
        <p>Para 33 cm, isso dá 4 partes em 10¹⁷: o relógio de cima ganha cerca de 1 bilionésimo de segundo por ano. Parece nada, mas os relógios ópticos do NIST erram menos de um segundo em bilhões de anos, então conseguem medir.</p>
        <p>Hoje, relógios ainda mais precisos já percebem a diferença de altura dentro de uma <b>única nuvem de átomos de 1 milímetro</b> (JILA, 2022). A ideia é usar isso para medir o relevo e a gravidade da Terra: a geodésia relativística.</p>
      </div>
      <div class="box">
        <h3>Os números do experimento</h3>
        <table class="data">
          <thead><tr><th></th><th>valor</th></tr></thead>
          <tbody>
            <tr><td>Altura do relógio erguido</td><td>33 cm</td></tr>
            <tr><td>Ligação entre os relógios</td><td>75 m de fibra</td></tr>
            <tr><td>Velocidade no teste especial</td><td>&lt; 10 m/s</td></tr>
            <tr><td>Efeito em 79 anos a 33 cm</td><td class="ok">≈ 90 ns</td></tr>
          </tbody>
        </table>
        <div class="source">C. W. Chou, D. B. Hume, T. Rosenband e D. J. Wineland, “Optical Clocks and Relativity”, <i>Science</i> 329, 1630 (2010). T. Bothwell et al., <i>Nature</i> 602, 420 (2022).</div>
      </div>
    </section>
  </div>`);
  root.appendChild(page);
  const $ = (s) => page.querySelector(s);
  const st = { h: 0.33, years: 79, v: 10, opened: performance.now() };
  let hCtl;

  const recompute = () => {
    const gain = heightAging(st.h, st.years);
    $("#kLife").textContent = `Em ${fmt(st.years, 0)} ${st.years === 1 ? "ano" : "anos"}, o relógio de cima ganha`;
    $("#rLife").textContent = fmtDuration(gain);
    $("#rRate").textContent = fmtSig(heightRate(st.h), 2);
    $("#rDay").textContent = fmtDuration(heightRate(st.h) * 86400);
    $("#rSpeed").textContent = fmtDuration(speedRate(st.v) * HOUR * 365.25 * st.years);
    page.querySelectorAll("#presets .chip").forEach((b) => {
      const p = PRESETS.find((x) => x.id === b.dataset.value);
      b.classList.toggle("on", Math.abs(p.h - st.h) / p.h < 0.01);
    });
  };
  const presets = bindChoice($("#presets"), (id) => { if (hCtl) hCtl.set(hToSlider(PRESETS.find((p) => p.id === id).h)); });
  hCtl = bindRange(page, "h", (s) => { st.h = sliderToH(s); recompute(); }, (s) => altText(sliderToH(s)));
  presets.select("nist");
  bindRange(page, "years", (y) => { st.years = y; recompute(); }, (y) => `${y} ${y === 1 ? "ano" : "anos"}`);
  bindRange(page, "v", (v) => { st.v = v / 3.6; recompute(); }, (v) => `${v} km/h`);

  const s = stage($("#cv"), (ctx, w, h, t) => draw(ctx, w, h, t, st));
  return () => s.stop();
}

function altText(h) {
  if (h < 1) return `${fmt(h * 100, 0)} cm`;
  if (h < 1000) return `${fmt(h, h < 10 ? 1 : 0)} m`;
  return `${fmt(h / 1000, 2)} km`;
}

function draw(ctx, w, h, t, st) {
  const narrow = w < 640;
  const axX = narrow ? 70 : 96;
  const top = 40, bottom = narrow ? h - 96 : h - 50;
  const Y = (alt) => bottom - (Math.log(alt / H_MIN) / Math.log(H_MAX / H_MIN)) * (bottom - top);

  // eixo de alturas (log)
  ctx.strokeStyle = hexA(COLORS.text, 0.3);
  ctx.beginPath(); ctx.moveTo(axX, top); ctx.lineTo(axX, bottom); ctx.stroke();
  for (const a of [0.1, 1, 10, 100, 1000, 10000]) {
    ctx.strokeStyle = COLORS.line;
    ctx.beginPath(); ctx.moveTo(axX - 4, Y(a)); ctx.lineTo(narrow ? w * 0.58 : w * 0.5, Y(a)); ctx.stroke();
    text(ctx, altText(a), axX - 10, Y(a) + 4, { align: "right", size: 10.5, color: COLORS.faint });
  }
  for (const lm of LANDMARKS) {
    ctx.fillStyle = hexA(COLORS.violet, 0.8);
    ctx.beginPath(); ctx.arc(axX, Y(lm.h), 3, 0, Math.PI * 2); ctx.fill();
    text(ctx, lm.name, axX + 12, Y(lm.h) + 4, { size: 11, color: COLORS.dim, font: FONT.sans });
  }
  text(ctx, "ALTURA (ESCALA LOGARÍTMICA)", axX - 60, top - 18, { size: 10, color: COLORS.faint });

  // marcador da altura escolhida
  const yy = Y(st.h);
  ctx.strokeStyle = COLORS.gold; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(axX, bottom); ctx.lineTo(axX, yy); ctx.stroke();
  ctx.lineWidth = 1;
  ctx.fillStyle = COLORS.gold; ctx.shadowColor = COLORS.gold; ctx.shadowBlur = 14;
  ctx.beginPath(); ctx.arc(axX, yy, 6, 0, Math.PI * 2); ctx.fill();
  ctx.shadowBlur = 0;
  text(ctx, altText(st.h), axX + 12, yy - 10, { size: 13, color: COLORS.gold, weight: 600 });

  // relógios em cima e embaixo, com contador ao vivo desde que a página abriu
  const elapsed = (performance.now() - st.opened) / 1000;
  const gainedNow = heightRate(st.h) * elapsed;
  const cx = narrow ? w * 0.8 : w * 0.75;
  const r = narrow ? Math.min(34, w * 0.09) : Math.min(64, h * 0.12);
  const yTop = narrow ? h * 0.2 : h * 0.24;
  const yBot = narrow ? h * 0.58 : h * 0.62;
  ctx.strokeStyle = hexA(COLORS.text, 0.15);
  ctx.setLineDash([3, 5]);
  ctx.beginPath(); ctx.moveTo(cx, yTop + r + 8); ctx.lineTo(cx, yBot - r - 8); ctx.stroke();
  ctx.setLineDash([]);
  text(ctx, `↕ ${altText(st.h)}`, cx + 10, (yTop + yBot) / 2 + 4, { size: 12, color: COLORS.dim });
  drawClock(ctx, cx, yTop, r, t, { color: COLORS.gold, label: narrow ? "Em cima" : "Relógio de cima" });
  drawClock(ctx, cx, yBot, r, t, { color: COLORS.cyan, label: narrow ? "Embaixo" : "Relógio de baixo" });
  const boxY = narrow ? h - 64 : h - 82;
  const bx = narrow ? w / 2 : cx;
  ctx.fillStyle = "rgba(5,6,15,0.6)";
  ctx.strokeStyle = COLORS.line;
  roundRect(ctx, bx - (narrow ? w / 2 - 12 : 170), boxY, narrow ? w - 24 : 340, narrow ? 50 : 60, 12);
  ctx.fill(); ctx.stroke();
  text(ctx, "Desde que você abriu esta página, o de cima adiantou", bx, boxY + 20, { align: "center", size: narrow ? 9.5 : 11, color: COLORS.dim, font: FONT.sans });
  text(ctx, liveText(gainedNow), bx, boxY + (narrow ? 40 : 45), { align: "center", size: narrow ? 14 : 18, color: COLORS.gold, weight: 600 });
  if (!narrow) text(ctx, "Os ponteiros parecem iguais: a diferença é pequena demais para ver.", cx, 24, { align: "center", size: 10.5, color: COLORS.faint, font: FONT.sans });
}

function liveText(s) {
  const units = [[1e-9, "ns"], [1e-12, "ps"], [1e-15, "fs"], [1e-18, "as"], [1e-21, "zs"]];
  for (const [u, name] of units) if (s >= u) return `${fmt(s / u, 3)} ${name}`;
  return `${fmt(s / 1e-21, 4)} zs`;
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

