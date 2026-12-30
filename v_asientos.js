'use strict';
/* v33: Mis asientos (Computación). Reparte a los niños en las computadoras que sirven, los turna y lo presenta en pantalla completa.
   Registro por clase en asientos/{fecha_slot}: { id, fecha, grupoId, eq: [{ c: nº de computadora, a: [alumnoId…] }], faltan: [alumnoId…], fallan: [nº…], visto, ts }.
   Los nombres y el historial solo se usan dentro de la app. */

/* ---------- computadoras ---------- */
const equiposTot = () => Math.max(1, Math.min(60, Number(S.cfg.equipos) || 20));
const equiposFallan = () => (S.cfg.fallan || []).filter(n => n <= equiposTot());
const equiposSirven = () => { const f = new Set(equiposFallan()); return Array.from({ length: equiposTot() }, (_, i) => i + 1).filter(n => !f.has(n)); };

/* ---------- nombre para la pantalla y niña / niño ---------- */
const NOM_F = new Set('abigail abril adela adelina adriana aida ailin aitana alejandra alexa alexandra alicia alison allison alma alondra amairani amanda amelia america amparo amy ana andrea angela angeles angelica angelina angie anahi antonia arantza araceli areli ariadna ariana arlet arlette ashley astrid aurora ayelen aylin azucena barbara beatriz belen berenice bertha betsy blanca brenda brianna briana brisa britany brittany camila candela carla carmen carolina catalina cecilia celeste celia clara claudia concepcion constanza cristal cristina cynthia dafne daira dana daniela danna dayana debora denisse denise diana dolores dulce edith elena elisa elizabeth eloisa elsa emilia emily emma erika esmeralda esperanza estefania estefany estela ester esther estrella eugenia eva evelin evelyn fabiola fatima fernanda flor frida gabriela gema genesis georgina giselle gloria graciela greta hannah heidi helena ileana iliana ingrid irene iris irma isabel isabela isabella isis itzel ivanna ivette ivonne ixchel jacqueline janet jaqueline jazmin jessica jimena joana johana josefina juana judith julia juliana julieta karen karina karla karol katherine katia kenia keyla kiara kimberly lauren laura leslie leticia lia liliana lilia lizbeth lizeth lluvia lorena lourdes lucero lucia luciana luna luz maite magdalena maia maria mariana maribel maricela marisol marlen marta martha mayra maya melanie melany melina melissa mercedes mia michelle miranda miriam monica monserrat montserrat nadia naomi natalia nathalia nayeli nicole nidia noelia noemi norma nora odette olivia paloma pamela paola patricia paula paulina perla pilar rachel raquel rebeca regina renata reyna rocio romina rosa rosario roxana rubi ruth sandra sara sarai sarahi scarlett selena sheila shirley silvia sofia soledad sonia susana tania teresa valentina valeria vanesa vanessa vania veronica victoria violeta virginia vivian wendy ximena xiomara xochitl yamileth yareli yaretzi yazmin yesenia yolanda yuridia zaira zoe zuri ma'.split(' '));
const NOM_M = new Set('aaron abel abraham adan adolfo adrian agustin alan alberto aldair aldo alejandro alex alexander alexis alfonso alfredo alonso alvaro amir andres angel anibal antonio ariel armando arturo axel benito benjamin bernardo brandon bruno bryan brayan carlos cesar christian christopher ciro cristian cristobal cristopher damian daniel dante dario david derek diego dilan dylan edgar eder edgardo edson eduardo edwin efrain elias eliseo emanuel emiliano emilio emmanuel enrique eric erick ernesto esteban evan ezequiel fabian fabricio felipe felix fernando fidel francisco franco gabriel gael gerardo gerson gilberto giovanni gonzalo gregorio guillermo gustavo hector heriberto hernan hugo humberto ian ignacio iker isaac isael isaias isidro ismael israel ivan jacobo jaime jair jairo javier jeremy jeronimo jesus joan joaquin joel johan jonas jonathan jordan jorge jose josue josafat juan julian julio kevin leonardo leonel lionel leon liam lorenzo lucas luca luciano luis manuel marcelo marco marcos mariano mario martin mateo matias matthew mauricio maximiliano maximo miguel misael moises nahum nestor nicolas noe noel octavio omar orlando oscar oswaldo osvaldo pablo pascual patricio pedro rafael ramiro ramon raul rene ricardo roberto rodolfo rodrigo rogelio roman ruben salvador samuel santiago santino saul sebastian sergio simon tadeo thiago tomas ulises uriel uziel valentin vicente victor vladimir yahir yael zaid'.split(' '));
const PARTICULA = /^(de|del|la|las|los|san|santa|y|e|da|dos|van|von|mac|mc)$/;
/* junta partículas con su palabra: DE LA CRUZ, DEL CARMEN */
function piezas(nombre) {
  const out = []; let pre = [];
  titulo(nombre).replace(/,/g, ' ').split(/\s+/).filter(Boolean).forEach(w => { if (PARTICULA.test(normTxt(w))) pre.push(w); else { out.push(pre.concat(w).join(' ')); pre = []; } });
  if (pre.length) out.push(pre.join(' ')); return out;
}
const llanoN = x => normTxt(x).replace(/\.$/, '');
const esNombre = x => { const n = llanoN(x); return NOM_F.has(n) || NOM_M.has(n); };
/* Tus listas pueden ir "PÉREZ LÓPEZ ANA" o "Ana Pérez López": se decide por grupo, según dónde aparecen nombres conocidos */
function nombrePrimero(gid) {
  let ini = 0, fin = 0; alumnosDe(gid).forEach(a => { const p = piezas(a.nombre); if (p.length < 3) return; if (esNombre(p[0])) ini++; if (esNombre(p[p.length - 1])) fin++; });
  return ini > fin;
}
const bonito = s => s.toLocaleLowerCase('es').split(' ').map((w, i) => (i && PARTICULA.test(normTxt(w)) ? w : w.charAt(0).toLocaleUpperCase('es') + w.slice(1))).join(' ');
function partesNombre(a, primero) {
  const coma = String(a.nombre).split(','); if (coma.length === 2 && coma[1].trim()) return { nom: piezas(coma[1]), ape: piezas(coma[0]) };
  const p = piezas(a.nombre); if (p.length < 2) return { nom: p, ape: [] };
  const k = p.length === 2 ? 1 : 2; return primero ? { nom: p.slice(0, p.length - k), ape: p.slice(p.length - k) } : { nom: p.slice(k), ape: p.slice(0, k) };
}
function sexoSug(a, primero) {
  const n = llanoN(partesNombre(a, primero).nom[0] || ''); if (!n) return null;
  if (NOM_F.has(n)) return 'f'; if (NOM_M.has(n)) return 'm';
  return /a$/.test(n) ? 'f' : /o$/.test(n) ? 'm' : null;
}
/* { id: { n: nombre completo, primero nombres; nom; ape; s: 'f'|'m'|null } }. Si él escribió otro nombre (corto), se usa ese */
function fichas(gid) {
  const pri = nombrePrimero(gid), F = {};
  alumnosDe(gid).forEach(a => {
    const p = partesNombre(a, pri), nom = a.corto || bonito(p.nom.join(' ')) || a.nombre, ape = a.corto ? '' : bonito(p.ape.join(' ')).replace(/^(De|Del|La|Los|Las) /, m => m.toLowerCase());
    F[a.id] = { nom, ape, n: (nom + ' ' + ape).trim(), s: a.sexo || sexoSug(a, pri) };
  });
  return F;
}

