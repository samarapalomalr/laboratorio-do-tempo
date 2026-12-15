import { GPS_ALTITUDE_M, ORBIT_BREAK_EVEN_M, R_EARTH, fmt, orbitClock } from "../physics.js";
import { COLORS, bindChoice, bindRange, hexA, html, rangeControl, stage, text } from "../ui.js";

const PRESETS = [
  { id: "iss", name: "Estação Espacial", alt: 408e3 },
  { id: "gps", name: "GPS", alt: GPS_ALTITUDE_M },
  { id: "galileo", name: "Galileo", alt: 23_222e3 },
  { id: "geo", name: "Geoestacionário", alt: 35_786e3 },
];
const MIN_ALT = 200e3, MAX_ALT = 40_000e3;
const sliderToAlt = (s) => MIN_ALT * (MAX_ALT / MIN_ALT) ** s;
const altToSlider = (a) => Math.log(a / MIN_ALT) / Math.log(MAX_ALT / MIN_ALT);

export function mount(root) {
  const page = html(`<div>
    <header class="exp-head">
      <div class="kicker">Experimento 04 · Relatividade no seu bolso</div>
      <h1>O GPS precisa de Einstein</h1>
      <p>O seu celular descobre onde está medindo quanto tempo o sinal de cada satélite leva para chegar. Um erro de um <b>milionésimo de segundo</b> já vira 300 metros. E lá em cima, a 20.200 km de altura, os relógios dos satélites não andam no mesmo ritmo que os nossos.</p>
    </header>

    <section class="lab">
      <div class="stage">
        <canvas id="cv" aria-label="Órbita do satélite e gráfico dos efeitos relativísticos por altitude"></canvas>
        <div class="legend">
          <span><i style="background:${COLORS.cyan}"></i>gravidade (relatividade geral)</span>
          <span><i style="background:${COLORS.rose}"></i>velocidade (relatividade especial)</span>
          <span><i style="background:${COLORS.gold}"></i>efeito total</span>
        </div>
      </div>
      <aside class="panel">
        <div>
          <h4>Órbita</h4>
          <div class="chips" id="presets" style="margin-top:10px">
            ${PRESETS.map((p) => `<button class="chip ${p.id === "gps" ? "on" : ""}" data-value="${p.id}">${p.name}</button>`).join("")}
          </div>
        </div>
        ${rangeControl({ name: "alt", label: "Altitude", min: 0, max: 1, step: "any", value: altToSlider(GPS_ALTITUDE_M) })}
        <div class="readouts">
          <div class="readout"><div class="k">Gravidade mais fraca (por dia)</div><div class="v cyan" id="rGR"></div></div>
          <div class="readout"><div class="k">Velocidade orbital (por dia)</div><div class="v rose" id="rSR"></div></div>
          <div class="readout wide"><div class="k">O relógio do satélite, por dia</div><div class="v gold big" id="rNet"></div></div>
          <div class="readout"><div class="k">Velocidade</div><div class="v" id="rV"></div></div>
          <div class="readout"><div class="k">Uma volta em</div><div class="v" id="rP"></div></div>
        </div>
        <div>
          <h4>E se ninguém corrigisse?</h4>
          <div class="seg" id="fix" style="margin-top:10px">
            <button data-value="on">Correção ligada</button>
            <button class="on" data-value="off">Correção desligada</button>
          </div>
        </div>
        ${rangeControl({ name: "days", label: "Dias sem acertar os relógios", min: 0, max: 30, step: 0.1, value: 1 })}
        <canvas id="map" style="width:100%;height:190px;border-radius:12px;border:1px solid var(--line);background:#070918" aria-label="Mapa com o erro de posição do GPS"></canvas>
        <p class="note" id="mapNote"></p>
      </aside>
    </section>

    <section class="explain">
      <div class="box">
        <h3>Dois efeitos em sentidos opostos</h3>
        <p><b>Relatividade especial:</b> o satélite corre a quase 14 mil km/h, então o relógio dele atrasa cerca de <b>7,2 μs por dia</b>.</p>
        <p><b>Relatividade geral:</b> lá em cima a gravidade da Terra é mais fraca, e relógios em gravidade mais fraca andam mais rápido: <b>+45,7 μs por dia</b>.</p>
        <div class="formula">Δt/t ≈ GM/c² · (1/R − 1/r) − v²/(2c²)<small>R: raio da Terra · r: raio da órbita · v = √(GM/r): velocidade orbital</small></div>
        <p>O saldo é <b>+38,5 μs por dia</b>. Como o sinal viaja à velocidade da luz, isso vira cerca de <b>11 km de erro por dia</b>, acumulando sem parar. Arraste a altitude: perto de 3.200 km os dois efeitos se anulam. Mais baixo, como na Estação Espacial, a velocidade vence e o relógio atrasa.</p>
      </div>
      <div class="box">
        <h3>Como o GPS resolve</h3>
        <p>Os relógios atômicos dos satélites são <b>ajustados de fábrica para andar mais devagar</b>: em vez de 10,23 MHz, oscilam a 10,22999999543 MHz. Em órbita, a relatividade acelera esse ritmo e ele chega aqui embaixo certinho. O receptor ainda faz uma pequena correção extra, porque as órbitas não são círculos perfeitos.</p>
        <p>Esta página simplifica duas coisas: considera órbitas circulares e ignora a rotação da Terra para o relógio no solo. Os números batem com os valores de referência do sistema GPS.</p>
        <div class="source">N. Ashby, “Relativity in the Global Positioning System”, <i>Living Reviews in Relativity</i> 6, 1 (2003). Altitudes: Estação Espacial ~408 km; GPS 20.200 km; Galileo 23.222 km; geoestacionário 35.786 km.</div>
      </div>
    </section>
  </div>`);
  root.appendChild(page);
  const $ = (s) => page.querySelector(s);
  const st = { alt: GPS_ALTITUDE_M, days: 1, fixed: false };
  let altCtl;
  let map = null;

  const recompute = () => {
    const o = orbitClock(st.alt);
    st.o = o;
    $("#rGR").textContent = us(o.generalPerDay);
    $("#rSR").textContent = us(o.specialPerDay);
    $("#rNet").textContent = `${o.netPerDay >= 0 ? "adianta" : "atrasa"} ${fmt(Math.abs(o.netPerDay) * 1e6, 1)} μs`;
    $("#rV").textContent = `${fmt(o.speed * 3.6, 0)} km/h`;
    $("#rP").textContent = o.periodH < 48 ? `${fmt(o.periodH, 1)} h` : `${fmt(o.periodH / 24, 1)} dias`;
    page.querySelectorAll("#presets .chip").forEach((b) => {
      const pr = PRESETS.find((p) => p.id === b.dataset.value);
      b.classList.toggle("on", Math.abs(pr.alt - st.alt) / pr.alt < 0.01);
    });
    map?.redraw();
  };

  const presets = bindChoice($("#presets"), (id) => { if (altCtl) altCtl.set(altToSlider(PRESETS.find((p) => p.id === id).alt)); });
  altCtl = bindRange(page, "alt", (s) => { st.alt = sliderToAlt(s); recompute(); }, (s) => `${fmt(sliderToAlt(s) / 1000, 0)} km`);
  map = stage($("#map"), (ctx, w, h) => drawMap(ctx, w, h, st, $("#mapNote")), { animate: false });
  presets.select("gps");
  bindRange(page, "days", (d) => { st.days = d; map?.redraw(); }, (d) => `${fmt(d, 1)} ${d === 1 ? "dia" : "dias"}`);
  bindChoice($("#fix"), (v) => { st.fixed = v === "on"; map?.redraw(); });

  const s = stage($("#cv"), (ctx, w, h, t) => draw(ctx, w, h, t, st));
  return () => { s.stop(); map.stop(); };
}

