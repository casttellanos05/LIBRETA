'use strict';
/* Hoy (dar clases por tomadas), Preparar (siguiente día de clases) y vista semana/mes */

const ESTADO_TXT = { impartida: 'Tomada', cancelada: 'Cancelada', cambiada: 'Cambiada de grupo', pendiente: 'Por registrar' };
const ESTADO_CLS = { impartida: 'ok', cancelada: 'bad', cambiada: 'warn', pendiente: 'acc' };
const gNombre = id => (S.grupos[id] ? S.grupos[id].grado + '.º ' + S.grupos[id].letra : id);

/* Al dar la clase por tomada solo se preguntan dos cosas: cómo me fue (campo animo, 1-5) y si se repite. */
const CARAS = ['Muy mal', 'Mal', 'Regular', 'Bien', 'Excelente'];
const bitId = c => c.fecha + '_' + gEf(c) + '_' + c.materia;
function bitacoraHTML(c) {
  const id = bitId(c), b = S.bitacora[id] || {};
  return '<div class="pregs"><div class="preg"><b>¿Qué tal me fue?</b><div class="caras">' + ANIMOS.map((a, i) => '<button data-act="bit|' + id + '|animo|' + (i + 1) + '" class="' + (b.animo === i + 1 ? 'on' : '') + '" aria-pressed="' + (b.animo === i + 1) + '"><span>' + a + '</span><small>' + CARAS[i] + '</small></button>').join('') + '</div></div>' +
    (c.tipo === 'eval' ? '' : '<div class="preg"><b>¿Se repite esta clase?</b><div class="dos"><button data-act="bitrep|' + id + '|0" class="' + (!b.repetir ? 'on' : '') + '" aria-pressed="' + !b.repetir + '">No, avanzar</button><button data-act="bitrep|' + id + '|1" class="' + (b.repetir ? 'on' : '') + '" aria-pressed="' + !!b.repetir + '">Sí, repetirla</button></div></div>') + '</div>';
}
function bitBase(id, c) {
  const [fecha, gid, mat] = id.split('_');
  return cl(S.bitacora[id]) || { id, fecha, grupoId: gid, materia: mat, sesion: mat === 'ingles' ? null : null };
}
ACT.bit = (el, id, campo, val) => {
  const b = bitBase(id); b[campo] = (campo === 'plan') ? (b.plan === val ? null : val) : (b[campo] === Number(val) ? null : Number(val));
  b.ts = Date.now(); save('bitacora', id, b); markMetricas(); render();
};
ACT.bitrep = (el, id, v) => { const b = bitBase(id); b.repetir = v === '1'; b.ts = Date.now(); save('bitacora', id, b); render(); };
function diaFormHTML(f) {
  const pend = clasesDelDia(f).filter(c => c.estado === 'pendiente' && String(c.slotId).indexOf('x') !== 0).length;
  return '<div class="card note warn"><div class="row"><label class="f">Motivo<select id="dmot"><option value="escuela">La escuela canceló (no se cobra)</option><option value="maestro">Yo cancelé</option><option value="otro">Otro</option></select></label><label class="row small"><input type="checkbox" id="drep"> Reponer las clases</label></div><label class="f" style="margin-top:8px">Cancelado por:<input id="dnota" placeholder="Escribe el motivo (ej. suspensión de clases, evento escolar…)" maxlength="140"></label><div class="row" style="margin-top:8px"><button class="btn danger" data-act="diaOk">Cancelar las ' + pend + ' clases del ' + fmtLargo(f).toLowerCase() + '</button><button class="btn ghost" data-act="diaX">Volver</button></div></div>';
}
function extraFormHTML() {
  return '<div class="card"><div class="row"><label class="f">Grupo<select id="xg">' + ordenGrupos().map(g => '<option value="' + g.id + '">' + gNombre(g.id) + '</option>').join('') + '</select></label><label class="f">Materia<select id="xm"><option value="ingles">Inglés</option><option value="compu">Computación</option></select></label><label class="f">Hora (opcional)<input type="time" id="xi"></label><button class="btn pri" data-act="extraOk" style="align-self:flex-end">Agregar</button><button class="btn ghost" data-act="extraForm" style="align-self:flex-end">Cerrar</button></div></div>';
}

/* Franja de color de la materia: es lo primero que se ve en cada clase (color + símbolo + nombre). */
const MAT_ICO = { ingles: '<path d="M4 5h16v11H10l-4 4v-4H4z"/><path d="M8 9h8M8 12h5"/>', compu: '<rect x="3" y="4" width="18" height="12" rx="1.5"/><path d="M9 20h6M12 16v4"/>' };
const matIco = m => '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + MAT_ICO[m] + '</svg>';
const bandaHTML = c => '<div class="banda"><div class="tab">' + matIco(c.materia) + '<b>' + MAT_NOMBRE[c.materia] + '</b></div><span>' + (c.ini ? hhmm(c.ini) + (c.fin ? ' – ' + hhmm(c.fin) : '') + (c.extra ? ' + ' + c.extra : '') : 'Extra' + (c.cambio ? ' · cambio' : c.repone ? ' · reposición' : '')) + '</span></div>';

