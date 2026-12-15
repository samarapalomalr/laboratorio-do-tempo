import { HAFELE_KEATING, OMEGA_EARTH, R_EARTH, aroundTheWorld, fmt } from "../physics.js";
import { COLORS, FONT, bindRange, hexA, html, rangeControl, stage, text } from "../ui.js";

export function mount(root) {
  const page = html(`<div>
    <header class="exp-head">
      <div class="kicker">Experimento 03 · Hafele e Keating, 1971</div>
      <h1>Relógios atômicos ao redor do mundo</h1>
      <p>Em outubro de 1971, dois cientistas embarcaram em voos comerciais com quatro relógios atômicos de césio: uma volta ao mundo para o <b>leste</b> e outra para o <b>oeste</b>. Na volta, compararam com os relógios que ficaram no Observatório Naval dos EUA, em Washington. Eles não marcavam mais a mesma hora.</p>
    </header>

    <section class="lab">
      <div class="stage">
        <canvas id="cv" aria-label="Terra vista de cima com dois aviões e gráfico de nanossegundos ganhos e perdidos"></canvas>
        <div class="legend">
          <span><i style="background:${COLORS.gold}"></i>voo para o leste</span>
          <span><i style="background:${COLORS.violet}"></i>voo para o oeste</span>
          <span><i style="background:${COLORS.cyan}"></i>relógio em Washington</span>
        </div>
      </div>
      <aside class="panel">
        <h4>Monte o seu voo</h4>
        ${rangeControl({ name: "speed", label: "Velocidade em relação ao solo", min: 150, max: 320, step: 1, value: 230 })}
        ${rangeControl({ name: "alt", label: "Altitude de cruzeiro", min: 0, max: 15000, step: 100, value: 9000 })}
        ${rangeControl({ name: "lat", label: "Latitude média da rota", min: 0, max: 70, step: 1, value: 35 })}
        <div class="readouts">
          <div class="readout"><div class="k">Leste · total</div><div class="v gold" id="rEast"></div></div>
          <div class="readout"><div class="k">Oeste · total</div><div class="v" style="color:${COLORS.violet}" id="rWest"></div></div>
          <div class="readout"><div class="k">Leste: velocidade / altura</div><div class="v" id="rEastParts" style="font-size:.95rem"></div></div>
          <div class="readout"><div class="k">Oeste: velocidade / altura</div><div class="v" id="rWestParts" style="font-size:.95rem"></div></div>
        </div>
        <p class="note">Tempos de voo do experimento: <b>41,2 h</b> para o leste e <b>48,6 h</b> para o oeste. Os valores do seu voo usam um modelo simples (rota numa só latitude, velocidade e altura constantes); Hafele e Keating calcularam ponto a ponto, com os dados reais de cada voo.</p>
      </aside>
    </section>

    <section class="explain">
      <div class="box">
        <h3>Por que leste e oeste dão resultados opostos?</h3>
        <p>Imagine a Terra vista de cima, de um ponto que não gira com ela. O chão em Washington já se move para o leste a cerca de 360 m/s (1.300 km/h) por causa da rotação. O avião que vai para o leste soma a sua velocidade a essa e é o relógio <b>mais rápido</b> de todos, então <b>atrasa</b>. O que vai para o oeste anda contra a rotação, fica mais lento que o chão e <b>adianta</b>.</p>
        <p>Ao mesmo tempo, a 9 km de altura a gravidade é um pouco mais fraca, e pela relatividade geral os dois relógios de bordo <b>adiantam</b> por isso. O resultado final é a soma dos dois efeitos:</p>
        <div class="formula">Δτ ≈ [ g·h/c² − (2·u·v + v²)/(2c²) ] · t<small>u: velocidade do solo pela rotação da Terra · v: velocidade do avião (positiva para o leste) · h: altitude · t: tempo de voo</small></div>
      </div>
      <div class="box">
        <h3>O que eles mediram (em nanossegundos)</h3>
        <table class="data">
          <thead><tr><th></th><th>gravidade</th><th>velocidade</th><th>previsto</th><th>medido</th></tr></thead>
          <tbody>
            <tr><td>Leste</td><td>+144</td><td>−184</td><td>−40 ± 23</td><td class="ok">−59 ± 10</td></tr>
            <tr><td>Oeste</td><td>+179</td><td>+96</td><td>+275 ± 21</td><td class="ok">+273 ± 7</td></tr>
          </tbody>
        </table>
        <p>As medições ficaram dentro da margem de erro das previsões. O experimento custou cerca de 8 mil dólares, boa parte em passagens: os relógios viajavam em assentos próprios, registrados como “Mr. Clock”.</p>
        <div class="source">J. C. Hafele e R. E. Keating, “Around-the-World Atomic Clocks: Predicted Relativistic Time Gains” e “… Observed Relativistic Time Gains”, <i>Science</i> 177, 166–170 (1972).</div>
      </div>
    </section>
  </div>`);
  root.appendChild(page);
  const $ = (s) => page.querySelector(s);
  const p = { speed: 230, alt: 9000, lat: 35 };
  let model;

  const recompute = () => {
    const east = aroundTheWorld({ groundSpeed: p.speed, altitudeM: p.alt, latitudeDeg: p.lat, hours: HAFELE_KEATING.east.hoursInFlight });
    const west = aroundTheWorld({ groundSpeed: -p.speed, altitudeM: p.alt, latitudeDeg: p.lat, hours: HAFELE_KEATING.west.hoursInFlight });
    model = { east, west };
    $("#rEast").textContent = ns(east.totalNs);
    $("#rWest").textContent = ns(west.totalNs);
    $("#rEastParts").textContent = `${ns(east.kinematicNs)} / ${ns(east.gravitationalNs)}`;
    $("#rWestParts").textContent = `${ns(west.kinematicNs)} / ${ns(west.gravitationalNs)}`;
  };
  bindRange(page, "speed", (v) => { p.speed = v; recompute(); }, (v) => `${fmt(v * 3.6, 0)} km/h`);
  bindRange(page, "alt", (v) => { p.alt = v; recompute(); }, (v) => `${fmt(v / 1000, 1)} km`);
  bindRange(page, "lat", (v) => { p.lat = v; recompute(); }, (v) => `${fmt(v, 0)}°`);

  let prog = 0;
  const s = stage($("#cv"), (ctx, w, h, t, dt) => {
    prog = (prog + dt / 9) % 1.15;
    draw(ctx, w, h, t, Math.min(1, prog), model, p);
  });
  return () => s.stop();
}

