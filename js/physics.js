// Física do Laboratório do Tempo.
// Funções puras, sem dependência do navegador (testadas com `node --test`).
// Unidades SI, salvo indicação.

export const C = 299_792_458;            // velocidade da luz (m/s)
export const G = 6.674_30e-11;           // constante gravitacional
export const GM_EARTH = 3.986_004_418e14; // parâmetro gravitacional da Terra (m³/s²)
export const R_EARTH = 6_371_000;         // raio médio da Terra (m)
export const G_SURFACE = 9.806_65;        // gravidade padrão (m/s²)
export const OMEGA_EARTH = 7.292_115e-5;  // rotação da Terra (rad/s)
export const M_SUN = 1.988_47e30;         // massa do Sol (kg)
export const MINUTE = 60;
export const HOUR = 3600;
export const DAY = 86_400;
export const YEAR = 365.25 * DAY;         // ano juliano
export const LIGHT_YEAR = C * YEAR;       // m

// ---------------------------------------------------------------- relatividade especial

/** Fator de Lorentz γ = 1/√(1−β²), com β = v/c. */
export function gamma(beta) {
  if (beta < 0 || beta >= 1) throw new RangeError("β precisa estar em [0, 1)");
  return 1 / Math.sqrt(1 - beta * beta);
}

/** β a partir de γ. */
export function betaFromGamma(g) {
  return Math.sqrt(1 - 1 / (g * g));
}

/**
 * Paradoxo dos gêmeos, velocidade constante e meia-volta instantânea.
 * Devolve os tempos em anos para quem ficou (Terra) e para quem viajou (nave).
 */
export function twinsConstant(distanceLy, beta) {
  const earth = (2 * distanceLy) / beta;
  const g = gamma(beta);
  return { earthYears: earth, shipYears: earth / g, gamma: g, beta };
}

/**
 * Foguete relativístico com aceleração própria constante a:
 * acelera até a metade do caminho e freia na outra metade; depois faz o mesmo na volta.
 * d em anos-luz, a em m/s². Tempos de ida e volta em anos.
 */
export function twinsRocket(distanceLy, a = G_SURFACE) {
  const half = (distanceLy * LIGHT_YEAR) / 2;
  const tauQuarter = (C / a) * Math.acosh(1 + (a * half) / (C * C)); // tempo próprio de 1/4 da viagem
  const tQuarter = (C / a) * Math.sinh((a * tauQuarter) / C);          // tempo na Terra de 1/4
  const maxBeta = Math.tanh((a * tauQuarter) / C);
  return {
    earthYears: (4 * tQuarter) / YEAR,
    shipYears: (4 * tauQuarter) / YEAR,
    maxBeta,
    maxGamma: Math.cosh((a * tauQuarter) / C),
  };
}

/**
 * Trajetória do foguete 1 g para desenhar o diagrama de espaço-tempo.
 * Devolve pontos {t, x, tau} (anos, anos-luz, anos) ao longo da ida e volta.
 */
export function rocketWorldline(distanceLy, a = G_SURFACE, n = 400) {
  const { shipYears } = twinsRocket(distanceLy, a);
  const tauQ = (shipYears * YEAR) / 4;
  const k = a / C;
  const pts = [];
  // um quarto: x(τ) = (c²/a)(cosh(kτ)−1), t(τ) = (c/a) sinh(kτ)
  const quarter = (tau) => ({
    t: (C / a) * Math.sinh(k * tau),
    x: ((C * C) / a) * (Math.cosh(k * tau) - 1),
  });
  const q = quarter(tauQ);
  for (let i = 0; i <= n; i++) {
    const tau = (4 * tauQ * i) / n;
    const leg = Math.floor(tau / tauQ);
    const s = tau - Math.min(leg, 3) * tauQ;
    let t, x;
    if (leg === 0) ({ t, x } = quarter(s));
    else if (leg === 1) { const p = quarter(tauQ - s); t = 2 * q.t - p.t; x = 2 * q.x - p.x; }
    else if (leg === 2) { const p = quarter(s); t = 2 * q.t + p.t; x = 2 * q.x - p.x; }
    else { const p = quarter(Math.max(0, tauQ - s)); t = 4 * q.t - p.t; x = p.x; }
    pts.push({ t: t / YEAR, x: x / LIGHT_YEAR, tau: tau / YEAR });
  }
  return pts;
}

// ---------------------------------------------------------------- múons (Frisch & Smith, 1963)