function claseCard(c, f) {
  const gid = gEf(c), esFut = f > hoy(), e = c.estado, mov = e === 'cancelada' && c.motivo === 'cambio';
  let plan = '';
  {
    const mat = c.materia, dado = esDada(c);
    if (dado && c.tipo === 'eval') {
      plan = '<div class="ctema">Clase de evaluación · ' + esc(S.cfg.periodos[(c.periodo || 1) - 1]) + '</div>' + '<div style="margin-top:6px"><button class="btn sm" data-act="irNotas|' + gid + '|' + mat + '|' + (c.periodo || 1) + '">Capturar calificaciones →</button></div>';
    } else {
      let si = claseSig(c);
      if (dado && c.claseN) { const nv = c.nivel || si.nivel; si = Object.assign({}, si, { ev: null, nivel: nv, n: c.claseN, doc: claseN(mat, nv, c.claseN), fin: false }); }
      plan = '<div class="ctema">' + esc(tituloSig(si)) + '</div><div class="small muted">Nivel ' + si.nivel + ' · ' + esc(nomNivel(mat, si.nivel)) + '</div>' +
        '<details class="ver"><summary>Ver la clase</summary><div class="verc">' + planHTML(gid, mat, si) + '</div></details>';
    }
  }
  let acc = '';
  if (e === 'pendiente') {
    if (S.ui.cancel === c.key) {
      acc = '<div class="note warn" style="margin-top:10px"><div class="row"><label class="f">Motivo<select id="mot">' +
        '<option value="escuela">La escuela canceló (no se cobra)</option><option value="maestro">Yo la cancelé</option><option value="otro">Otro motivo</option></select></label>' +
        '<label class="row small"><input type="checkbox" id="rep"> Hay que reponerla</label></div><label class="f" style="margin-top:8px">Cancelado por:<input id="cnota" placeholder="Escribe el motivo (ej. junta de consejo técnico, lluvia…)" maxlength="140"></label><div class="row" style="margin-top:8px"><button class="btn danger" data-act="cancelok|' + c.key + '">Cancelar esta clase</button><button class="btn ghost" data-act="cancelx">Volver</button></div></div>';
    } else if (S.ui.mover === c.key) {
      const mOpts = ['ingles', 'compu'].map(m => '<option value="' + m + '"' + (m === c.materia ? ' selected' : '') + '>' + MAT_NOMBRE[m] + '</option>').join('');
      const orig = c.intercambio || { grupoId: c.grupoId, materia: c.materia };
      acc = '<div class="note warn" style="margin-top:10px"><b>Cambiar esta clase por otra</b><div class="small muted" style="margin:2px 0 8px">La clase nueva toma este mismo lugar del horario (' + DIAS[dow(c.fecha)] + ' ' + hhmm(c.ini) + ') solo en esta semana. Se cobra hasta que la des por dada.' + (c.intercambio ? ' Ahora está: ' + gNombre(c.grupoId) + ' ' + MAT_NOMBRE[c.materia] + ' (antes: ' + gNombre(orig.grupoId) + ' ' + MAT_NOMBRE[orig.materia] + ').' : '') + '</div>' +
        '<div class="row"><label class="f">Cambiar por…<select id="mm" data-chg="movMat">' + mOpts + '</select></label><label class="f">Grupo<select id="mg">' + movGrupoOpts(c.materia, c) + '</select></label></div>' +
        (c.intercambio ? '' : '<label class="row small" style="margin-top:8px"><input type="checkbox" id="mrep" checked> Hay que reponerle su clase a ' + gNombre(c.grupoId) + ' (' + MAT_NOMBRE[c.materia] + ')</label>') +
        '<div class="row" style="margin-top:8px"><button class="btn pri" data-act="intok|' + c.key + '">Confirmar cambio</button><button class="btn ghost" data-act="cancelx">Volver</button></div></div>';
    } else if (S.ui.hoyEval === c.key) {
      const sug = Number(S.ui.evalPer && S.ui.evalPer[c.key]) || periodoSug(gid, c.materia);
      acc = '<div class="note" style="margin-top:10px"><b>Poner esta clase como clase de evaluación</b><div class="small muted" style="margin:2px 0 8px">Solo esta clase (' + gNombre(gid) + ' · ' + MAT_NOMBRE[c.materia] + ', ' + DIAS[dow(c.fecha)].toLowerCase() + ' ' + pd(c.fecha).getDate() + '): se dedica a evaluar y el programa de este grupo no avanza. Después captura las calificaciones en Evaluaciones.</div>' +
        '<div class="row"><label class="f">Trimestre que se evalúa<select data-chg="evalPerC|' + c.key + '">' + S.cfg.periodos.map((p, i) => '<option value="' + (i + 1) + '"' + (sug === i + 1 ? ' selected' : '') + '>' + esc(p) + '</option>').join('') + '</select></label></div>' +
        '<div class="row" style="margin-top:8px"><button class="btn pri" data-act="evalPon|' + c.key + '">Poner como evaluación</button><button class="btn ghost" data-act="cancelx">Volver</button></div></div>';
    } else if (S.ui.swap === c.key && !esFut) {
      const opts = ordenGrupos().filter(x => x.id !== c.grupoId && (x.materias || ['ingles']).indexOf(c.materia) >= 0).map(x => '<option value="' + x.id + '">' + gNombre(x.id) + '</option>').join('');
      acc = '<div class="note warn" style="margin-top:10px"><div class="row"><label class="f">Se la di a<select id="gsw">' + opts + '</select></label>' +
        '<label class="row small"><input type="checkbox" id="rep" checked> Hay que reponerle su clase a ' + gNombre(c.grupoId) + '</label></div><div class="small muted" style="margin-top:4px">La clase cuenta para el grupo al que se la diste (avance y cobro).</div><div class="row" style="margin-top:8px"><button class="btn pri" data-act="cambiook|' + c.key + '">Confirmar cambio</button><button class="btn ghost" data-act="cancelx">Volver</button></div></div>';
    } else {
      const deHorario = String(c.slotId).indexOf('x') !== 0, b = (a, t) => '<button class="btn sm" data-act="' + a + '|' + c.key + '">' + t + '</button>';
      acc = (esFut ? '' : '<button class="btn ok big" data-act="marcar|' + c.key + '">✓ Clase tomada</button>') +
        '<details class="mas"' + (S.view === 'semana' ? ' open' : '') + '><summary>Cancelar o cambiar</summary><div class="opcs">' + b('cancelar', 'Cancelar clase') + (deHorario ? b('mover', 'Cambiar por otra') : b('deshacer', 'Quitar')) + (c.intercambio ? b('intDesh', 'Deshacer intercambio') : '') + (esFut ? '' : b('cambiar', 'Se la di a otro grupo')) + (c.evalPer ? b('evalQuita', 'Quitar evaluación') : b('evalHoy', 'Clase de evaluación')) + '</div></details>';
    }
  } else {
    const extra = mov ? ' · ' + (c.cambioA ? 'ahora: ' + gNombre(c.cambioA.grupoId) + ', ' + DIAS[dow(c.cambioA.fecha)].toLowerCase() + ' ' + pd(c.cambioA.fecha).getDate() + (c.cambioA.ini ? ' a las ' + hhmm(c.cambioA.ini) : '') : 'cambiada') : e === 'cancelada' ? ' · Cancelado por: ' + (c.nota || ({ escuela: 'la escuela', maestro: 'yo', otro: 'otro motivo' }[c.motivo] || '')) + (c.reponer && !c.repuesta ? ' · por reponer' : '') :
      e === 'cambiada' ? ' · se la di a ' + gNombre(c.grupoReal) : '';
    acc = '<div class="row sp" style="margin-top:10px"><span class="small muted">' + esc(extra.replace(/^ · /, '')) + '</span><button class="btn sm ghost" data-act="deshacer|' + c.key + '">Deshacer</button></div>';
  }
  const bit = (esDada(c) && !esFut) ? bitacoraHTML(c) : '';
  const est = mov ? ['warn', 'Clase cambiada'] : e !== 'pendiente' ? [ESTADO_CLS[e], ESTADO_TXT[e]] : f < hoy() ? ['warn', 'Sin registrar'] : null;
  return '<div class="cls m-' + c.materia + ' e-' + e + (mov ? ' mov' : '') + '">' + bandaHTML(c) + '<div class="cbody"><div class="row sp" style="flex-wrap:nowrap;align-items:flex-start"><span class="gtitle">' + gNombre(c.grupoId) + '</span>' + (est ? '<span class="badge ' + est[0] + '">' + est[1] + '</span>' : '') + '</div>' +
    (c.intercambio ? '<div class="small muted">Intercambiada (antes: ' + gNombre(c.intercambio.grupoId) + ' ' + MAT_NOMBRE[c.intercambio.materia] + ')</div>' : '') +
    ((e === 'pendiente' || esDada(c)) ? plan : '') + (c.materia === 'compu' && (e === 'pendiente' || esDada(c)) && (f >= hoy() || S.asientos[c.key]) ? '<button class="btn asbtn" data-act="asientos|' + c.key + '">Mis asientos</button>' : '') + bit + acc + '</div></div>';
}

