// node --test tests/
import assert from "node:assert/strict";
import { test } from "node:test";

import * as P from "../js/physics.js";

const close = (a, b, tol, msg) => assert.ok(Math.abs(a - b) <= tol, `${msg ?? ""} esperado ${b}, obtido ${a}`);

test("fator de Lorentz", () => {
  assert.equal(P.gamma(0), 1);
  close(P.gamma(0.6), 1.25, 1e-12);
  close(P.gamma(0.8), 5 / 3, 1e-12);
  close(P.betaFromGamma(P.gamma(0.99)), 0.99, 1e-12);
  assert.throws(() => P.gamma(1));
});

test("gêmeos: Próxima Centauri a 0,8c", () => {
  const r = P.twinsConstant(4.24, 0.8);
  close(r.earthYears, 10.6, 1e-9);
  close(r.shipYears, 6.36, 1e-9); // 10,6 / (5/3)
});

test("foguete a 1 g: valores clássicos", () => {
  // Próxima: ~ 3,6 anos de nave na ida (só ida). Ida e volta ≈ 7,1 anos de nave, ≈ 12 anos na Terra.
  const p = P.twinsRocket(4.24);
  close(p.shipYears, 7.1, 0.15, "Próxima τ");
  close(p.earthYears, 11.8, 0.2, "Próxima t");
  // Andrômeda (2,5 milhões de anos-luz): ~ 28 anos de nave só de ida, então ~ 57 ida e volta
  const a = P.twinsRocket(2.5e6);
  close(a.shipYears, 57, 1.5, "Andrômeda τ");
  assert.ok(a.earthYears > 5e6);
  assert.ok(a.maxBeta < 1);
});

test("linha de mundo do foguete fecha em casa e bate com os totais", () => {
  const pts = P.rocketWorldline(10, P.G_SURFACE, 800);
  const last = pts.at(-1);
  const tot = P.twinsRocket(10);
  close(last.x, 0, 1e-6);
  close(last.t, tot.earthYears, 1e-6);
  close(last.tau, tot.shipYears, 1e-9);
  const far = Math.max(...pts.map((p) => p.x));
  close(far, 10, 1e-3);
  // nunca mais rápido que a luz
  for (let i = 1; i < pts.length; i++) {
    const dx = Math.abs(pts[i].x - pts[i - 1].x);
    const dt = pts[i].t - pts[i - 1].t;
    assert.ok(dt > 0 && dx <= dt + 1e-9);
  }
});

test("múons de Frisch e Smith: a relatividade explica a medição", () => {
  const { heightM, topPerHour, measuredSeaLevel, expectedWithout } = P.FRISCH_SMITH;
  const r = P.muonSurvival(heightM, 0.9952);
  close(r.tLab * 1e6, 6.4, 0.05, "tempo de descida (μs)");
  const classical = topPerHour * r.classical;
  const rel = topPerHour * r.relativistic;
  assert.ok(classical < 40, `clássico ${classical}`); // ordem de grandeza dos 27 do artigo
  assert.ok(Math.abs(rel - measuredSeaLevel) / measuredSeaLevel < 0.1, `relativístico ${rel}`);
  assert.ok(expectedWithout < classical + 10);
});

test("Hafele–Keating: modelo simples reproduz o sinal e a ordem de grandeza", () => {
  const east = P.aroundTheWorld({ groundSpeed: 230, altitudeM: 9000, latitudeDeg: 35, hours: 41.2 });
  const west = P.aroundTheWorld({ groundSpeed: -230, altitudeM: 9000, latitudeDeg: 35, hours: 48.6 });
  assert.ok(east.totalNs < 0 && west.totalNs > 0);
  close(east.totalNs, P.HAFELE_KEATING.east.predicted, 25);
  close(west.totalNs, P.HAFELE_KEATING.west.predicted, 35);
  close(east.gravitationalNs, 144, 20);
});

test("GPS: +45,7 μs (geral) −7,2 μs (especial) = +38,5 μs por dia", () => {
  const g = P.orbitClock(P.GPS_ALTITUDE_M);
  close(g.generalPerDay * 1e6, 45.7, 0.15);
  close(g.specialPerDay * 1e6, -7.2, 0.1);
  close(g.netPerDay * 1e6, 38.5, 0.2);
  close(g.periodH, 11.97, 0.05); // meio dia sideral
  close(g.rangeErrorPerDayM / 1000, 11.5, 0.2);
});

test("órbita em que os efeitos se anulam: r = 1,5 R", () => {
  const z = P.orbitClock(P.ORBIT_BREAK_EVEN_M);
  close(z.netPerDay, 0, 1e-12);
  assert.ok(P.orbitClock(408_000).netPerDay < 0); // Estação Espacial: relógio atrasa
});

test("NIST 2010: 33 cm e uma vida de 79 anos ≈ 90 ns", () => {
  close(P.heightRate(0.33), 3.6e-17, 0.05e-17);
  close(P.heightAging(0.33, 79) * 1e9, 90, 3);
});

test("buraco negro: raio, relógios e planeta de Miller", () => {
  close(P.schwarzschildRadius(P.M_SUN), 2953, 2);
  close(P.staticClockRate(4 / 3), 0.5, 1e-12);
  assert.equal(P.staticClockRate(1), 0);
  close(P.orbitClockRate(3), Math.sqrt(0.5), 1e-12);
  close(P.MILLER_FACTOR, 61_362, 1);
  const r = P.radiusForSlowdown(P.MILLER_FACTOR);
  close(1 / P.staticClockRate(r), P.MILLER_FACTOR, 1);
  assert.ok(P.hoverAcceleration(P.M_SUN, 10) > P.hoverAcceleration(P.M_SUN, 100));
});

test("formatação em português", () => {
  assert.equal(P.fmtDuration(38.5e-6 * 1), "38,5 μs");
  assert.equal(P.fmtDuration(P.YEAR), "1 ano");
  assert.equal(P.fmtDuration(10.6 * P.YEAR), "10,6 anos");
  assert.equal(P.fmtDuration(90e-9), "90 ns");
  assert.equal(P.fmtDuration(7 * P.YEAR, 2), "7 anos");
  assert.equal(P.fmtSig(61362, 3), "61.400");
  assert.match(P.fmtSig(4.3e6 * 1e9), /× 10¹⁵/);
});