/* ---------- historial y turnos ---------- */
const parKey = (a, b) => (a < b ? a + '+' + b : b + '+' + a);
function historial(gid, key, fecha) {
  const H = { al: {}, par: {}, pc: {}, n: 0 }, de = id => (H.al[id] = H.al[id] || { solo: 0, eq: 0, falta: 0, racha: 0, ult: null, con: [], mixto: 0 });
  const rs = Object.values(S.asientos).filter(r => r.grupoId === gid && r.id !== key && r.fecha <= fecha && !(S.clases[r.id] && S.clases[r.id].estado === 'cancelada')).sort((a, b) => a.id.localeCompare(b.id));
  rs.forEach((r, i) => {
    H.n++; (r.faltan || []).forEach(id => { de(id).falta++; });
    r.eq.forEach(e => {
      const sx = new Set(e.a.map(id => S.alumnos[id] && S.alumnos[id].sexo).filter(Boolean));
      e.a.forEach(id => {
        const h = de(id); H.pc[id + '@' + e.c] = (H.pc[id + '@' + e.c] || 0) + 1 + (i === rs.length - 1 ? 2 : 0);
        if (e.a.length === 1) { h.solo++; h.racha = 0; h.ult = 'solo'; h.con = []; } else { h.eq++; h.racha++; h.ult = 'eq'; h.con = e.a.filter(x => x !== id); if (sx.size > 1) h.mixto++; }
      });
      e.a.forEach((x, k) => e.a.slice(k + 1).forEach(y => { const p = H.par[parKey(x, y)] = H.par[parKey(x, y)] || { n: 0, u: 0 }; p.n++; p.u = i + 1; }));
    });
  });
  return H;
}
const revuelve = l => { for (let i = l.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [l[i], l[j]] = [l[j], l[i]]; } return l; };
/* Costo de que alguien trabaje solo hoy: primero los que la última vez trabajaron en equipo y, entre ellos, los que llevan más clases así */
function costoSolo(h) { if (!h) return 0; return (h.ult === 'solo' ? 1000 : -20 * Math.min(h.racha, 10)) + 10 * h.solo / Math.max(1, h.solo + h.eq); }
function eligeSolos(ids, k, F, H) {
  const g = { f: [], m: [], x: [] }; revuelve(ids.slice()).forEach(id => g[F[id].s || 'x'].push(id));
  Object.values(g).forEach(l => l.sort((a, b) => costoSolo(H.al[a]) - costoSolo(H.al[b])));
  const suma = l => { const s = [0]; l.forEach((id, i) => s.push(s[i] + costoSolo(H.al[id]))); return s; }, sf = suma(g.f), sm = suma(g.m), sx = suma(g.x); let mejor = null;
  for (let a = 0; a <= Math.min(k, g.f.length); a++) for (let b = 0; b <= Math.min(k - a, g.m.length); b++) {
    const c = k - a - b; if (c > g.x.length) continue;
    const mixta = (g.f.length - a) % 2 && (g.m.length - b) % 2 && g.x.length === c, v = sf[a] + sm[b] + sx[c] + (mixta ? 500 : 0) + Math.random() * .01;
    if (!mejor || v < mejor.v) mejor = { v, l: g.f.slice(0, a).concat(g.m.slice(0, b), g.x.slice(0, c)) };
  }
  return new Set(mejor.l);
}
/* Mejora por intercambios: cambia dos de lugar mientras baje el costo */
function mejora(E, costo) {
  let cambio = true, vueltas = 0; const c = E.map(costo);
  while (cambio && vueltas++ < 40) {
    cambio = false;
    for (let i = 0; i < E.length; i++) for (let j = i + 1; j < E.length; j++) for (let x = 0; x < E[i].length; x++) for (let y = 0; y < E[j].length; y++) {
      const a = E[i][x], b = E[j][y]; E[i][x] = b; E[j][y] = a; const ci = costo(E[i]), cj = costo(E[j]);
      if (ci + cj < c[i] + c[j] - 1e-6) { c[i] = ci; c[j] = cj; cambio = true; } else { E[i][x] = a; E[j][y] = b; }
    }
  }
  return c.reduce((s, x) => s + x, 0);
}
function costoEquipo(F, H) {
  return e => { let s = 0; for (let i = 0; i < e.length; i++) for (let j = i + 1; j < e.length; j++) {
    const a = e[i], b = e[j], p = H.par[parKey(a, b)];
    if (F[a].s && F[b].s && F[a].s !== F[b].s) s += 1000 + 40 * (((H.al[a] || {}).mixto || 0) + ((H.al[b] || {}).mixto || 0));
    else if (!F[a].s !== !F[b].s) s += 5;
    if (p) s += 20 * p.n + 60 / (H.n - p.u + 1);
  } return s; };
}
/* Reparte a los presentes en las computadoras que sirven. Con menos de 2 niños por computadora: unos solos y otros en pareja. */
function reparte(ids, pcs, F, H) {
  const n = ids.length, m = Math.min(pcs.length, n); if (!m) return [];
  const base = Math.floor(n / m), extra = n % m; let equipos;
  if (base === 1) {
    const solos = extra ? eligeSolos(ids, m - extra, F, H) : new Set(ids), resto = ids.filter(id => !solos.has(id)), costo = costoEquipo(F, H); let mejor = null;
    for (let t = 0; resto.length && t < 12; t++) {
      const l = revuelve(resto.slice()).sort((a, b) => (F[a].s || 'n').localeCompare(F[b].s || 'n')), E = []; for (let i = 0; i < l.length; i += 2) E.push([l[i], l[i + 1]]);
      const v = mejora(E, costo); if (!mejor || v < mejor.v) mejor = { v, E };
    }
    equipos = Array.from(solos).map(id => [id]).concat(mejor ? mejor.E : []);
  } else {
    const costo = costoEquipo(F, H); let mejor = null;
    for (let t = 0; t < 20; t++) {
      const l = revuelve(ids.slice()).sort((a, b) => (F[a].s || 'n').localeCompare(F[b].s || 'n')), E = [], tam = revuelve(Array.from({ length: m }, (_, i) => base + (i < extra ? 1 : 0))); let p = 0;
      for (let i = 0; i < m; i++) { const k = tam[i]; E.push(l.slice(p, p + k)); p += k; }
      const v = mejora(E, costo); if (!mejor || v < mejor.v) mejor = { v, E };
    }
    equipos = mejor.E;
  }
  // cada equipo a una computadora que sus niños hayan usado poco
  const libres = revuelve(pcs.slice()), uso = (e, c) => e.reduce((s, id) => s + (H.pc[id + '@' + c] || 0), 0) / e.length, sel = libres.slice(0, m); let mov = true, v = 0;
  while (mov && v++ < 40) { mov = false; for (let i = 0; i < m; i++) for (let j = i + 1; j < m; j++) if (uso(equipos[i], sel[j]) + uso(equipos[j], sel[i]) < uso(equipos[i], sel[i]) + uso(equipos[j], sel[j]) - 1e-6) { [sel[i], sel[j]] = [sel[j], sel[i]]; mov = true; } }
  return equipos.map((a, i) => ({ c: sel[i], a })).sort((a, b) => a.c - b.c);
}
/* Si ya se presentó, solo se mueve a los afectados: quien no tiene lugar va a una computadora libre o con un compañero que esté solo */
function acomoda(eq, ids, pcs, F, H) {
  const hay = new Set(ids), sirve = new Set(pcs), con = new Set(), E = eq.filter(e => sirve.has(e.c)).map(e => ({ c: e.c, a: e.a.filter(id => hay.has(id)) })).filter(e => e.a.length), costo = costoEquipo(F, H);
  E.forEach(e => e.a.forEach(id => con.add(id)));
  ids.filter(id => !con.has(id)).forEach(id => {
    const usadas = new Set(E.map(e => e.c)), libre = pcs.filter(c => !usadas.has(c));
    if (libre.length) { E.push({ c: libre[0], a: [id] }); return; }
    const min = Math.min(...E.map(e => e.a.length)), e = E.filter(x => x.a.length === min).sort((x, y) => costo(x.a.concat(id)) - costo(y.a.concat(id)))[0]; if (e) e.a.push(id);
  });
  return E.sort((a, b) => a.c - b.c);
}