/* Siguiente clase del plan; si esta clase se marcó como evaluación, es de evaluación y no avanza el plan. */
/* Para una clase futura se cuentan las que ese grupo aún tiene pendientes de hoy a esa fecha (se suponen dadas). */
function claseSig(c) {
  const gid = gEf(c), t = hoy(); let si = sigClase(gid, c.materia), faltan = 0;
  if (c.fecha > t) for (let d = t; d <= c.fecha; d = addD(d, 1)) faltan += clasesDelDia(d).filter(x => x.estado === 'pendiente' && !x.evalPer && x.grupoId === gid && x.materia === c.materia && cmpClase(x, c) < 0).length;
  if (faltan) { const n = si.n + faltan - (si.ev ? 1 : 0); si = Object.assign({}, si, { ev: null, n, doc: claseN(c.materia, si.nivel, n), fin: n > si.total }); }
  return c.evalPer ? Object.assign({}, si, { ev: { periodo: c.evalPer, desde: c.fecha } }) : si;
}
function claseBase(c) {
  const o = { fecha: c.fecha, slotId: c.slotId, grupoId: c.grupoId, materia: c.materia, ini: c.ini || '', fin: c.fin || '', extra: c.extra || '', repone: c.repone || null };
  if (c.intercambio) { o.intercambio = c.intercambio; o.repKey = c.repKey || null; }
  if (c.evalPer) o.evalPer = c.evalPer;
  return o;
}
function recDeKey(key) { return clasesDelDia(S.fecha).find(x => x.key === key); }
function datosAvance(gid, mat) {
  const ev = evalActiva(gid, mat), si = sigClase(gid, mat);
  return ev ? { tipo: 'eval', periodo: ev.periodo, nivel: si.nivel, sesion: null, claseN: null } : { tipo: 'clase', nivel: si.nivel, claseN: si.n, sesion: si.pos };
}
function cierraEval(gid, mat) { const g = cl(S.grupos[gid]); if (g && g.evalFase && g.evalFase[mat]) { delete g.evalFase[mat]; save('grupos', gid, g); } }
ACT.marcar = (el, key) => {
  const c = recDeKey(key); if (!c) return;
  const av = c.evalPer ? { tipo: 'eval', periodo: c.evalPer, nivel: sigClase(c.grupoId, c.materia).nivel, sesion: null, claseN: null } : datosAvance(c.grupoId, c.materia);
  const d = Object.assign(claseBase(c), av, { estado: 'impartida', tarifa: S.cfg.tarifa || 0, pagan: pagan(c.grupoId) || null, ts: Date.now() });
  save('clases', key, d);
  if (av.tipo === 'eval') { if (!c.evalPer) cierraEval(c.grupoId, c.materia); toast('Evaluación registrada. Captura las calificaciones en Evaluaciones.', 'ok'); }
  render();
};
ACT.irNotas = (el, gid, mat, per) => { S.ui.n = Object.assign(S.ui.n || {}, { g: gid, m: mat, p: Number(per) }); ir('notas'); };
ACT.evalIniciar = (el, gid, mat) => {
  const g = cl(S.grupos[gid]); g.evalFase = g.evalFase || {}; g.evalFase[mat] = { periodo: Number(S.ui.evalPer && S.ui.evalPer[gid + mat]) || periodoSug(gid, mat), desde: hoy() };
  save('grupos', gid, g); S.ui.evalForm = null; S.ui.hoyEval = null; toast(gNombre(gid) + ': su siguiente clase de ' + MAT_NOMBRE[mat] + ' será de evaluación', 'ok'); render();
};
ACT.evalCancelar = (el, gid, mat) => { cierraEval(gid, mat); S.ui.evalForm = null; S.ui.hoyEval = null; render(); };
ACT.evalHoy = (el, key) => { S.ui.hoyEval = key; S.ui.cancel = S.ui.swap = S.ui.mover = null; if (S.ui.evalPer) delete S.ui.evalPer[key]; render(); };
CHG.evalPerC = (el, key) => { S.ui.evalPer = S.ui.evalPer || {}; S.ui.evalPer[key] = el.value; };
/* La clase de evaluación es solo de esta clase: se marca en su registro y no toca el avance del grupo. */
ACT.evalPon = (el, key) => {
  const c = recDeKey(key); if (!c) return;
  const per = Number(S.ui.evalPer && S.ui.evalPer[key]) || periodoSug(gEf(c), c.materia);
  const r = S.clases[key] ? cl(S.clases[key]) : Object.assign(claseBase(c), { estado: 'pendiente' });
  r.evalPer = per; r.ts = Date.now(); save('clases', key, r);
  S.ui.hoyEval = null; toast('Esta clase será de evaluación (' + S.cfg.periodos[per - 1] + '). El programa no avanza.', 'ok'); render();
};
ACT.evalQuita = (el, key) => {
  const r0 = S.clases[key]; if (!r0) return; const r = cl(r0); delete r.evalPer;
  if (!r.intercambio && String(r.slotId).indexOf('x') !== 0 && (r.estado || 'pendiente') === 'pendiente') del('clases', key); else save('clases', key, r);
  S.ui.hoyEval = null; render();
};
ACT.evalForm = (el, gid, mat) => { S.ui.evalForm = (S.ui.evalForm === gid + '|' + mat) ? null : gid + '|' + mat; render(); };
CHG.evalPer = (el, gid, mat) => { S.ui.evalPer = S.ui.evalPer || {}; S.ui.evalPer[gid + mat] = el.value; };
ACT.cancelar = (el, key) => { S.ui.cancel = key; S.ui.swap = null; S.ui.mover = null; S.ui.hoyEval = null; render(); };
ACT.cambiar = (el, key) => { S.ui.swap = key; S.ui.cancel = null; S.ui.mover = null; S.ui.hoyEval = null; render(); };
ACT.mover = (el, key) => { S.ui.mover = key; S.ui.cancel = null; S.ui.swap = null; S.ui.hoyEval = null; render(); };
ACT.cancelx = () => { S.ui.cancel = null; S.ui.swap = null; S.ui.mover = null; S.ui.hoyEval = null; render(); };
/* Cambiar una clase por otra (materia y grupo): la nueva toma el mismo lugar del horario, solo en esa semana. */
function movGrupoOpts(mat, c) {
  return ordenGrupos().filter(x => matsDe(x.id).indexOf(mat) >= 0 && !(x.id === c.grupoId && mat === c.materia)).map(x => '<option value="' + x.id + '">' + gNombre(x.id) + '</option>').join('');
}
CHG.movMat = el => { const c = S.ui.mover && recDeKey(S.ui.mover); const g = $('#mg'); if (c && g) g.innerHTML = movGrupoOpts(el.value, c); };
ACT.intok = (el, key) => {
  const c = recDeKey(key); if (!c) return;
  const mat = $('#mm').value, gr = $('#mg').value;
  if (!gr) { toast('No hay otro grupo con esa materia', 'bad'); return; }
  const orig = c.intercambio || { grupoId: c.grupoId, materia: c.materia };
  let repKey = c.repKey || null;
  const chk = $('#mrep');
  if (!c.intercambio && chk && chk.checked) {
    const slotId = 'xo' + Date.now().toString(36); repKey = c.fecha + '_' + slotId;
    save('clases', repKey, { fecha: c.fecha, slotId, grupoId: c.grupoId, materia: c.materia, ini: '', fin: '', extra: '', estado: 'cancelada', motivo: 'otro', reponer: true, repuesta: false, oculta: true, ts: Date.now() });
  }
  save('clases', key, { fecha: c.fecha, slotId: c.slotId, grupoId: gr, materia: mat, ini: c.ini || '', fin: c.fin || '', extra: c.extra || '', estado: 'pendiente', intercambio: orig, repKey, ts: Date.now() });
  S.ui.mover = null; toast('Listo: ' + MAT_NOMBRE[mat] + ' con ' + gNombre(gr) + ' en este horario, solo esta semana.', 'ok'); render();
};
ACT.intDesh = (el, key) => {
  const r = S.clases[key]; if (!r) return;
  if (r.repKey && S.clases[r.repKey]) { if (S.clases[r.repKey].repuesta) { toast('Ya agendaste la reposición del otro grupo: quítala primero', 'bad'); return; } del('clases', r.repKey); }
  del('clases', key); toast('La clase regresó a como estaba en tu horario', 'ok'); render();
};
ACT.cancelok = (el, key) => {
  const c = recDeKey(key); if (!c) return;
  const nota = $('#cnota').value.trim(); if (!nota) { toast('Escribe por qué se cancela (Cancelado por:)', 'bad'); $('#cnota').focus(); return; }
  const d = Object.assign(claseBase(c), { estado: 'cancelada', motivo: $('#mot').value, nota, reponer: $('#rep').checked, repuesta: false, ts: Date.now() });
  S.ui.cancel = null; save('clases', key, d); render();
};
ACT.cambiook = (el, key) => {
  const c = recDeKey(key); if (!c) return; const gr = $('#gsw').value;
  const d = Object.assign(claseBase(c), { estado: 'cambiada', grupoReal: gr, reponer: $('#rep').checked, repuesta: false, tarifa: S.cfg.tarifa || 0, pagan: pagan(gr) || null, ts: Date.now() });
  Object.assign(d, datosAvance(gr, c.materia));
  if (d.tipo === 'eval') cierraEval(gr, c.materia);
  S.ui.swap = null; save('clases', key, d); render();
};
ACT.deshacer = (el, key) => {
  const r = S.clases[key];
  if (r && esDada(r)) { const b = cl(S.bitacora[bitId(r)]); if (b && b.repetir) { b.repetir = false; b.ts = Date.now(); save('bitacora', b.id, b); } } // sin esto el grupo quedaría una clase atrás
  if (r && (r.intercambio || r.evalPer) && r.estado && r.estado !== 'pendiente') { const n = { fecha: r.fecha, slotId: r.slotId, grupoId: r.grupoId, materia: r.materia, ini: r.ini || '', fin: r.fin || '', extra: r.extra || '', estado: 'pendiente', ts: Date.now() }; if (r.intercambio) { n.intercambio = r.intercambio; n.repKey = r.repKey || null; } if (r.evalPer) n.evalPer = r.evalPer; if (r.repone) n.repone = r.repone; save('clases', key, n); render(); return; }
  if (r && r.cambioKey && S.clases[r.cambioKey]) { if ((S.clases[r.cambioKey].estado || 'pendiente') !== 'pendiente') { toast('La clase nueva ya está registrada: deshazla primero', 'bad'); return; } del('clases', r.cambioKey); }
  if (r && r.repone && S.clases[r.repone]) { const o = cl(S.clases[r.repone]); if (o.cambioKey === key) del('clases', r.repone); else { o.repuesta = false; save('clases', r.repone, o); } }
  if (r) del('clases', key); render();
};

