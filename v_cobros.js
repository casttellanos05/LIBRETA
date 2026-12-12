'use strict';
/* Cobros: lista de maestros por grupo (cuánto debe cada uno y registrar su pago), resumen y corrección de cobros */

const tarifaDe = c => (c.pagan != null ? c.pagan : pagan(gEf(c))) * (c.tarifa || S.cfg.tarifa || 0);
const maestroDe = gid => ((S.grupos[gid] && S.grupos[gid].maestro) || '').trim() || '(sin maestro asignado)';
function dadasEntre(ini, fin) {
  return Object.values(S.clases).filter(c => esDada(c) && c.fecha >= ini && c.fecha <= fin);
}
function maestros() {
  const s = new Set(); Object.values(S.grupos).forEach(g => s.add(maestroDe(g.id)));
  Object.values(S.pagos).forEach(p => { if (p.maestro) s.add(p.maestro); });
  return Array.from(s).sort();
}
function resumenSemana(m) {
  const fin = addD(m, 6), dadas = dadasEntre(m, fin), filas = [];
  ordenGrupos().forEach(g => {
    const cs = dadas.filter(c => gEf(c) === g.id), esp = matsDe(g.id).length;
    filas.push({ gid: g.id, maestro: maestroDe(g.id), esp, dadas: cs.length, monto: cs.reduce((s, c) => s + tarifaDe(c), 0), ing: cs.filter(c => c.materia === 'ingles').length, comp: cs.filter(c => c.materia === 'compu').length });
  });
  return filas;
}
function saldoHasta(mae, fin) { // cobrado − pagado hasta una fecha (positivo = el maestro debe; negativo = a favor)
  const gs = Object.values(S.grupos).filter(g => maestroDe(g.id) === mae).map(g => g.id);
  const cobrado = Object.values(S.clases).filter(c => esDada(c) && c.fecha <= fin && gs.indexOf(gEf(c)) >= 0).reduce((s, c) => s + tarifaDe(c), 0);
  const pagado = Object.values(S.pagos).filter(p => p.maestro === mae && p.fecha <= fin).reduce((s, p) => s + (p.monto || 0), 0);
  return cobrado - pagado;
}
/* Maestros en el orden de sus grupos; al final, los que ya no tienen grupo pero conservan saldo. */
function maestrosPorGrupo() {
  const L = [], pos = {};
  ordenGrupos().forEach(g => { const m = maestroDe(g.id); if (!(m in pos)) { pos[m] = L.length; L.push({ mae: m, gs: [] }); } L[pos[m]].gs.push(g.id); });
  maestros().forEach(m => { if (!(m in pos) && Math.abs(saldoHasta(m, '9999-12-31')) > 0.005) L.push({ mae: m, gs: [] }); });
  return L;
}
function filaMaestro(x, i, sem) {
  const lun = lunes(hoy()), sd = saldoHasta(x.mae, '9999-12-31'), debe = sd > 0.005, favor = sd < -0.005, n = sem.filter(f => f.maestro === x.mae).reduce((s, f) => s + f.dadas, 0);
  // atrasado = lo que debía hasta la semana pasada menos lo que pagó en esta
  const atr = saldoHasta(x.mae, addD(lun, -1)) - Object.values(S.pagos).filter(p => p.maestro === x.mae && p.fecha >= lun).reduce((s, p) => s + (p.monto || 0), 0);
  const abierto = S.ui.cobMae === x.mae;
  return '<div class="mae' + (abierto ? ' on' : '') + (debe ? ' pend' : '') + '"><div class="maer"><div class="maeg">' + (x.gs.map(g => '<b>' + gNombre(g) + '</b>').join('') || '<b>—</b>') + '</div><div class="maen"><b>' + esc(x.mae) + '</b><small>' + (n ? n + ' clase' + (n > 1 ? 's' : '') + ' esta semana' : 'Sin clases esta semana') + (atr > 0.005 ? ' · <span class="atr">' + money(atr) + ' atrasado</span>' : '') + '</small></div>' +
    '<div class="maes ' + (debe ? 'debe' : 'ok') + '"><b>' + (favor ? money(-sd) : debe ? money(sd) : '✓') + '</b><small>' + (debe ? 'debe' : favor ? 'a favor' : 'al corriente') + '</small></div>' +
    '<button class="btn ' + (debe && !abierto ? 'pri' : '') + '" data-act="cobAbrir|' + i + '">' + (abierto ? 'Cerrar' : 'Registrar pago') + '</button></div>' +
    (abierto ? '<div class="maef"><label class="f">¿Cuánto pagó?<input id="pmo" inputmode="decimal" value="' + (debe ? Math.round(sd * 100) / 100 : '') + '" placeholder="0" data-inp="cobPrev"></label><label class="f">Fecha<input type="date" id="pf" value="' + hoy() + '"></label><label class="f nota">Nota (opcional)<input id="pn" maxlength="140"></label><div id="pprev" class="small muted">' + cobPrevTxt(x.mae, debe ? sd : 0) + '</div><button class="btn ok big" data-act="pagoOk">Guardar pago</button></div>' : '') + '</div>';
}
VIEWS.cobros = function () {
  const m = S.ui.cobSem || lunes(hoy()), fin = addD(m, 4), filas = resumenSemana(m), t = S.cfg.tarifa || 0, maes = maestros();
  const totDadas = filas.reduce((s, f) => s + f.dadas, 0), totMonto = filas.reduce((s, f) => s + f.monto, 0);
  const recibido = Object.values(S.pagos).filter(p => p.fecha >= m && p.fecha <= addD(m, 6)).reduce((s, p) => s + (p.monto || 0), 0);
  let h = '<div class="dhead"><h2>Cobros</h2></div>';
  if (!t) h += '<div class="card note warn row sp"><span>Falta el <b>monto por niño</b> (por clase) para calcular los cobros.</span><span class="row"><input id="tarifaIn" inputmode="decimal" placeholder="Ej. 10" style="width:110px"><button class="btn pri sm" data-act="tarifaOk">Guardar</button></span></div>';
  // 1) maestros por grupo
  const lista = S.ui.cobLista = maestrosPorGrupo(), semAct = resumenSemana(lunes(hoy()));
  h += '<div class="card lmae">' + (lista.map((x, i) => filaMaestro(x, i, semAct)).join('') || '<div class="empty">Todavía no hay grupos.</div>') + '</div>';
  // 2) resumen
  const saldos = maes.map(x => saldoHasta(x, '9999-12-31')), porCobrar = saldos.reduce((s, x) => s + Math.max(0, x), 0), aFavor = saldos.reduce((s, x) => s + Math.max(0, -x), 0);
  h += '<div class="card"><div class="row sp" style="margin-bottom:14px"><div><h3 style="margin:0">Resumen</h3><div class="small muted">Semana del ' + fmtCorto(m) + ' al ' + fmtCorto(fin) + '</div></div><div class="dnav"><button class="btn" data-act="cobMov|-1" aria-label="Semana anterior">‹</button>' + (m !== lunes(hoy()) ? '<button class="btn" data-act="cobMov|0">Esta semana</button>' : '') + '<button class="btn" data-act="cobMov|1" aria-label="Semana siguiente">›</button></div></div>' +
    '<div class="kpis4"><div class="kpi"><b>' + totDadas + '</b><span>clases impartidas</span></div><div class="kpi"><b>' + money(totMonto) + '</b><span>ganado en la semana</span></div><div class="kpi"><b>' + money(recibido) + '</b><span>cobrado en la semana</span></div><div class="kpi"><b>' + money(porCobrar) + '</b><span>por cobrar en total</span></div>' + (aFavor > 0.005 ? '<div class="kpi"><b>' + money(aFavor) + '</b><span>a favor (adelantos)</span></div>' : '') + '</div></div>';
  // 3) corregir
  const pagos = Object.values(S.pagos).sort((a, b) => b.fecha.localeCompare(a.fecha) || (b.ts || 0) - (a.ts || 0)), ver = S.ui.cobTodos ? pagos : pagos.slice(0, 6);
  h += '<div class="card"><h3>Corregir un cobro</h3><div class="small muted" style="margin-bottom:6px">Si registraste un pago mal, elimínalo aquí y vuelve a anotarlo.</div>' +
    (ver.map(p => '<div class="mov"><div class="maen"><b>' + esc(p.maestro) + '</b><small>' + fmtCorto(p.fecha) + (p.nota ? ' · ' + esc(p.nota) : '') + '</small></div><b class="movm">' + money(p.monto) + '</b><button class="btn sm danger" data-act="pagoDel|' + p.id + '">Eliminar</button></div>').join('') || '<div class="muted small">Aún no hay cobros registrados.</div>') +
    (pagos.length > 6 ? '<button class="btn ghost" style="margin-top:8px" data-act="cobTodos">' + (S.ui.cobTodos ? 'Ver menos' : 'Ver los ' + pagos.length + ' cobros') + '</button>' : '') + '</div>';
  return h;
};
function cobPrevTxt(mae, v) {
  if (v === '' || v === undefined || v <= 0) return 'Si no debe clases, queda como adelanto.';
  const sd = saldoHasta(mae, '9999-12-31') - v;
  return 'Quedará ' + (sd < -0.005 ? '<b>a favor ' + money(-sd) + '</b> (se descuenta al dar sus clases)' : sd > 0.005 ? 'debiendo <b>' + money(sd) + '</b>' : '<b>al corriente</b>') + '.';
}
INP.cobPrev = () => { const el = $('#pprev'); if (el) el.innerHTML = cobPrevTxt(S.ui.cobMae, parseNota($('#pmo').value)); };
ACT.cobAbrir = (el, i) => { const x = (S.ui.cobLista || [])[Number(i)]; if (!x) return; S.ui.cobMae = S.ui.cobMae === x.mae ? null : x.mae; render(); };
ACT.cobTodos = () => { S.ui.cobTodos = !S.ui.cobTodos; render(); };
ACT.cobMov = (el, n) => { n = Number(n); S.ui.cobSem = n ? addD(S.ui.cobSem || lunes(hoy()), 7 * n) : lunes(hoy()); render(); };
ACT.tarifaOk = () => { const v = parseNota($('#tarifaIn').value); if (v === '' || v === undefined || v < 0) { toast('Escribe un monto válido', 'bad'); return; } const c = cl(S.cfg); c.tarifa = v; save('config', 'main', c); render(); };
ACT.pagoOk = () => {
  const v = parseNota($('#pmo').value); if (v === '' || v === undefined || v <= 0) { toast('Escribe el monto recibido', 'bad'); return; }
  const id = 'p' + Date.now().toString(36);
  save('pagos', id, { id, maestro: S.ui.cobMae, monto: v, fecha: $('#pf').value || hoy(), nota: $('#pn').value.trim(), ts: Date.now() }); toast('Pago de ' + S.ui.cobMae + ' guardado', 'ok'); S.ui.cobMae = null; render();
};
ACT.pagoDel = (el, id) => {
  const p = S.pagos[id]; if (!p) return;
  ask('¿Eliminar el cobro de <b>' + money(p.monto) + '</b> de ' + esc(p.maestro) + ' (' + fmtCorto(p.fecha) + ')?', () => { del('pagos', id); toast('Cobro eliminado', 'ok'); render(); }, 'Eliminar');
};