/* ---------- guardar el reparto de una clase ---------- */
const asClase = key => clasesDelDia(key.slice(0, 10)).find(c => c.key === key);
const asFirma = (gid, pcs) => alumnosDe(gid).map(a => a.id).join() + '#' + pcs.join();
function asCalcula(key, modo) {
  const c = asClase(key); if (!c) return null;
  const gid = gEf(c), ant = S.asientos[key] && S.asientos[key].grupoId === gid ? S.asientos[key] : null, faltan = ((ant && ant.faltan) || []).filter(id => S.alumnos[id]), F = fichas(gid), pcs = equiposSirven();
  const ids = alumnosDe(gid).map(a => a.id).filter(id => faltan.indexOf(id) < 0), H = historial(gid, key, c.fecha), fija = ant && ant.visto && modo !== 'nuevo';
  const r = { id: key, fecha: c.fecha, grupoId: gid, eq: fija ? acomoda(ant.eq, ids, pcs, F, H) : reparte(ids, pcs, F, H), faltan, fallan: equiposFallan(), firma: asFirma(gid, pcs), visto: !!fija, ts: Date.now() };
  save('asientos', key, r); return r;
}
function asRevisar(gid) { return alumnosDe(gid).filter(a => !a.sexo); }
ACT.asientos = (el, key) => {
  const c = asClase(key); if (!c) return; const gid = gEf(c), r = S.asientos[key];
  S.ui.asK = key; S.ui.asSel = S.ui.asRev = S.ui.asSx = S.ui.asNm = null; if (S.view !== 'asientos') S.ui.asDe = S.view;
  if (alumnosDe(gid).length && c.fecha >= hoy() && !asRevisar(gid).length && (!r || r.grupoId !== gid || r.firma !== asFirma(gid, equiposSirven()))) asCalcula(key);
  ir('asientos');
};
ACT.asVolver = () => ir(S.ui.asDe || 'hoy');
ACT.asOtra = () => { S.ui.asSel = null; asCalcula(S.ui.asK, 'nuevo'); render(); toast('Lugares nuevos', 'ok'); };
ACT.asFalta = (el, id) => {
  const k = S.ui.asK, r = cl(S.asientos[k]); if (!r) return; const i = r.faltan.indexOf(id); if (i >= 0) r.faltan.splice(i, 1); else r.faltan.push(id);
  S.ui.asSel = null; save('asientos', k, r); asCalcula(k); render();
};
const asRehace = () => { S.ui.asSel = null; if (S.ui.asK && S.asientos[S.ui.asK]) asCalcula(S.ui.asK); render(); };
ACT.asPc = (el, n) => { n = Number(n); cfgSet(c => { const f = new Set(c.fallan || []); if (f.has(n)) f.delete(n); else f.add(n); c.fallan = Array.from(f).sort((a, b) => a - b); }); asRehace(); };
ACT.asTot = (el, d) => { cfgSet(c => { c.equipos = Math.max(1, Math.min(60, equiposTot() + Number(d))); c.fallan = (c.fallan || []).filter(n => n <= c.equipos); }); asRehace(); };
/* tocar a un niño y luego a otro los cambia de lugar */
ACT.asNino = (el, id) => {
  const s = S.ui.asSel; if (!s || s === id) { S.ui.asSel = s === id ? null : id; render(); return; }
  const r = cl(S.asientos[S.ui.asK]); r.eq.forEach(e => { e.a = e.a.map(x => (x === s ? id : x === id ? s : x)); }); r.ts = Date.now(); S.ui.asSel = null; save('asientos', r.id, r); render();
};
/* niña / niño y nombre en pantalla: se revisa una vez por grupo */
ACT.asRev = () => { S.ui.asRev = true; render(); };
ACT.asSexo = (el, id, s) => { S.ui.asSx = S.ui.asSx || {}; S.ui.asSx[id] = s; const f = el.parentNode; f.querySelectorAll('button').forEach(b => b.classList.toggle('on', b === el)); asCuentaRev(); };
INP.asNom = (el, id) => { S.ui.asNm = S.ui.asNm || {}; S.ui.asNm[id] = el.value; };
function asCuentaRev() { const n = document.querySelectorAll('.asr').length - document.querySelectorAll('.asr .on').length, b = $('#asfaltan'); if (b) b.textContent = n ? 'Faltan ' + n + ' por marcar' : ''; }
ACT.asRevOk = () => {
  const gid = gEf(asClase(S.ui.asK)), F = fichas(gid), sx = S.ui.asSx || {}, sin = alumnosDe(gid).filter(a => !(sx[a.id] || F[a.id].s)).length;
  if (sin) { toast('Falta marcar niña o niño en ' + sin, 'bad'); return; }
  alumnosDe(gid).forEach(a0 => { const a = cl(a0), i = document.getElementById('asn-' + a.id), v = i ? titulo(i.value) : '', s = sx[a.id] || F[a.id].s; if (v && v !== F[a.id].n) a.corto = v; else if (!v) delete a.corto; if (a.sexo !== s || a.corto !== a0.corto) { a.sexo = s; save('alumnos', a.id, a); } });
  S.ui.asRev = S.ui.asSx = S.ui.asNm = null; const c = asClase(S.ui.asK); if (c.fecha >= hoy()) asCalcula(S.ui.asK); render(); window.scrollTo(0, 0);
};
function asRevHTML(gid) {
  const F = fichas(gid), sx = S.ui.asSx || {};
  return '<div class="card"><h3>Revisa a tu grupo</h3><p class="muted" style="margin:0 0 6px">Solo se hace una vez. Corrige lo que no esté bien: si es niña o niño, y cómo quieres que salga su nombre en la pantalla.</p>' +
    alumnosDe(gid).map(a => { const s = sx[a.id] || F[a.id].s, b = (v, t) => '<button class="' + (s === v ? 'on' : '') + '" data-act="asSexo|' + a.id + '|' + v + '">' + t + '</button>'; return '<div class="asr"><div class="small muted">' + a.num + '. ' + esc(a.nombre) + '</div><input id="asn-' + a.id + '" value="' + esc((S.ui.asNm || {})[a.id] ?? F[a.id].n) + '" aria-label="Nombre en pantalla" maxlength="60" data-inp="asNom|' + a.id + '"><div class="seg">' + b('f', 'Niña') + b('m', 'Niño') + '</div></div>'; }).join('') +
    '<div class="row" style="margin-top:14px"><button class="btn pri big" data-act="asRevOk">Guardar y acomodar</button><span class="small muted" id="asfaltan"></span></div></div>';
}