/* Día completo */
ACT.diaCancelar = () => { S.ui.diaForm = true; render(); };
ACT.diaX = () => { S.ui.diaForm = false; render(); };
ACT.diaOk = () => {
  const mot = $('#dmot').value, f = S.fecha, nota = $('#dnota').value.trim(); if (!nota) { toast('Escribe por qué se cancela el día (Cancelado por:)', 'bad'); $('#dnota').focus(); return; }
  clasesDelDia(f).filter(c => c.estado === 'pendiente').forEach(c => {
    save('clases', c.key, Object.assign(claseBase(c), { estado: 'cancelada', motivo: mot, nota, reponer: $('#drep').checked, repuesta: false, dia: true, ts: Date.now() }));
  });
  S.ui.diaForm = false; toast('Día cancelado', 'ok'); render();
};
ACT.diaDeshacer = () => {
  Object.keys(S.clases).forEach(k => { const c = S.clases[k]; if (c.fecha === S.fecha && c.dia) del('clases', k); });
  render();
};

/* Clase extra y reposición */
ACT.extraForm = () => { S.ui.extra = !S.ui.extra; render(); };
ACT.extraOk = () => {
  const gid = $('#xg').value, mat = $('#xm').value, ini = $('#xi').value || '';
  const slotId = 'x' + Date.now().toString(36);
  save('clases', S.fecha + '_' + slotId, { fecha: S.fecha, slotId, grupoId: gid, materia: mat, ini, fin: '', extra: '', estado: 'pendiente', ts: Date.now() });
  S.ui.extra = false; render();
};
ACT.reponerHoy = (el, key) => {
  const o = S.clases[key]; if (!o) return;
  const slotId = 'x' + Date.now().toString(36);
  save('clases', S.fecha + '_' + slotId, { fecha: S.fecha, slotId, grupoId: o.estado === 'cambiada' ? o.grupoId : o.grupoId, materia: o.materia, ini: '', fin: '', extra: '', estado: 'pendiente', repone: key, ts: Date.now() });
  const n = cl(o); n.repuesta = true; save('clases', key, n); render();
};
ACT.noRepone = (el, key) => { const o = cl(S.clases[key]); o.reponer = false; save('clases', key, o); render(); };