const us = (v) => `${v >= 0 ? "+" : "−"}${fmt(Math.abs(v) * 1e6, 1)} μs`;

function draw(ctx, w, h, t, st) {
  const narrow = w < 640;
  const ow = narrow ? w : w * 0.46;
  const oh = narrow ? h * 0.5 : h;
  const cx = ow / 2, cy = oh / 2;
  const maxR = Math.min(ow, oh) * 0.44;
  // raio em escala raiz, para caberem a Estação Espacial e o geoestacionário
  const rScale = (alt) => maxR * Math.sqrt((R_EARTH + alt) / (R_EARTH + MAX_ALT));
  const Re = rScale(0);

  // anéis de referência
  for (const p of PRESETS) {
    ctx.strokeStyle = hexA(COLORS.text, 0.08);
    ctx.setLineDash([2, 5]);
    ctx.beginPath(); ctx.arc(cx, cy, rScale(p.alt), 0, Math.PI * 2); ctx.stroke();
  }
  ctx.setLineDash([]);
  // Terra
  const g = ctx.createRadialGradient(cx - Re * 0.35, cy - Re * 0.35, Re * 0.1, cx, cy, Re);
  g.addColorStop(0, "#2b5ea8"); g.addColorStop(1, "#0b1a3d");
  ctx.fillStyle = g;
  ctx.beginPath(); ctx.arc(cx, cy, Re, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = hexA(COLORS.cyan, 0.5); ctx.stroke();

  // satélites GPS de fundo (6 planos, simplificado)
  const o = st.o;
  for (let i = 0; i < 6; i++) {
    const a = t * 0.12 + (i * Math.PI) / 3;
    const r = rScale(GPS_ALTITUDE_M);
    ctx.fillStyle = hexA(COLORS.text, 0.25);
    ctx.beginPath(); ctx.arc(cx + Math.cos(a) * r, cy + Math.sin(a) * r, 2, 0, Math.PI * 2); ctx.fill();
  }
  // satélite escolhido: velocidade angular proporcional à real
  const r = rScale(st.alt);
  ctx.strokeStyle = hexA(COLORS.gold, 0.5);
  ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.stroke();
  const ang = -t * 1.45 * (11.97 / o.periodH);
  const sx = cx + Math.cos(ang) * r, sy = cy + Math.sin(ang) * r;
  ctx.fillStyle = COLORS.gold; ctx.shadowColor = COLORS.gold; ctx.shadowBlur = 14;
  ctx.fillRect(sx - 4, sy - 4, 8, 8);
  ctx.shadowBlur = 0;
  ctx.strokeStyle = COLORS.gold; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(sx - 12, sy); ctx.lineTo(sx + 12, sy); ctx.stroke();
  ctx.lineWidth = 1;
  // sinal até a Terra
  ctx.strokeStyle = hexA(COLORS.gold, 0.25);
  ctx.setLineDash([3, 4]);
  ctx.beginPath(); ctx.moveTo(sx, sy); ctx.lineTo(cx + (Re * (sx - cx)) / r, cy + (Re * (sy - cy)) / r); ctx.stroke();
  ctx.setLineDash([]);
  text(ctx, "fora de escala: distâncias comprimidas", cx, 24, { align: "center", size: 10, color: COLORS.faint });

  // gráfico μs/dia × altitude
  const gx = narrow ? 50 : ow + 40;
  const gy = narrow ? oh + 30 : 46;
  const gw = narrow ? w - 66 : w - ow - 60;
  const gh = narrow ? h - oh - 80 : h - 124;
  const vmin = -32, vmax = 56;
  const X = (alt) => gx + (Math.log(alt / MIN_ALT) / Math.log(MAX_ALT / MIN_ALT)) * gw;
  const Y = (v) => gy + gh - ((v - vmin) / (vmax - vmin)) * gh;
  text(ctx, "μs POR DIA EM RELAÇÃO AO SOLO", gx, gy - 18, { size: 10.5, color: COLORS.faint });
  for (let v = -30; v <= 50; v += 10) {
    ctx.strokeStyle = v === 0 ? hexA(COLORS.text, 0.4) : COLORS.line;
    ctx.beginPath(); ctx.moveTo(gx, Y(v)); ctx.lineTo(gx + gw, Y(v)); ctx.stroke();
    text(ctx, `${v > 0 ? "+" : ""}${v}`, gx - 8, Y(v) + 4, { align: "right", size: 10.5, color: COLORS.faint });
  }
  const ticks = narrow ? [[500e3, "500 km"], [5000e3, "5 mil"], [40000e3, "40 mil km"]] : [[500e3, "500 km"], [2000e3, "2 mil"], [5000e3, "5 mil"], [10000e3, "10 mil"], [40000e3, "40 mil km"]];
  for (const [a, lbl] of ticks) {
    text(ctx, lbl, X(a), gy + gh + 16, { align: a === 40000e3 ? "right" : "center", size: 10, color: COLORS.faint });
  }
  const curve = (key, color, width = 2) => {
    ctx.strokeStyle = color; ctx.lineWidth = width;
    ctx.beginPath();
    for (let i = 0; i <= 160; i++) {
      const a = MIN_ALT * (MAX_ALT / MIN_ALT) ** (i / 160);
      const v = orbitClock(a)[key] * 1e6;
      i ? ctx.lineTo(X(a), Y(v)) : ctx.moveTo(X(a), Y(v));
    }
    ctx.stroke();
    ctx.lineWidth = 1;
  };
  curve("generalPerDay", COLORS.cyan);
  curve("specialPerDay", COLORS.rose);
  curve("netPerDay", COLORS.gold, 3);
  // ponto de equilíbrio
  const be = ORBIT_BREAK_EVEN_M;
  ctx.fillStyle = COLORS.text;
  ctx.beginPath(); ctx.arc(X(be), Y(0), 3.5, 0, Math.PI * 2); ctx.fill();
  text(ctx, `se anulam: ${fmt(be / 1000, 0)} km`, X(be) + 8, Y(0) + 16, { size: 10.5, color: COLORS.dim });
  // marcador
  const xa = X(st.alt);
  ctx.strokeStyle = hexA(COLORS.gold, 0.6);
  ctx.setLineDash([4, 4]);
  ctx.beginPath(); ctx.moveTo(xa, gy); ctx.lineTo(xa, gy + gh); ctx.stroke();
  ctx.setLineDash([]);
  for (const [key, color] of [["generalPerDay", COLORS.cyan], ["specialPerDay", COLORS.rose], ["netPerDay", COLORS.gold]]) {
    const v = o[key] * 1e6;
    ctx.fillStyle = color;
    ctx.beginPath(); ctx.arc(xa, Y(v), 5, 0, Math.PI * 2); ctx.fill();
  }
  const v = o.netPerDay * 1e6;
  const right = xa > gx + gw * 0.7;
  text(ctx, `${v >= 0 ? "+" : "−"}${fmt(Math.abs(v), 1)} μs`, xa + (right ? -10 : 10), Y(v) - 10, { align: right ? "right" : "left", size: 13, color: COLORS.gold, weight: 600 });
}

function drawMap(ctx, w, h, st, note) {
  if (!st.o) return;
  const err = st.fixed ? 0 : Math.abs(st.o.rangeErrorPerDayM) * st.days; // metros
  const span = Math.max(2000, err * 2.6); // largura do mapa em metros
  const pxPerM = w / span;
  // ruas
  const block = niceBlock(span / 9);
  ctx.strokeStyle = "rgba(160,170,255,0.10)";
  ctx.lineWidth = 1;
  for (let x = (w / 2) % (block * pxPerM); x < w; x += block * pxPerM) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, h); ctx.stroke(); }
  for (let y = (h / 2) % (block * pxPerM); y < h; y += block * pxPerM) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y); ctx.stroke(); }
  const cx = w * 0.32, cy = h * 0.55;
  // você
  ctx.fillStyle = COLORS.cyan; ctx.shadowColor = COLORS.cyan; ctx.shadowBlur = 10;
  ctx.beginPath(); ctx.arc(cx, cy, 5, 0, Math.PI * 2); ctx.fill(); ctx.shadowBlur = 0;
  text(ctx, "você", cx, cy + 18, { align: "center", size: 10.5, color: COLORS.cyan });
  // onde o GPS acha que você está
  const d = err * pxPerM;
  const gx = cx + d * 0.92, gy = cy - d * 0.39;
  if (err > 0) {
    ctx.strokeStyle = hexA(COLORS.rose, 0.6);
    ctx.setLineDash([4, 4]);
    ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(gx, gy); ctx.stroke();
    ctx.setLineDash([]);
  }
  ctx.fillStyle = st.fixed ? COLORS.green : COLORS.rose;
  ctx.beginPath(); ctx.moveTo(gx, gy); ctx.arc(gx, gy - 12, 7, Math.PI * 0.75, Math.PI * 2.25); ctx.closePath(); ctx.fill();
  ctx.fillStyle = "#070918";
  ctx.beginPath(); ctx.arc(gx, gy - 12, 2.6, 0, Math.PI * 2); ctx.fill();
  text(ctx, "GPS", gx, gy - 24, { align: "center", size: 10.5, color: st.fixed ? COLORS.green : COLORS.rose, weight: 600 });
  // escala
  const bar = niceBlock(span / 4);
  ctx.strokeStyle = COLORS.dim;
  ctx.beginPath(); ctx.moveTo(12, h - 14); ctx.lineTo(12 + bar * pxPerM, h - 14); ctx.stroke();
  text(ctx, bar >= 1000 ? `${fmt(bar / 1000, 0)} km` : `${fmt(bar, 0)} m`, 12, h - 20, { size: 10, color: COLORS.dim });
  const km = err / 1000;
  note.innerHTML = st.fixed
    ? "Com a correção, o GPS continua preciso em poucos metros, dia após dia."
    : `Depois de ${fmt(st.days, 1)} ${st.days === 1 ? "dia" : "dias"}, o erro já seria de <b>${km < 1 ? `${fmt(err, 0)} m` : `${fmt(km, 1)} km`}</b>${compare(km)}.`;
}

function compare(km) {
  if (km < 0.3) return "";
  if (km < 2) return ": você estaria no quarteirão errado";
  if (km < 25) return ": o mapa te colocaria em outro bairro";
  if (km < 150) return ": já seria outra cidade";
  return ": o GPS te colocaria em outra região do país";
}

function niceBlock(raw) {
  const p = 10 ** Math.floor(Math.log10(raw));
  for (const m of [1, 2, 5, 10]) if (raw <= m * p) return m * p;
  return 10 * p;
}