VIEWS.asientos = function () {
  const key = S.ui.asK, c = key && asClase(key); if (!c) return '<div class="card empty">Abre «Mis asientos» desde una clase de Computación.</div>';
  const gid = gEf(c), al = alumnosDe(gid), r = S.asientos[key], F = fichas(gid), nom = id => esc((F[id] || { n: 'Ya no está en el grupo' }).n);
  let h = '<div class="row sp" style="margin-bottom:12px"><div><h2>Mis asientos · ' + gNombre(gid) + '</h2><div class="muted">' + fmtLargo(c.fecha) + (c.ini ? ' · ' + hhmm(c.ini) : '') + '</div></div><button class="btn" data-act="asVolver">‹ Volver</button></div>';
  if (!al.length) return h + '<div class="card empty">Este grupo todavía no tiene alumnos. Agrégalos en Grupos.</div>';
  if (S.ui.asRev || (!r && asRevisar(gid).length) || (c.fecha >= hoy() && asRevisar(gid).length)) return h + asRevHTML(gid);
  if (!r || r.grupoId !== gid) return h + '<div class="card empty">En esta clase no se acomodaron lugares.</div>';
  const pasada = c.fecha < hoy(), solos = r.eq.filter(e => e.a.length === 1).length, eqs = r.eq.length - solos, tot = equiposTot(), mal = new Set(equiposFallan()), falta = new Set(r.faltan), sirven = tot - mal.size;
  h += '<div class="card"><div class="row" style="gap:22px"><div class="kpi"><b>' + solos + '</b><span>trabajan solos</span></div><div class="kpi"><b>' + eqs + '</b><span>equipos</span></div><div class="kpi"><b>' + (al.length - falta.size) + '</b><span>niños hoy</span></div></div>' +
    (r.eq.length ? '<div class="row" style="margin-top:14px"><button class="btn pri big" data-act="asMostrar">▶ Mostrar a los niños</button>' + (pasada ? '' : '<button class="btn" data-act="asOtra">Acomodar de nuevo</button>') + '</div>' : '<div class="note warn" style="margin-top:10px">' + (sirven ? 'No hay niños presentes.' : 'No hay ninguna computadora que sirva.') + '</div>') + '</div>';
  if (!pasada) {
    h += '<div class="card"><h3>¿Faltó alguien?</h3><div class="muted small" style="margin-bottom:8px">Toca a quien no vino.</div><div class="aschips">' + al.map(a => '<button class="' + (falta.has(a.id) ? 'no' : '') + '" aria-pressed="' + falta.has(a.id) + '" data-act="asFalta|' + a.id + '">' + nom(a.id) + '</button>').join('') + '</div></div>' +
      '<div class="card"><div class="row sp"><h3 style="margin:0">Computadoras: sirven ' + sirven + ' de ' + tot + '</h3><div class="row" style="gap:6px"><button class="btn sm" data-act="asTot|-1" aria-label="Quitar una computadora">−</button><button class="btn sm" data-act="asTot|1" aria-label="Agregar una computadora">+</button></div></div><div class="muted small" style="margin:6px 0 8px">Toca la que está fallando. Se queda marcada para las siguientes clases hasta que la vuelvas a tocar.</div><div class="aschips pcs">' +
      Array.from({ length: tot }, (_, i) => i + 1).map(n => '<button class="' + (mal.has(n) ? 'no' : '') + '" aria-pressed="' + mal.has(n) + '" data-act="asPc|' + n + '">' + n + '</button>').join('') + '</div>' + (r.visto ? '<div class="small muted" style="margin-top:8px">Ya presentaste los lugares: si cambias algo, solo se mueven los niños afectados.</div>' : '') + '</div>';
  }
  h += '<div class="card"><h3>Lugares</h3>' + (pasada ? '' : '<div class="muted small" style="margin-bottom:8px">' + (S.ui.asSel ? 'Ahora toca con quién cambia de lugar <b>' + nom(S.ui.asSel) + '</b>.' : 'Para cambiar a dos niños de lugar, toca a uno y luego al otro.') + '</div>') +
    '<div class="aslug">' + r.eq.map(e => '<div class="asl' + (e.a.length > 1 ? ' eq' : '') + '"><span class="num">' + e.c + '</span><div>' + e.a.map(id => pasada ? '<span class="nn">' + nom(id) + '</span>' : '<button class="nn' + (S.ui.asSel === id ? ' sel' : '') + '" data-act="asNino|' + id + '">' + nom(id) + '</button>').join('') + '</div></div>').join('') + '</div></div>';
  const H = historial(gid, null, '9999'), z = { solo: 0, eq: 0, falta: 0, ult: null, con: [] };
  h += '<details class="card"><summary><b>Registro de turnos</b> · ' + H.n + (H.n === 1 ? ' clase' : ' clases') + '</summary><div class="scroll" style="margin-top:8px"><table><tr><th>Alumno</th><th class="n">Solo</th><th class="n">En equipo</th><th class="n">Faltas</th><th>La última vez</th></tr>' +
    al.map(a => { const x = H.al[a.id] || z; return '<tr><td>' + nom(a.id) + '</td><td class="n">' + x.solo + '</td><td class="n">' + x.eq + '</td><td class="n">' + x.falta + '</td><td>' + (x.ult === 'solo' ? (F[a.id].s === 'f' ? 'Sola' : 'Solo') : x.ult ? 'Con ' + x.con.map(nom).join(' y ') : '—') + '</td></tr>'; }).join('') +
    '</table></div><div class="small muted" style="margin-top:8px">Trabajan solos primero los que la última vez estuvieron en equipo y, entre ellos, los que llevan más clases así.</div></details>';
  return h + '<button class="btn" data-act="asRev">Corregir nombres, niña o niño</button>';
};