/* Fecha */
ACT.dia = (el, f) => { S.fecha = f; S.ui.cancel = S.ui.swap = S.ui.mover = S.ui.hoyEval = null; render(); };
ACT.diaHoy = () => ACT.dia(null, hoy());
ACT.diaMas = (el, n) => { const f = Number(n) > 0 ? sigHabil(S.fecha) : antHabil(S.fecha); ACT.dia(null, f > hoy() ? hoy() : f); };

const RE_IMPRESO = /impres|hoja|tarjeta|flashcard|memorama|cartel|póster|poster|tablero|examen|copia|recort|cuadernill|ficha|lotería|loteria|bingo|worksheet|diploma|etiqueta|imagen|dibujo|mapa|carta|cuadro|tabla|rompecabezas|lámina|lamina|pictograma|sopa de letras|crucigrama/i;
const matTipo = (k, d) => RE_IMPRESO.test(k + ' ' + (d || '')) ? 'imp' : 'obj';
/* Siguiente día (después de hoy) que tenga clases por dar. */
function sigDiaClases() {
  const primero = sigHabil(hoy());
  for (let i = 0, f = primero; i < 20; i++, f = sigHabil(f)) if (clasesDelDia(f).some(c => c.estado === 'pendiente')) return f;
  return primero;
}
function enCuanto(f) { const n = Math.round((pd(f) - pd(hoy())) / 864e5); return n === 1 ? 'mañana' : 'en ' + n + ' días'; }
/* Lo palomeado de la lista se guarda por fecha y se sincroniza como lo demás. */
const prepId = f => 'prep_' + f;
ACT.prepOk = (el, f, i) => {
  const k = (S.ui.prepKeys || [])[Number(i)]; if (!k) return;
  const d = cl(S.planeaciones[prepId(f)]) || { id: prepId(f), fecha: f, listo: [] }, p = d.listo.indexOf(k);
  if (p >= 0) d.listo.splice(p, 1); else d.listo.push(k);
  d.ts = Date.now(); save('planeaciones', d.id, d); render();
};
ACT.prepMov = (el, n) => { const f = S.ui.prepF || sigDiaClases(), g = Number(n) > 0 ? sigHabil(f) : antHabil(f); S.ui.prepF = g > hoy() ? g : null; render(); };

function prepClase(c) {
  const gid = gEf(c), si = claseSig(c), d = !si.ev && !si.fin ? si.doc : null, b = d ? bloqueDe(c.materia, si.nivel, si.n) : null;
  const ult = Object.values(S.bitacora).filter(x => x.grupoId === gid && x.materia === c.materia && x.fecha < c.fecha && (x.animo || x.repetir)).sort((x, y) => y.fecha.localeCompare(x.fecha))[0];
  const dato = (t, v) => v ? '<div class="pdato"><span>' + t + '</span><div>' + v + '</div></div>' : '';
  return '<div class="cls m-' + c.materia + '">' + bandaHTML(c) + '<div class="cbody"><span class="gtitle">' + gNombre(gid) + '</span><div class="ctema">' + esc(tituloSig(si)) + '</div><div class="small muted">Nivel ' + si.nivel + ' · ' + esc(nomNivel(c.materia, si.nivel)) + (b ? ' · ' + esc(b.tema) : '') + '</div>' +
    (d ? dato('Objetivo', esc(d.objetivo)) + dato('Lenguaje', partes(d.lenguaje).map(esc).join(' · ')) + dato('Material', Object.keys(matLineas(d)).map(esc).join(' · ')) + dato('Cuaderno', d.cuaderno ? '<span class="pre">' + esc(d.cuaderno) + '</span>' : '') : '') +
    (ult ? dato('La última vez', (ult.animo ? ANIMOS[ult.animo - 1] + ' ' + CARAS[ult.animo - 1] : '') + (ult.repetir ? (ult.animo ? ' · ' : '') + 'pediste repetir la clase' : '')) : '') +
    '<details class="ver"><summary>Ver la clase completa</summary><div class="verc">' + planHTML(gid, c.materia, si) + '</div></details></div></div>';
}