export const MUON_LIFETIME = 2.196_981e-6; // vida média própria do múon (s)

/**
 * Fração de múons que sobrevivem a uma descida de `heightM` metros a β·c.
 * Devolve a previsão clássica (sem dilatação) e a relativística.
 */
export function muonSurvival(heightM, beta, tau0 = MUON_LIFETIME) {
  const tLab = heightM / (beta * C);
  const g = gamma(beta);
  const tProper = tLab / g;
  return {
    tLab,
    tProper,
    gamma: g,
    classical: Math.exp(-tLab / tau0),
    relativistic: Math.exp(-tProper / tau0),
  };
}

/** Dados publicados por Frisch e Smith (Am. J. Phys. 31, 342, 1963). */
export const FRISCH_SMITH = {
  heightM: 1907,          // Mt. Washington → Cambridge (MA)
  topPerHour: 563,        // múons/h selecionados no alto da montanha
  expectedWithout: 27,    // previstos ao nível do mar sem dilatação do tempo
  measuredSeaLevel: 412,  // medidos ao nível do mar
  dilationMeasured: 8.8,  // fator de dilatação observado (±0,8)
  betaRange: [0.995, 0.9954],
};

// ---------------------------------------------------------------- Hafele–Keating (1971)

/** Resultados publicados em Science 177, 166–170 (1972), em nanossegundos. */
export const HAFELE_KEATING = {
  east: { gravitational: 144, kinematic: -184, predicted: -40, predictedErr: 23, measured: -59, measuredErr: 10, hoursInFlight: 41.2 },
  west: { gravitational: 179, kinematic: 96, predicted: 275, predictedErr: 21, measured: 273, measuredErr: 7, hoursInFlight: 48.6 },
};

/**
 * Modelo simplificado da volta ao mundo de avião, relativo a um relógio no solo.
 * groundSpeed > 0 para leste. Devolve ns ganhos (positivo = adianta).
 *
 * cinemático: −(2·ωR·cosφ·v + v²)/(2c²)·t   (no referencial inercial centrado na Terra)
 * gravitacional: +g·h/c²·t
 */
export function aroundTheWorld({ groundSpeed, altitudeM, latitudeDeg, hours }) {
  const t = hours * HOUR;
  const u = OMEGA_EARTH * R_EARTH * Math.cos((latitudeDeg * Math.PI) / 180);
  const kinematic = (-(2 * u * groundSpeed + groundSpeed * groundSpeed) / (2 * C * C)) * t;
  const gravitational = ((G_SURFACE * altitudeM) / (C * C)) * t;
  return {
    kinematicNs: kinematic * 1e9,
    gravitationalNs: gravitational * 1e9,
    totalNs: (kinematic + gravitational) * 1e9,
  };
}

// ---------------------------------------------------------------- GPS e órbitas

/**
 * Atraso/adiantamento diário de um relógio em órbita circular, comparado a um relógio
 * no solo (desprezando a rotação da Terra). Resultados em segundos por dia.
 */
export function orbitClock(altitudeM) {
  const r = R_EARTH + altitudeM;
  const v = Math.sqrt(GM_EARTH / r);
  const special = (-(v * v) / (2 * C * C)) * DAY;
  const general = ((GM_EARTH / (C * C)) * (1 / R_EARTH - 1 / r)) * DAY;
  const net = special + general;
  return {
    radiusM: r,
    speed: v,
    periodH: (2 * Math.PI * r) / v / HOUR,
    specialPerDay: special,
    generalPerDay: general,
    netPerDay: net,
    rangeErrorPerDayM: net * C, // erro de distância acumulado por dia sem correção
  };
}

/** Altitude em que os dois efeitos se anulam (r = 1,5·R). */
export const ORBIT_BREAK_EVEN_M = 0.5 * R_EARTH;

export const GPS_ALTITUDE_M = 20_200_000;

// ---------------------------------------------------------------- relógios na Terra (NIST 2010)

/** Diferença relativa de ritmo entre dois relógios separados por Δh metros (g·Δh/c²). */
export function heightRate(dhM, g = G_SURFACE) {
  return (g * dhM) / (C * C);
}

/** Quanto tempo a mais passa para quem está Δh metros mais alto, ao longo de `years` anos (s). */
export function heightAging(dhM, years) {
  return heightRate(dhM) * years * YEAR;
}

/** Diferença relativa para uma velocidade v pequena (v²/2c²). */
export function speedRate(v) {
  return (v * v) / (2 * C * C);
}