/* ---------- presentación para los niños (pantalla completa) ---------- */
/* Personajes: cada niño tiene siempre el mismo (sale de su id). Todos comparten tono de piel; cambian peinado, ropa y accesorios. */
const PELO = ['#3a241c', '#54301f', '#241a1a', '#6b3f24'], ROPA = ['#ff5d73', '#2f9bff', '#ffb81c', '#22b573', '#9a5cf5', '#ff7a2f'];
const hashId = id => { let h = 7; for (const c of String(id)) h = Math.imul(h ^ c.charCodeAt(0), 0x01000193); h = Math.imul(h ^ (h >>> 15), 0x85ebca6b); h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35); return (h ^ (h >>> 16)) >>> 0; };
const CAPA = 'M48 92C42 44 66 20 100 20s58 24 52 72c-6-18-14-28-24-34-14 10-44 14-60 8-10 6-16 14-20 26z';
const PEINA = {
  f: [
    (h, c) => ['<path d="M50 78C18 70 6 98 18 130c4 12 18 12 22 0 3-14 6-22 14-30zM150 78c32-8 44 20 32 52-4 12-18 12-22 0-3-14-6-22-14-30z" fill="' + h + '"/>', '<path d="' + CAPA + '" fill="' + h + '"/><g fill="' + c + '"><path d="M46 78l-20-13v24zM46 78l14-17 5 24zM154 78l20-13v24zM154 78l-14-17-5 24z"/><circle cx="46" cy="77" r="6"/><circle cx="154" cy="77" r="6"/></g>'],
    (h, c) => ['<path d="M44 90C36 36 66 14 100 14s64 22 56 76c0 34 6 56 10 74-20 8-40 4-46-4H80c-6 8-26 12-46 4 4-18 10-40 10-74z" fill="' + h + '"/>', '<path d="M50 88c0-38 22-54 50-54s50 16 50 54c-12-4-30-18-38-34-10 18-38 32-62 34z" fill="' + h + '"/><path d="M50 60C60 32 80 22 100 22s40 10 50 38" fill="none" stroke="' + c + '" stroke-width="10" stroke-linecap="round"/><g fill="#fff"><circle cx="137" cy="30" r="7"/><circle cx="150" cy="37" r="7"/><circle cx="135" cy="44" r="7"/><circle cx="148" cy="50" r="7"/></g><circle cx="142" cy="40" r="6" fill="#ffc928"/>'],
    (h, c) => ['<path d="M42 96C36 40 64 16 100 16s64 24 58 80c0 22-4 38-12 46-10-2-14-6-14-14H68c0 8-4 12-14 14-8-8-12-24-12-46z" fill="' + h + '"/>', '<path d="M49 92c-4-42 18-62 51-62s55 20 51 62c-4-8-6-13-9-16-28 8-56 8-84 0-3 3-5 8-9 16z" fill="' + h + '"/><path d="M136 44l5 9 10 1-7 8 2 10-10-4-9 5 1-11-8-7 11-2z" fill="' + c + '"/>'],
    (h, c) => ['<circle cx="52" cy="32" r="22" fill="' + h + '"/><circle cx="148" cy="32" r="22" fill="' + h + '"/>', '<path d="' + CAPA + '" fill="' + h + '"/><path d="M62 48c-2-8 0-12 6-16M138 48c2-8 0-12-6-16" stroke="' + c + '" stroke-width="8" stroke-linecap="round" fill="none"/>'],
    (h, c) => ['<path d="M138 46c40-14 60 24 42 54 10 22-6 44-20 40-14-6-8-22-4-34-8-18-12-36-18-60z" fill="' + h + '"/>', '<path d="M49 94C40 46 64 20 102 20s58 26 50 72c-6-16-12-26-20-34-20 16-56 18-83 36z" fill="' + h + '"/><circle cx="148" cy="50" r="10" fill="' + c + '"/><circle cx="148" cy="50" r="4" fill="#fff" opacity=".6"/>']
  ],
  m: [
    h => ['', '<path d="M50 90c-8-26-4-46 6-56l4 10 9-22 8 14 13-22 9 16 14-17 6 19 15-10 1 17 12-3c9 14 9 34 3 54-6-14-10-22-16-28-24 8-48 8-68 0-8 6-12 14-16 28z" fill="' + h + '"/>'],
    h => ['', '<path d="M50 90C42 44 62 20 102 18c34-2 56 22 48 72-5-14-9-24-16-30-26 2-48-4-60-16-6 14-16 26-24 46z" fill="' + h + '"/>'],
    h => ['', '<g fill="' + h + '">' + [[52, 70], [56, 50], [70, 36], [86, 27], [104, 25], [122, 30], [137, 41], [146, 56], [149, 73], [78, 48], [98, 44], [118, 48]].map(q => '<circle cx="' + q[0] + '" cy="' + q[1] + '" r="15"/>').join('') + '</g>'],
    (h, c) => ['', '<path d="M50 96c-5-18-3-32 2-40h96c5 8 7 22 2 40-4-10-6-16-9-20H59c-3 4-5 10-9 20z" fill="' + h + '"/><path d="M47 68C46 34 70 16 100 16s54 18 53 52z" fill="' + c + '"/><path d="M45 65h98c22 0 36 6 41 14-34 5-96 5-139-2z" fill="' + c + '"/><path d="M45 71c44 7 105 8 139 8-34 5-96 5-139-2z" opacity=".22"/><circle cx="100" cy="16" r="6" fill="#fff"/><path d="M100 32l4 8 9 1-7 6 2 9-8-4-8 4 2-9-7-6 9-1z" fill="#fff"/>'],
    (h, c) => ['', '<path d="M50 90c-4-44 18-66 50-66s54 22 50 66c-4-12-8-20-14-26-20-4-30-2-36 2-10-6-24-6-36-2-6 6-10 14-14 26z" fill="' + h + '"/><path d="M48 92C42 44 66 11 100 11s58 33 52 81" fill="none" stroke="#33415c" stroke-width="9"/><rect x="35" y="80" width="20" height="36" rx="9" fill="' + c + '"/><rect x="145" y="80" width="20" height="36" rx="9" fill="' + c + '"/>']
  ]
};
const PLAYERA = ['<path d="M100 176l5 10 11 1-8 8 2 11-10-5-10 5 2-11-8-8 11-1z" fill="#fff"/>', '<path d="M52 196h96M50 210h100" stroke="#fff" stroke-width="7" opacity=".75"/>', '<path d="M100 206c-22-14-14-30-3-26 2 1 3 3 3 5 0-2 1-4 3-5 11-4 19 12-3 26z" fill="#fff"/>', '<path d="M106 174l-18 20h11l-5 17 20-23h-12z" fill="#fff"/>'];
function ninoSVG(id) {
  const s = (SHOW.F[id] || {}).s === 'f' ? 'f' : 'm', h = hashId(id), pelo = PELO[h % 4], ropa = ROPA[(h >>> 3) % 6], acc = ROPA[((h >>> 3) + 2 + (h >>> 7) % 3) % 6], pz = PEINA[s][(h >>> 5) % 5](pelo, acc), piel = '#f0b88d';
  return '<svg class="nino" viewBox="0 0 200 220" aria-hidden="true">' + pz[0] +
    '<g class="brazo"><path d="M144 188c24-6 34-28 32-52" fill="none" stroke="' + piel + '" stroke-width="17" stroke-linecap="round"/><path d="M140 190c14-2 22-10 27-20" fill="none" stroke="' + ropa + '" stroke-width="25" stroke-linecap="round"/><circle cx="176" cy="130" r="13" fill="' + piel + '"/><path d="M168 122l-5-12M175 119l0-14M183 121l5-12M187 130l9-6" stroke="' + piel + '" stroke-width="7" stroke-linecap="round"/></g>' +
    '<path d="M44 222c-2-46 18-66 56-66s58 20 56 66z" fill="' + ropa + '"/>' + PLAYERA[(h >>> 9) % 4] + '<path d="M86 136h28v20c0 16-28 16-28 0z" fill="#dc9c71"/><circle cx="52" cy="98" r="11" fill="' + piel + '"/><circle cx="148" cy="98" r="11" fill="' + piel + '"/>' +
    '<path d="M51 84c0-34 20-52 49-52s49 18 49 52c0 37-21 61-49 61s-49-24-49-61z" fill="' + piel + '"/><ellipse cx="68" cy="115" rx="9" ry="6" fill="#ff7f7f" opacity=".5"/><ellipse cx="132" cy="115" rx="9" ry="6" fill="#ff7f7f" opacity=".5"/>' +
    '<g class="ojos"><ellipse cx="80" cy="98" rx="8" ry="10.500" fill="#2a1c1a"/><ellipse cx="120" cy="98" rx="8" ry="10.500" fill="#2a1c1a"/><circle cx="83" cy="94" r="3.400" fill="#fff"/><circle cx="123" cy="94" r="3.400" fill="#fff"/><circle cx="77.500" cy="102.500" r="1.700" fill="#fff"/><circle cx="117.500" cy="102.500" r="1.700" fill="#fff"/></g>' +
    (s === 'f' ? '<path d="M71 92l-6-4M129 92l6-4" stroke="#2a1c1a" stroke-width="3" stroke-linecap="round"/>' : '') + '<path d="M71 82q9-6 17-1M112 81q8-5 17 1" fill="none" stroke="' + pelo + '" stroke-width="4" stroke-linecap="round"/><path d="M97 109q3 4 6 0" fill="none" stroke="#c9825a" stroke-width="3" stroke-linecap="round"/>' +
    '<path d="M83 119q17 5 34 0-2 19-17 19t-17-19z" fill="#8c2a35"/><path d="M85 120q15 4 30 0l-1.500 5q-13.500 3-27 0z" fill="#fff"/><path d="M91 133q9-6 18 0-4 5-9 5t-9-5z" fill="#ff7f8a"/>' + pz[1] + '</svg>';
}
const compuSVG = n => '<svg class="compu" viewBox="0 0 240 220" role="img" aria-label="Computadora ' + n + '"><path d="M100 158h40l8 34H92z" fill="#b9c4d6"/><rect x="76" y="188" width="88" height="12" rx="6" fill="#dfe6f1"/><rect x="8" y="8" width="224" height="156" rx="20" fill="#26324d"/><rect x="21" y="21" width="198" height="130" rx="11" fill="#fff"/><rect x="21" y="21" width="198" height="34" rx="11" fill="#ffc928"/><path d="M21 44h198v11H21z" fill="#ffc928"/><text x="120" y="46" text-anchor="middle" font-size="20" font-weight="800" fill="#26324d">COMPUTADORA</text><text class="nume" x="120" y="137" text-anchor="middle" font-size="88" font-weight="900" fill="#e8336d">' + n + '</text><rect x="42" y="203" width="156" height="15" rx="6" fill="#f3f6fb"/><path d="M52 210h136" stroke="#9fb0c9" stroke-width="4" stroke-dasharray="9 5"/></svg>';
const CIELO = [['#1795e0', '#8fe0ff'], ['#7a4be0', '#d9b8ff'], ['#f26a2e', '#ffd98a'], ['#0fa388', '#a9f2d2'], ['#e0438b', '#ffc4dc']], TARJ = ['#ff5d73', '#2f9bff', '#f59a00', '#1ca865', '#9a5cf5', '#f0641e'];
const papel = () => { let h = ''; for (let i = 0; i < 14; i++) h += '<svg viewBox="0 0 100 86" style="--d:' + (i % 5) * -.5 + 's" aria-hidden="true"><path fill-rule="evenodd" fill="' + TARJ[i % 6] + '" d="M0 0h100v66l-10 12-10-12-10 12-10-12-10 12-10-12-10 12-10-12-10 12-10-12z M50 16l7 13 14 2-10 10 2 14-13-7-13 7 2-14-10-10 14-2z M16 16a6 6 0 100 12 6 6 0 000-12z M84 16a6 6 0 100 12 6 6 0 000-12z M14 44l7 7-7 7-7-7z M86 44l7 7-7 7-7-7z"/></svg>'; return h; };
const SHOW = { i: -1, auto: null, lock: null, eq: [], F: {}, gid: null };
const frase = e => (e.a.length > 1 ? '¡Trabajan en equipo!' : (SHOW.F[e.a[0]] || {}).s === 'f' ? '¡Trabaja sola!' : '¡Trabaja solo!');
function confeti() {
  const c = $('.shcf'); if (!c) return; let h = ''; for (let k = 0; k < 44; k++) h += '<i style="left:' + Math.round(Math.random() * 100) + '%;background:' + TARJ[k % 6] + ';--x:' + Math.round(Math.random() * 160 - 80) + 'px;--g:' + Math.round(Math.random() * 900 - 450) + 'deg;animation-delay:' + (Math.random() * .5).toFixed(2) + 's;animation-duration:' + (1.8 + Math.random() * 1.4).toFixed(2) + 's' + (k % 3 ? '' : ';border-radius:50%') + '"></i>';
  c.innerHTML = h;
}
function showPinta() {
  const o = $('#show'); if (!o) return; const n = SHOW.eq.length, i = SHOW.i, nm = id => { const f = SHOW.F[id] || { nom: '', ape: '' }; return esc(f.nom) + (f.ape ? ' <small>' + esc(f.ape) + '</small>' : ''); }, q = CIELO[(i + CIELO.length) % CIELO.length]; let m;
  if (!$('.shm', o)) o.innerHTML = '<div class="shbg"><div class="rayos"></div><i class="nube n1"></i><i class="nube n2"></i><i class="nube n3"></i><svg class="lomas" viewBox="0 0 1200 220" preserveAspectRatio="none"><path d="M0 120c200-110 420-90 640 0s400 60 560-20v120H0z" fill="#58c26a"/><path d="M0 170c220-70 460-40 700 0s380 10 500-20v70H0z" fill="#3aa655"/></svg></div><div class="papel">' + papel() + '</div><div class="shcf"></div><div class="shm" data-act="shMov|1"></div><div class="shb"></div>';
  o.style.setProperty('--c1', q[0]); o.style.setProperty('--c2', q[1]);
  if (i < 0) m = '<div class="sh0"><div class="sht">Computación · ' + gNombre(SHOW.gid) + '</div><h1>¿Dónde me toca hoy?</h1><div class="shfila">' + SHOW.eq.map(e => e.a[0]).slice(0, 5).map((id, k) => '<div style="--k:' + k + '">' + ninoSVG(id) + '</div>').join('') + '</div></div>';
  else if (i < n) {
    const e = SHOW.eq[i], kid = (id, k) => '<div class="shn" style="--k:' + k + '">' + ninoSVG(id) + '<b>' + nm(id) + '</b></div>', pc = '<div class="shc" style="--k:2">' + compuSVG(e.c) + '</div>', g = e.a.map(kid);
    m = '<div class="sh1 ' + (e.a.length > 1 ? 'eq' : 'so') + ' k' + Math.min(3, e.a.length) + '"><div class="shf">' + frase(e) + '</div><div class="shp">' + g[0] + pc + g.slice(1).join('') + '</div></div>';
  } else m = '<div class="sh2"><h1>¡Busca tu lugar!</h1><div class="shg">' + SHOW.eq.map((e, k) => '<div style="--t:' + TARJ[k % 6] + ';--k:' + k + '"><b>' + e.c + '</b><div>' + e.a.map(id => '<span>' + ninoSVG(id) + '<i>' + nm(id) + '</i></span>').join('') + '</div></div>').join('') + '</div></div>';
  $('.shm', o).innerHTML = m; if (i >= 0) confeti();
  $('.shb', o).innerHTML = '<button data-act="shMov|-1"' + (i < 0 ? ' disabled' : '') + ' aria-label="Anterior">‹</button><span>' + (i < 0 ? n + ' lugares' : i < n ? (i + 1) + ' de ' + n : 'Todos') + '</span><button data-act="shMov|1"' + (i >= n ? ' disabled' : '') + ' aria-label="Siguiente">›</button><button data-act="shAuto">' + (SHOW.auto ? 'Pausar' : 'Automático') + '</button><button data-act="shTodos">Ver todos</button><button data-act="shCerrar">Cerrar</button>';
}
function showIr(i) { SHOW.i = Math.max(-1, Math.min(SHOW.eq.length, i)); if (SHOW.i >= SHOW.eq.length) showPara(); showPinta(); }
function showPara() { clearInterval(SHOW.auto); SHOW.auto = null; }
ACT.asMostrar = () => {
  const r = S.asientos[S.ui.asK]; if (!r || !r.eq.length) return;
  if (!r.visto) { const d = cl(r); d.visto = true; save('asientos', d.id, d); }
  Object.assign(SHOW, { i: -1, eq: cl(r.eq), F: fichas(r.grupoId), gid: r.grupoId }); let o = $('#show'); if (!o) { o = document.createElement('div'); o.id = 'show'; document.body.appendChild(o); }
  document.body.style.overflow = 'hidden'; showPinta();
  try { const p = o.requestFullscreen && o.requestFullscreen(); if (p && p.catch) p.catch(() => { }); } catch (e) { }
  try { if (navigator.wakeLock) navigator.wakeLock.request('screen').then(l => { if ($('#show')) SHOW.lock = l; else l.release(); }).catch(() => { }); } catch (e) { }
};
ACT.shMov = (el, d) => { showPara(); showIr(SHOW.i + Number(d)); };
ACT.shTodos = () => { showPara(); showIr(SHOW.eq.length); };
ACT.shAuto = () => { if (SHOW.auto) { showPara(); showPinta(); return; } if (SHOW.i >= SHOW.eq.length) SHOW.i = -1; SHOW.auto = setInterval(() => showIr(SHOW.i + 1), 5000); showIr(SHOW.i + 1); };
ACT.shCerrar = () => {
  showPara(); const o = $('#show'); if (o) o.remove(); document.body.style.overflow = ''; if (SHOW.lock) { SHOW.lock.release().catch(() => { }); SHOW.lock = null; }
  if (document.fullscreenElement) document.exitFullscreen().catch(() => { }); render();
};
document.addEventListener('keydown', e => {
  if (!$('#show')) return; const k = e.key;
  if (k === 'ArrowRight' || k === ' ' || k === 'Enter' || k === 'PageDown') { e.preventDefault(); ACT.shMov(null, 1); } else if (k === 'ArrowLeft' || k === 'PageUp') { e.preventDefault(); ACT.shMov(null, -1); } else if (k === 'Escape') ACT.shCerrar();
});