VIEWS.preparar = function () {
  if (S.ui.prepF && S.ui.prepF <= hoy()) S.ui.prepF = null;
  const f = S.ui.prepF || sigDiaClases(), todas = clasesDelDia(f), items = todas.filter(c => c.estado === 'pendiente');
  let h = '<div class="dhead"><div><h2>Preparar</h2><div class="dfecha">' + fmtLargo(f) + ' <span class="muted">· ' + enCuanto(f) + '</span></div></div><div class="dnav"><button class="btn" data-act="prepMov|-1" aria-label="Día anterior"' + (antHabil(f) <= hoy() ? ' disabled' : '') + '>‹</button><button class="btn" data-act="prepMov|1" aria-label="Día siguiente">›</button></div></div>';
  if (!items.length) return h + '<div class="card empty">' + (todas.length ? 'No quedan clases por dar este día.' : 'No hay clases en tu horario para este día.') + '</div>';
  const cuenta = m => items.filter(c => c.materia === m).length, conHora = items.filter(c => c.ini);
  h += '<div class="resd"><div><b>' + items.length + '</b><span>clase' + (items.length > 1 ? 's' : '') + '</span></div>' + (conHora.length ? '<div><b>' + hhmm(conHora[0].ini) + '</b><span>empiezas</span></div>' : '') +
    '<div class="m-ingles"><b>' + cuenta('ingles') + '</b><span>Inglés</span></div><div class="m-compu"><b>' + cuenta('compu') + '</b><span>Computación</span></div></div>';
  // lista de lo que hay que tener listo: junta el material de todas las clases del día
  const imp = {}, obj = {}, enl = {};
  const anota = (T, k, t, gn, n) => { const m = T[k] = T[k] || { g: [], t: t || '', n: 0 }; if (m.g.indexOf(gn) < 0) { m.g.push(gn); m.n += n || 0; } if (!m.t && t) m.t = t; };
  items.forEach(c => {
    const gid = gEf(c), gn = gNombre(gid), si = claseSig(c);
    if (si.ev) anota(imp, 'Examen de ' + MAT_NOMBRE[c.materia] + ' (' + S.cfg.periodos[si.ev.periodo - 1] + ')', '', gn, alumnosDe(gid).length);
    else if (si.doc && !si.fin) { enlacesMat(si.doc).forEach(e => { const x = enl[e.url] = enl[e.url] || Object.assign({ gs: [] }, e); if (x.gs.indexOf(gn) < 0) x.gs.push(gn); }); const ml = matLineas(si.doc); Object.keys(ml).forEach(k => anota(matTipo(k, ml[k]) === 'imp' ? imp : obj, k, ml[k], gn, 0)); }
  });
  const listo = (S.planeaciones[prepId(f)] || {}).listo || [], keys = S.ui.prepKeys = [];
  const fila = (k, txt, sub) => { const i = keys.push(k) - 1, on = listo.indexOf(k) >= 0; return '<button class="chk' + (on ? ' on' : '') + '" data-act="prepOk|' + f + '|' + i + '" aria-pressed="' + on + '"><i>' + (on ? '✓' : '') + '</i><span><b>' + esc(txt) + '</b>' + (sub ? '<small>' + esc(sub) + '</small>' : '') + '</span></button>'; };
  const bloque = (tit, T) => Object.keys(T).length ? '<h4>' + tit + '</h4>' + Object.keys(T).map(k => fila(k, k, [T[k].t, T[k].n ? T[k].n + ' copias' : '', T[k].g.join(', ')].filter(Boolean).join(' · '))).join('') : '';
  let lista = bloque('Para imprimir', imp);
  if (Object.keys(enl).length) lista += '<h4>Descargar material</h4>' + Object.keys(enl).map(u => '<div class="dlrow">' + enlaceBtn(enl[u]) + '<span class="small muted">' + enl[u].gs.join(', ') + '</span></div>').join('');
  lista += bloque('Para llevar', obj) + '<h4>Antes de salir</h4>' + fila('_bocina', 'Bocina cargada') + fila('_plumones', 'Plumones y cinta');
  const hechos = keys.filter(k => listo.indexOf(k) >= 0).length;
  h += '<div class="card"><div class="row sp"><h3 style="margin:0">Qué debo tener listo</h3><span class="badge ' + (hechos === keys.length ? 'ok' : '') + '">' + hechos + ' de ' + keys.length + '</span></div>' + lista + '</div>';
  return h + '<h3 class="sec">Mis clases</h3><div class="clsg">' + items.map(prepClase).join('') + '</div>';
};

VIEWS.hoy = function () {
  const t = hoy(); if (S.fecha > t) S.fecha = t; // lo que viene se ve en Preparar
  const f = S.fecha, items = clasesDelDia(f), esHoy = f === t;
  let h = '<div class="dhead"><div><h2>' + (esHoy ? 'Hoy' : 'Día anterior') + '</h2><div class="dfecha">' + fmtLargo(f) + '</div></div><div class="dnav"><button class="btn" data-act="diaMas|-1" aria-label="Día anterior">‹</button>' + (esHoy ? '' : '<button class="btn" data-act="diaHoy">Hoy</button><button class="btn" data-act="diaMas|1" aria-label="Día siguiente">›</button>') + '</div></div>';
  if (!Object.keys(S.grupos).length && S.loaded.grupos) h += '<div class="card note warn">Todavía no hay grupos. Ve a <b>Grupos</b> para darlos de alta.</div>';
  if (esHoy) {
    let sin = 0, ult = null;
    for (let i = 1; i <= 7; i++) { const d = addD(t, -i); if (dow(d) > 5) continue; const n = clasesDelDia(d).filter(c => c.estado === 'pendiente').length; if (n) { sin += n; if (!ult) ult = d; } }
    if (sin) h += '<div class="card note warn row sp"><span><b>' + sin + '</b> clase' + (sin > 1 ? 's' : '') + ' de días pasados sin registrar.</span><button class="btn sm" data-act="dia|' + ult + '">Ir al ' + fmtCorto(ult) + '</button></div>';
  }
  if (dow(f) > 5 && !items.length) h += '<div class="card empty">Fin de semana: sin clases.<div style="margin-top:12px"><button class="btn pri" data-act="ir|preparar">Preparar lo que sigue</button></div></div>';
  else if (!items.length) h += '<div class="card empty">No hay clases en tu horario para este día.</div>';
  else {
    const cuentan = items.filter(c => c.estado !== 'cancelada'), dadas = cuentan.filter(esDada).length;
    if (cuentan.length) h += '<div class="prog"><div class="bar"><i style="width:' + Math.round(100 * dadas / cuentan.length) + '%"></i></div><span><b>' + dadas + '</b> de ' + cuentan.length + ' tomadas</span></div>';
    h += '<div class="clsg">' + items.map(c => claseCard(c, f)).join('') + '</div>';
  }
  // lo que se usa de vez en cuando, al final
  if (esHoy) {
    const rep = Object.keys(S.clases).filter(k => { const c = S.clases[k]; return (c.estado === 'cancelada' || c.estado === 'cambiada') && c.reponer && !c.repuesta; }).sort();
    if (rep.length) h += '<details class="card plega"><summary>Clases por reponer (' + rep.length + ')</summary>' + rep.map(k => { const c = S.clases[k]; return '<div class="row sp" style="padding:8px 0"><span><b>' + gNombre(c.grupoId) + '</b> ' + MAT_NOMBRE[c.materia] + ' <span class="muted small">del ' + fmtCorto(c.fecha) + '</span></span><span class="row"><button class="btn sm" data-act="reponerHoy|' + k + '">Dar hoy</button><button class="btn sm ghost" data-act="noRepone|' + k + '">Ya no</button></span></div>'; }).join('') + '</details>';
  }
  const pend = items.some(c => c.estado === 'pendiente' && String(c.slotId).indexOf('x') !== 0), dia = items.some(c => c.dia);
  h += '<div class="opcs dia">' + (dia ? '<button class="btn" data-act="diaDeshacer">Deshacer “día cancelado”</button>' : pend ? '<button class="btn" data-act="diaCancelar">Cancelar el día</button>' : '') + '<button class="btn" data-act="extraForm">+ Clase extra</button></div>';
  if (S.ui.diaForm) h += diaFormHTML(f);
  if (S.ui.extra) h += extraFormHTML();
  return h;
};