const ns = (v) => `${v >= 0 ? "+" : "−"}${fmt(Math.abs(v), 0)} ns`;

function draw(ctx, w, h, t, prog, model, p) {
  const narrow = w < 640;
  const globeW = narrow ? w : w * 0.5;
  const globeH = narrow ? h * 0.55 : h;
  const cx = globeW / 2, cy = globeH / 2 + 10;
  const R = Math.min(globeW, globeH) * 0.3;

  // Terra vista do polo norte (gira no sentido anti-horário)
  const spin = -t * 0.25;
  const g = ctx.createRadialGradient(cx - R * 0.3, cy - R * 0.3, R * 0.1, cx, cy, R);
  g.addColorStop(0, "#1d3b6b");
  g.addColorStop(1, "#0a1530");
  ctx.fillStyle = g;
  ctx.beginPath(); ctx.arc(cx, cy, R, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = hexA(COLORS.cyan, 0.4);
  ctx.lineWidth = 1;
  ctx.stroke();
  // continentes estilizados (manchas) que giram com a Terra
  ctx.save();
  ctx.beginPath(); ctx.arc(cx, cy, R, 0, Math.PI * 2); ctx.clip();
  ctx.translate(cx, cy); ctx.rotate(spin);
  ctx.fillStyle = "rgba(134,239,172,0.22)";
  for (const [a, r, s] of [[0.2, 0.55, 0.3], [1.4, 0.6, 0.26], [2.6, 0.5, 0.33], [3.9, 0.62, 0.22], [5.1, 0.45, 0.28]]) {
    ctx.beginPath(); ctx.ellipse(Math.cos(a) * R * r, Math.sin(a) * R * r, R * s, R * s * 0.6, a, 0, Math.PI * 2); ctx.fill();
  }
  for (let k = 1; k <= 3; k++) { ctx.strokeStyle = "rgba(236,234,255,0.08)"; ctx.beginPath(); ctx.arc(0, 0, (R * k) / 3.2, 0, Math.PI * 2); ctx.stroke(); }
  ctx.restore();
  text(ctx, "N", cx, cy + 4, { align: "center", size: 11, color: COLORS.dim });
  // seta da rotação
  ctx.strokeStyle = hexA(COLORS.text, 0.3);
  ctx.beginPath(); ctx.arc(cx, cy, R * 1.55, -2.4, -0.8); ctx.stroke();
  const ax = cx + Math.cos(-2.4) * R * 1.55, ay = cy + Math.sin(-2.4) * R * 1.55;
  ctx.beginPath(); ctx.moveTo(ax, ay); ctx.lineTo(ax + 9, ay - 2); ctx.moveTo(ax, ay); ctx.lineTo(ax + 3, ay + 8); ctx.stroke();
  text(ctx, "rotação da Terra", cx, cy - R * 1.55 - 8, { align: "center", size: 10.5, color: COLORS.faint });

  // Washington (gira com a Terra) e os aviões
  const ra = R * 0.78; // latitude ~ 38°
  const home = spin + 0.9;
  const pos = (ang, rr) => [cx + Math.cos(ang) * rr, cy + Math.sin(ang) * rr];
  const route = R * 1.18;
  ctx.setLineDash([2, 6]);
  ctx.strokeStyle = hexA(COLORS.text, 0.18);
  ctx.beginPath(); ctx.arc(cx, cy, route, 0, Math.PI * 2); ctx.stroke();
  ctx.setLineDash([]);
  const [hx, hy] = pos(home, ra);
  ctx.fillStyle = COLORS.cyan; ctx.shadowColor = COLORS.cyan; ctx.shadowBlur = 10;
  ctx.beginPath(); ctx.arc(hx, hy, 4.5, 0, Math.PI * 2); ctx.fill();
  ctx.shadowBlur = 0;

  const east = home - prog * Math.PI * 2; // anti-horário na tela = leste
  const west = home + prog * Math.PI * 2;
  trail(ctx, cx, cy, route, home, east, COLORS.gold);
  trail(ctx, cx, cy, route, home, west, COLORS.violet);
  plane(ctx, ...pos(east, route), east, COLORS.gold);
  plane(ctx, ...pos(west, route), west + Math.PI, COLORS.violet);
  const [ex, ey] = pos(east, route + 24);
  const [wx, wy] = pos(west, route + 24);
  text(ctx, ns(model.east.totalNs * prog), ex, ey, { align: "center", size: 12, color: COLORS.gold, weight: 600 });
  text(ctx, ns(model.west.totalNs * prog), wx, wy, { align: "center", size: 12, color: COLORS.violet, weight: 600 });
  const u = OMEGA_EARTH * R_EARTH * Math.cos((p.lat * Math.PI) / 180);
  if (!narrow) text(ctx, `solo: ${fmt(u * 3.6, 0)} km/h para o leste · leste: ${fmt((u + p.speed) * 3.6, 0)} km/h · oeste: ${fmt((u - p.speed) * 3.6, 0)} km/h`, globeW / 2, 40, { align: "center", size: 10.5, color: COLORS.dim });
  if (!narrow) text(ctx, "(velocidades vistas de fora, sem girar com a Terra)", globeW / 2, 22, { align: "center", size: 10.5, color: COLORS.faint });

  // gráfico: previsto, medido e o seu modelo
  const gx = narrow ? 50 : globeW + 56;
  const gy = narrow ? globeH + 26 : 56;
  const gw = narrow ? w - 70 : w - globeW - 80;
  const gh = narrow ? h - globeH - 60 : h - 120;
  const vmin = -120, vmax = 340;
  const Y = (v) => gy + gh - ((v - vmin) / (vmax - vmin)) * gh;
  ctx.strokeStyle = COLORS.line;
  for (let v = -100; v <= 300; v += 100) {
    ctx.beginPath(); ctx.moveTo(gx, Y(v)); ctx.lineTo(gx + gw, Y(v)); ctx.stroke();
    text(ctx, `${v > 0 ? "+" : ""}${v}`, gx - 8, Y(v) + 4, { align: "right", size: 10.5, color: COLORS.faint });
  }
  ctx.strokeStyle = hexA(COLORS.text, 0.4);
  ctx.beginPath(); ctx.moveTo(gx, Y(0)); ctx.lineTo(gx + gw, Y(0)); ctx.stroke();
  text(ctx, "NANOSSEGUNDOS GANHOS EM RELAÇÃO A WASHINGTON", gx, gy - 22, { size: 10.5, color: COLORS.faint });

  const groups = [
    { name: "Leste", hk: HAFELE_KEATING.east, mine: model.east.totalNs, color: COLORS.gold },
    { name: "Oeste", hk: HAFELE_KEATING.west, mine: model.west.totalNs, color: COLORS.violet },
  ];
  const gwid = gw / 2;
  groups.forEach((gr, i) => {
    const x0 = gx + i * gwid + gwid * 0.12;
    const bw = gwid * 0.22;
    const series = [
      { v: gr.hk.predicted, err: gr.hk.predictedErr, c: hexA(gr.color, 0.45), lbl: "previsto" },
      { v: gr.hk.measured, err: gr.hk.measuredErr, c: COLORS.green, lbl: "medido" },
      { v: gr.mine, c: gr.color, lbl: "seu voo" },
    ];
    series.forEach((sr, j) => {
      const x = x0 + j * (bw + 6);
      const y0 = Y(0), y1 = Y(Math.max(vmin, Math.min(vmax, sr.v)));
      ctx.fillStyle = sr.c;
      ctx.fillRect(x, Math.min(y0, y1), bw, Math.abs(y1 - y0));
      if (sr.err) {
        ctx.strokeStyle = COLORS.text; ctx.lineWidth = 1.2;
        const ya = Y(sr.v - sr.err), yb = Y(sr.v + sr.err);
        ctx.beginPath(); ctx.moveTo(x + bw / 2, ya); ctx.lineTo(x + bw / 2, yb);
        ctx.moveTo(x + bw / 2 - 4, ya); ctx.lineTo(x + bw / 2 + 4, ya);
        ctx.moveTo(x + bw / 2 - 4, yb); ctx.lineTo(x + bw / 2 + 4, yb); ctx.stroke();
      }
      const lblY = sr.v >= 0 ? Y(Math.min(vmax, sr.v + (sr.err || 0))) - 6 : Y(Math.max(vmin, sr.v - (sr.err || 0))) + 14;
      text(ctx, `${fmt(sr.v, 0)}`, x + bw / 2, lblY, { align: "center", size: 10.5, color: COLORS.text });
      text(ctx, sr.lbl, x + bw / 2, gy + gh + 16, { align: "center", size: 9.5, color: COLORS.dim, font: FONT.sans });
    });
    text(ctx, gr.name.toUpperCase(), x0 + (bw * 3 + 12) / 2, gy + gh + 34, { align: "center", size: 11, color: gr.color, weight: 600 });
  });
}

function trail(ctx, cx, cy, r, a0, a1, color) {
  ctx.strokeStyle = hexA(color, 0.55);
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(cx, cy, r, Math.min(a0, a1), Math.max(a0, a1));
  ctx.stroke();
}

function plane(ctx, x, y, ang, color) {
  ctx.save();
  ctx.translate(x, y); ctx.rotate(ang);
  ctx.fillStyle = color; ctx.shadowColor = color; ctx.shadowBlur = 12;
  ctx.beginPath();
  ctx.moveTo(0, -9); ctx.lineTo(2, -2); ctx.lineTo(9, 2); ctx.lineTo(2, 2); ctx.lineTo(1.5, 7); ctx.lineTo(4, 9);
  ctx.lineTo(-4, 9); ctx.lineTo(-1.5, 7); ctx.lineTo(-2, 2); ctx.lineTo(-9, 2); ctx.lineTo(-2, -2);
  ctx.closePath(); ctx.fill();
  ctx.restore();
}