// ---------------------------------------------------------------- buracos negros (Schwarzschild)

export function schwarzschildRadius(massKg) {
  return (2 * G * massKg) / (C * C);
}

/** dτ/dt para um observador parado em r (r em unidades de r_s, r > 1). */
export function staticClockRate(rOverRs) {
  if (rOverRs <= 1) return 0;
  return Math.sqrt(1 - 1 / rOverRs);
}

/** dτ/dt para órbita circular em r (válido para r > 1,5 r_s). */
export function orbitClockRate(rOverRs) {
  if (rOverRs <= 1.5) return 0;
  return Math.sqrt(1 - 1.5 / rOverRs);
}

/** Aceleração própria (m/s²) necessária para ficar parado em r. */
export function hoverAcceleration(massKg, rOverRs) {
  const rs = schwarzschildRadius(massKg);
  const r = rOverRs * rs;
  if (rOverRs <= 1) return Infinity;
  return (G * massKg) / (r * r * Math.sqrt(1 - 1 / rOverRs));
}

/** r/r_s em que um relógio parado anda `factor` vezes mais devagar que um relógio distante. */
export function radiusForSlowdown(factor) {
  if (factor <= 1) return Infinity;
  return 1 / (1 - 1 / (factor * factor));
}

/** Planeta de Miller (Interestelar): 1 hora lá = 7 anos na Terra. */
export const MILLER_FACTOR = (7 * YEAR) / HOUR;

export const BLACK_HOLES = {
  sun: { name: "Sol (se virasse buraco negro)", solarMasses: 1 },
  sgrA: { name: "Sagitário A* (centro da Via Láctea)", solarMasses: 4.3e6 },
  gargantua: { name: "Gargântua (Interestelar)", solarMasses: 1e8 },
  m87: { name: "M87* (primeira foto, 2019)", solarMasses: 6.5e9 },
};

// ---------------------------------------------------------------- formatação (pt-BR)

const nf = (d) => new Intl.NumberFormat("pt-BR", { maximumFractionDigits: d, minimumFractionDigits: 0 });

export function fmt(n, digits = 2) {
  if (!Number.isFinite(n)) return "∞";
  return nf(digits).format(n);
}

/** Número com algarismos significativos, em notação científica quando muito grande ou pequeno. */
export function fmtSig(n, sig = 3) {
  if (!Number.isFinite(n)) return "∞";
  if (n === 0) return "0";
  const abs = Math.abs(n);
  if (abs >= 1e7 || abs < 1e-3) {
    const exp = Math.floor(Math.log10(abs));
    const mant = n / 10 ** exp;
    return `${nf(sig - 1).format(Number(mant.toFixed(sig - 1)))} × 10${superscript(exp)}`;
  }
  const rounded = Number(n.toPrecision(sig));
  const digits = Math.max(0, sig - 1 - Math.floor(Math.log10(Math.abs(rounded))));
  return nf(digits).format(rounded);
}

function superscript(n) {
  const map = { "-": "⁻", 0: "⁰", 1: "¹", 2: "²", 3: "³", 4: "⁴", 5: "⁵", 6: "⁶", 7: "⁷", 8: "⁸", 9: "⁹" };
  return String(n).split("").map((c) => map[c]).join("");
}

/** Duração legível a partir de segundos ("4,2 anos", "38 μs", "3 h 12 min"). */
export function fmtDuration(seconds, sig = 3) {
  const s = Math.abs(seconds);
  const sign = seconds < 0 ? "−" : "";
  if (!Number.isFinite(s)) return "∞";
  if (s === 0) return "0 s";
  const units = [
    [1e9 * YEAR, "bilhões de anos"],
    [1e6 * YEAR, "milhões de anos"],
    [1e3 * YEAR, "mil anos"],
    [YEAR, "anos", "ano"],
    [DAY, "dias", "dia"],
    [HOUR, "h"],
    [MINUTE, "min"],
    [1, "s"],
    [1e-3, "ms"],
    [1e-6, "μs"],
    [1e-9, "ns"],
    [1e-12, "ps"],
    [1e-15, "fs"],
  ];
  for (const [size, plural, singular] of units) {
    if (s >= size * 0.9995 || size === 1e-15) {
      const v = s / size;
      const label = singular && Math.abs(v - 1) < 1e-9 ? singular : plural;
      return `${sign}${fmtSig(v, sig)} ${label}`;
    }
  }
  return `${sign}${fmtSig(s, sig)} s`;
}