/* ---------- Semana y mes ---------- */
VIEWS.semana = function () {
  const modo = S.ui.cal || 'semana', ref = S.ui.calRef || hoy(), t = hoy();
  let h = '<div class="row sp" style="margin-bottom:10px"><h2>' + (modo === 'semana' ? 'Semana' : 'Mes') + '</h2><div class="row"><div class="seg"><button class="' + (modo === 'semana' ? 'on' : '') + '" data-act="calModo|semana">Semana</button><button class="' + (modo === 'mes' ? 'on' : '') + '" data-act="calModo|mes">Mes</button></div>' +
    '<button class="btn sm" data-act="calMov|-1">◀</button><button class="btn sm" data-act="calMov|0">Hoy</button><button class="btn sm" data-act="calMov|1">▶</button></div></div>';
  const dotCls = (c, f) => c.estado === 'pendiente' ? (f < t ? 'sinreg' : 'pendiente') : c.estado;
  const stats = lst => {
    const s = { impartida: 0, cancelada: 0, cambiada: 0, pendiente: 0 }; lst.forEach(c => { if (c.estado === 'cancelada' && c.motivo === 'cambio') return; s[c.estado === 'pendiente' && c.fecha < t ? 'pendiente' : c.estado]++; }); return s;
  };
  let all = [];
  if (modo === 'semana') {
    const m = lunes(ref), sel = S.ui.celda;
    h += '<div class="muted" style="margin:-6px 0 10px">Semana del ' + fmtCorto(m) + ' al ' + fmtCorto(addD(m, 4)) + '. Toca una clase para registrarla, cancelarla o cambiarla.</div><div class="semg">';
    for (let i = 0; i < 5; i++) {
      const f = addD(m, i), it = clasesDelDia(f); all = all.concat(it);
      const base = it.filter(c => String(c.slotId).indexOf('x') !== 0), extras = it.filter(c => String(c.slotId).indexOf('x') === 0);
      const cells = [];
      if (i === 0) cells.push({ hon: true, ini: '08:00', fin: '08:50' });
      base.forEach(c => { cells.push(c); if (c.extra) cells.push(Object.assign({}, c, { cont: true, ini: c.extra.split('–')[0].trim().padStart(5, '0'), fin: (c.extra.split('–')[1] || '').trim() })); });
      cells.sort((a, b) => (a.ini || '').localeCompare(b.ini || ''));
      const dia = it.some(c => c.dia), pend = base.filter(c => c.estado === 'pendiente').length;
      h += '<div class="semd"><div class="semh ' + (f === t ? 'hoy' : '') + '"><b>' + DIAS[i + 1] + ' ' + pd(f).getDate() + '</b><div class="row" style="gap:4px;margin-top:4px">' +
        (dia ? '<button class="btn sm" data-act="semDeshDia|' + f + '">Deshacer día</button>' : (pend ? '<button class="btn sm" data-act="semDia|' + f + '">Cancelar día</button>' : '')) +
        '<button class="btn sm ghost" data-act="semExtra|' + f + '">+ Extra</button></div></div>';
      let recDone = false;
      cells.forEach(c => {
        if (!recDone && !c.hon && (c.ini || '') >= '11:00') { h += '<div class="rec">Recreo</div>'; recDone = true; }
        if (c.hon) { h += '<div class="cel hon"><b>Honores</b><small>8:00 – 8:50</small></div>'; return; }
        const e = c.estado, past = f < t, sin = e === 'pendiente' && past;
        h += '<div class="cel m-' + c.materia + ' e-' + (sin ? 'sinreg' : e) + (c.motivo === 'cambio' ? ' mov' : '') + (sel === c.key && !c.cont ? ' sel' : '') + (c.cont ? ' cont' : '') + '" data-act="celda|' + c.key + '"><div class="row sp" style="flex-wrap:nowrap;gap:4px"><b>' + gNombre(c.grupoId) + '</b><span class="mk">' + ({ impartida: '✓', cancelada: c.motivo === 'cambio' ? '↪' : '✕', cambiada: '⇄', pendiente: sin ? '!' : '○' }[e]) + '</span></div><span class="muted">' + (c.materia === 'ingles' ? 'Inglés' : 'Computación') + (c.cont ? ' (2.ª parte)' : '') + '</span><small>' + hhmm(c.ini) + ' – ' + hhmm(c.fin) + (e === 'cambiada' ? ' · a ' + gNombre(c.grupoReal) : '') + (e === 'cancelada' && c.motivo === 'cambio' && c.cambioA ? ' · pasó al ' + DIAS[dow(c.cambioA.fecha)].slice(0, 3).toLowerCase() + (c.cambioA.grupoId !== c.grupoId ? ' (' + gNombre(c.cambioA.grupoId) + ')' : '') : '') + (c.intercambio ? ' · intercambiada' : '') + (c.evalPer ? ' · evaluación' : '') + '</small>' + (e === 'cancelada' && c.motivo !== 'cambio' && c.nota ? '<small class="cnota">Cancelado por: ' + esc(c.nota) + '</small>' : '') + '</div>';
      });
      extras.forEach(c => { h += '<div class="cel m-' + c.materia + ' e-' + c.estado + (sel === c.key ? ' sel' : '') + '" data-act="celda|' + c.key + '"><div class="row sp" style="flex-wrap:nowrap"><b>' + gNombre(c.grupoId) + '</b><span class="mk">' + ({ impartida: '✓', cancelada: '✕', cambiada: '⇄', pendiente: '○' }[c.estado]) + '</span></div><span class="muted">Extra · ' + (c.materia === 'ingles' ? 'Inglés' : 'Computación') + (c.cambio ? ' (cambio)' : c.repone ? ' (reposición)' : '') + '</span><small>' + (c.ini ? hhmm(c.ini) : 'sin hora') + '</small>' + (c.estado === 'cancelada' && c.nota ? '<small class="cnota">Cancelado por: ' + esc(c.nota) + '</small>' : '') + '</div>'; });
      if (!cells.length && !extras.length) h += '<div class="small muted">Sin clases</div>';
      h += '</div>';
    }
    h += '</div>';
    // panel de acciones de la clase o del día elegido
    const f2 = S.fecha;
    if (S.ui.diaForm) h += '<div style="margin-top:12px">' + diaFormHTML(f2) + '</div>';
    else if (S.ui.extra) h += '<div style="margin-top:12px"><div class="small muted" style="margin-bottom:4px">Clase extra o reposición para el ' + fmtLargo(f2) + '</div>' + extraFormHTML() + '</div>';
    else if (sel && S.clases && clasesDelDia(f2).some(c => c.key === sel)) {
      const c = clasesDelDia(f2).find(x => x.key === sel);
      h += '<div style="margin-top:12px"><div class="row sp" style="margin-bottom:6px"><b>' + fmtLargo(f2) + '</b><button class="btn sm ghost" data-act="dia|' + f2 + '|go">Abrir el día</button></div>' + claseCard(c, f2) + '</div>';
    }
  } else {
    const d0 = pd(ref), y = d0.getFullYear(), mo = d0.getMonth(), prim = new Date(y, mo, 1), dias = new Date(y, mo + 1, 0).getDate(), off = (prim.getDay() + 6) % 7;
    h += '<div class="muted" style="margin:-6px 0 10px">' + MESES[mo] + ' ' + y + '</div><div class="calm">' + ['L', 'M', 'M', 'J', 'V', 'S', 'D'].map(x => '<div class="h">' + x + '</div>').join('');
    for (let i = 0; i < off; i++) h += '<div class="d off"></div>';
    for (let d = 1; d <= dias; d++) {
      const f = y + '-' + z2(mo + 1) + '-' + z2(d), wk = dow(f) > 5;
      if (wk) { h += '<div class="d off"><b>' + d + '</b></div>'; continue; }
      const it = clasesDelDia(f); all = all.concat(it);
      h += '<div class="d ' + (f === t ? 'hoy' : '') + '" data-act="dia|' + f + '|go"><b>' + d + '</b><div class="dots">' + it.map(c => '<span class="dot ' + dotCls(c, f) + '"></span>').join('') + '</div></div>';
    }
    h += '</div>';
  }
  const s = stats(all);
  h += '<div class="card" style="margin-top:12px"><div class="row" style="gap:18px"><div class="kpi"><b>' + s.impartida + '</b><span><span class="dot impartida" style="display:inline-block"></span> impartidas</span></div><div class="kpi"><b>' + s.cambiada + '</b><span><span class="dot cambiada" style="display:inline-block"></span> cambiadas</span></div><div class="kpi"><b>' + s.cancelada + '</b><span><span class="dot cancelada" style="display:inline-block"></span> canceladas</span></div><div class="kpi"><b>' + s.pendiente + '</b><span><span class="dot sinreg" style="display:inline-block"></span> sin registrar</span></div></div></div>';
  return h;
};
ACT.calModo = (el, m) => { S.ui.cal = m; render(); };
ACT.calMov = (el, n) => {
  const m = S.ui.cal || 'semana', ref = S.ui.calRef || hoy(); n = Number(n);
  if (!n) S.ui.calRef = hoy();
  else if (m === 'semana') S.ui.calRef = addD(ref, 7 * n);
  else { const d = pd(ref); d.setMonth(d.getMonth() + n, 1); S.ui.calRef = ymd(d); }
  render();
};
const _dia = ACT.dia;
ACT.dia = (el, f, go) => { // los días futuros se abren en Preparar; hoy y los pasados, en Hoy
  if (go && f > hoy()) { S.ui.prepF = f; ir('preparar'); return; }
  _dia(el, f); if (go) ir('hoy');
};
/* Al tocar la pestaña siempre se abre el día actual (Hoy) o el siguiente día de clases (Preparar). */
ACT.ir = (el, v) => { if (v === 'hoy') { S.fecha = hoy(); S.ui.diaForm = S.ui.extra = false; } if (v === 'preparar') S.ui.prepF = null; ir(v); };
/* Si la app se quedó abierta de un día para otro, al volver muestra el día nuevo. */
let diaVisto = hoy();
document.addEventListener('visibilitychange', () => { if (document.hidden || diaVisto === hoy()) return; diaVisto = hoy(); S.fecha = hoy(); S.ui.prepF = null; softRender(); });

/* Acciones desde el horario semanal */
ACT.celda = (el, key) => { S.fecha = key.slice(0, 10); S.ui.celda = key; S.ui.diaForm = false; S.ui.extra = false; S.ui.cancel = null; S.ui.swap = null; S.ui.mover = null; render(); };
ACT.semDia = (el, f) => { S.fecha = f; S.ui.diaForm = true; S.ui.extra = false; S.ui.celda = null; render(); };
ACT.semExtra = (el, f) => { S.fecha = f; S.ui.extra = true; S.ui.diaForm = false; S.ui.celda = null; render(); };
ACT.semDeshDia = (el, f) => { S.fecha = f; ACT.diaDeshacer(); };
