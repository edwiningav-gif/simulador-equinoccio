/* =====================================================================
   Simulador de Admisión Universitaria · Preuniversitario Equinoccio
   Motor de la evaluación (fase 1)
   ===================================================================== */

/* ---------------------- CONFIGURACIÓN (edítala) ---------------------- */
const CONFIG = {
  // Nombre de ESTE simulador. Debe ser distinto en cada simulador que crees
  // (por ejemplo "UCE-EPN Enero 2027"). Separa los resultados en la Hoja de Google
  // y en los correos, y evita que se mezclen las evaluaciones de un mismo estudiante.
  SIMULADOR: "UCE-EPN Diciembre 2026",

  // Pega aquí la URL de tu aplicación web de Google Apps Script (ver LEEME.md).
  URL_APPS_SCRIPT: "https://script.google.com/macros/s/AKfycbz7XOlCoFW-JJMXyjLWbNZtc6fJcChaCXNZKdwhMmXvHOdA7_84ykICai9KiQt1vY26Qw/exec",

  INSTITUCION: "Preuniversitario Equinoccio",
  ESLOGAN: "Juntos, aseguremos tu futuro",
  DIRECCION: "Plaza Apolo, 3.er piso · Cacha XV N5-174 y Capitán Geovanny Calles, sector Cuatro Esquinas, Calderón, Quito",

  // Mensajes de Matty al pasar a cada prueba
  MENSAJES_MATTY: {
    psico: "¡Gracias por tu sinceridad! Ahora empieza la parte cronometrada: la Prueba Psicotécnica y la de Conocimientos suman 1 h 45 min. Lee con calma y administra bien tu tiempo.",
    conoc: "¡Muy bien! Ya pasaste la parte de razonamiento. Ahora vienen los conocimientos: lee con calma cada enunciado y anota los datos antes de calcular."
  }
};

(function () {
  'use strict';

  const BANCO = window.BANCO;
  const PRUEBAS = BANCO.pruebas;
  const ID_SIM = String(CONFIG.SIMULADOR || 'simulador').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-');
  const LS_ESTADO = 'equinoccio_simulador_v1_' + ID_SIM;
  const LS_COLA = 'equinoccio_cola_envios_v1';
  const LS_HIST = 'equinoccio_historial_v1_' + ID_SIM;
  const LS_DISP = 'equinoccio_dispositivo_v1';
  const LS_OFFSET = 'equinoccio_offset_hora_v1';
  const INTERVALO_SYNC = 60000;      // copia en línea como máximo cada 60 s
  const INTERVALO_VERIF = 60000;     // comprobar si la evaluación se abrió en otro equipo
  const ESCALA = new URLSearchParams(location.search).has('demo') ? 0.1 : 1; // ?demo = tiempos ÷10 para probar
  const LETRAS = 'ABCD';
  const TZ = 'America/Guayaquil';
  const $ = id => document.getElementById(id);

  /* Índice de preguntas */
  const PREG = {};
  PRUEBAS.forEach((p, pi) => p.bloques.forEach((b, bi) => b.preguntas.forEach(q => { PREG[q.id] = { q, p, b, pi, bi }; })));

  let S = null;              // estado de la evaluación
  let intervalo = null;      // cronómetro
  let salioPestana = false;
  let enviando = false;
  let sucio = false, ultimaSync = 0;

  /* Identificador de este dispositivo y diferencia con la hora del servidor */
  const DISPOSITIVO = (() => {
    let d = null; try { d = localStorage.getItem(LS_DISP); } catch (e) { }
    if (!d) { d = 'D-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 8); try { localStorage.setItem(LS_DISP, d); } catch (e) { } }
    return d;
  })();
  let OFFSET = 0; try { OFFSET = Number(localStorage.getItem(LS_OFFSET)) || 0; } catch (e) { }
  const ahora = () => Date.now() + OFFSET;   // hora corregida con la del servidor (si hay conexión)
  function fijarHoraServidor(ms) {
    if (!ms) return; OFFSET = Number(ms) - Date.now();
    try { localStorage.setItem(LS_OFFSET, String(OFFSET)); } catch (e) { }
  }

  /* ---------------------- Utilidades ---------------------- */
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  function barajar(a) { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }
  function fmt(ms) {
    ms = Math.max(0, ms); const t = Math.ceil(ms / 1000);
    return [Math.floor(t / 3600), Math.floor(t % 3600 / 60), t % 60].map(n => String(n).padStart(2, '0')).join(':');
  }
  const fFecha = new Intl.DateTimeFormat('es-EC', { timeZone: TZ, weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
  const fHora = new Intl.DateTimeFormat('es-EC', { timeZone: TZ, hour: '2-digit', minute: '2-digit', hour12: false });
  const fHoraSeg = new Intl.DateTimeFormat('es-EC', { timeZone: TZ, hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false });
  const conTiempo = p => Number(p.minutos) > 0;
  const dur = p => conTiempo(p) ? p.minutos * 60000 * ESCALA : 0;
  const leer = k => { try { return JSON.parse(localStorage.getItem(k)); } catch (e) { return null; } };
  const escribir = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch (e) { return false; } };
  const nombreCompleto = () => S ? `${S.estudiante.nombres} ${S.estudiante.apellidos}` : '';
  const respondida = id => S.respuestas[id] !== undefined;

  /* Cédula ecuatoriana (dígito verificador, módulo 10) */
  function cedulaValida(c) {
    if (!/^\d{10}$/.test(c)) return false;
    const prov = Number(c.slice(0, 2));
    if (!((prov >= 1 && prov <= 24) || prov === 30) || Number(c[2]) >= 6) return false;
    let suma = 0;
    for (let i = 0; i < 9; i++) { let d = Number(c[i]) * (i % 2 === 0 ? 2 : 1); if (d > 9) d -= 9; suma += d; }
    return (10 - suma % 10) % 10 === Number(c[9]);
  }
  function codigoNuevo() {
    try { const a = new Uint32Array(1); crypto.getRandomValues(a); return String(1000 + a[0] % 9000); }
    catch (e) { return String(1000 + Math.floor(Math.random() * 9000)); }
  }

  /* Claves codificadas */
  function claveDe(q) {
    try {
      const s = atob(q.k).split('').reverse().map(c => String.fromCharCode(c.charCodeAt(0) - 3)).join('').split(':');
      return (s[0] === 'eq' && s[2] === q.id) ? LETRAS.indexOf(s[1]) : -1;
    } catch (e) { return -1; }
  }

  /* ---------------------- Interfaz general ---------------------- */
  function mostrar(id) {
    document.querySelectorAll('.pantalla').forEach(s => s.classList.toggle('activa', s.id === id));
    $('toast').className = 'toast';
    window.scrollTo(0, 0);
  }
  let tToast;
  function toast(msg, tipo = '') {
    const t = $('toast'); t.textContent = msg; t.className = 'toast ver ' + tipo;
    clearTimeout(tToast); tToast = setTimeout(() => { t.className = 'toast'; }, 4000);
  }
  function modal({ titulo, texto, si = 'Aceptar', no = 'Cancelar' }) {
    return new Promise(res => {
      const m = $('modal');
      $('modal-titulo').textContent = titulo; $('modal-texto').innerHTML = texto;
      $('modal-si').textContent = si; $('modal-no').textContent = no || ''; $('modal-no').hidden = !no;
      m.hidden = false; $('modal-si').focus();
      const fin = v => { m.hidden = true; $('modal-si').onclick = $('modal-no').onclick = null; res(v); };
      $('modal-si').onclick = () => fin(true); $('modal-no').onclick = () => fin(false);
    });
  }

  /* ---------------------- Guardado ---------------------- */
  function guardar() {
    if (!S) return;
    S.guardadoMs = Date.now();
    sucio = true;
    pintarGuardado(escribir(LS_ESTADO, S));
  }
  function pintarGuardado(ok) {
    const el = $('estado-guardado'); if (!el || !S) return;
    if (ok === false) { el.className = 'estado-guardado offline'; el.textContent = '⚠ Este navegador no permite guardar (¿modo incógnito?). No cierres la página.'; return; }
    if (!navigator.onLine) { el.className = 'estado-guardado offline'; el.textContent = '⚠ Sin conexión: tu avance está guardado en este equipo'; }
    else { el.className = 'estado-guardado'; el.textContent = '✓ Avance guardado · ' + fHoraSeg.format(new Date(S.guardadoMs || Date.now())); }
  }

  function crearEstado(est) {
    const t0 = ahora(), orden = {}, ordenOp = {};
    PRUEBAS.forEach(p => p.bloques.forEach(b => {
      orden[b.id] = barajar(b.preguntas.map(q => q.id));
      b.preguntas.forEach(q => { if (q.tipo !== 'likert') ordenOp[q.id] = barajar(q.opciones.map((_, i) => i)); });
    }));
    return {
      version: 1,
      sesionId: 'EQ-' + t0.toString(36).toUpperCase() + '-' + Math.random().toString(36).slice(2, 6).toUpperCase(),
      codigo: codigoNuevo(), dispositivo: DISPOSITIVO,
      estudiante: est, fechaTexto: fFecha.format(new Date(t0)), inicioMs: t0, finMs: null,
      fase: 'instrucciones', pruebaActual: 0, pos: { b: 0, i: 0 },
      orden, ordenOp, respuestas: {}, marcadas: {},
      pruebas: PRUEBAS.map(p => ({ id: p.id, estado: 'pendiente', inicioMs: null, limiteMs: null, finMs: null, avisos: {} })),
      salidasPestana: 0, finalEncolado: false, resultados: null, guardadoMs: Date.now()
    };
  }

  /* ---------------------- Pantalla inicial ---------------------- */
  const val = id => $(id).value.replace(/\s+/g, ' ').trim();
  const limpiarDoc = v => String(v || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
  async function enviarFormulario(e) {
    e.preventDefault();
    const est = { nombres: val('f-nombres'), apellidos: val('f-apellidos'), cedula: limpiarDoc(val('f-cedula')), colegio: val('f-colegio'), universidad: val('f-universidad'), carrera: val('f-carrera') };
    const err = $('form-error');
    if (!est.nombres || !est.apellidos || !est.cedula || !est.colegio) { err.textContent = 'Completa tus nombres, apellidos, cédula y colegio de procedencia.'; return; }
    if (est.cedula.length < 5 || est.cedula.length > 15) { err.textContent = 'Escribe tu número de cédula (10 dígitos) o de pasaporte.'; $('f-cedula').focus(); return; }
    if (!$('f-consent').checked) { err.textContent = 'Para continuar debes aceptar la autorización de uso de datos.'; return; }
    err.textContent = '';
    // Si no parece una cédula ecuatoriana válida, solo se advierte (puede ser pasaporte o un error de tipeo)
    if (!cedulaValida(est.cedula)) {
      const seguir = await modal({
        titulo: 'Revisa tu número de cédula',
        texto: `<p>El número <b>${esc(est.cedula)}</b> no parece una cédula ecuatoriana válida.</p><p>Si es un pasaporte o estás seguro de que está bien escrito, puedes continuar. Recuerda que lo necesitarás para seguir en otro dispositivo.</p>`,
        si: 'Está bien, continuar', no: 'Corregir'
      });
      if (!seguir) { $('f-cedula').focus(); return; }
    }
    // ¿Ya hay una evaluación en curso con esta cédula?
    if (urlOk() && navigator.onLine) {
      const btn = $('btn-continuar'); btn.disabled = true; btn.textContent = 'Verificando…';
      const r = await consultar({ accion: 'existe', simulador: CONFIG.SIMULADOR, cedula: est.cedula });
      btn.disabled = false; btn.textContent = 'Continuar';
      if (r && r.ok && r.existe && r.enCurso) {
        const ir = await modal({
          titulo: 'Ya tienes una evaluación en curso',
          texto: '<p>Con esta cédula ya hay una evaluación sin terminar. Para continuarla necesitas el <b>código de 4 dígitos</b> que apareció al empezar.</p><p>Si no lo recuerdas, pide ayuda a tu docente.</p>',
          si: 'Continuar con mi código', no: 'Cancelar'
        });
        if (ir) abrirRecuperar(est.cedula);
        return;
      }
    }
    S = crearEstado(est); guardar(); sincronizar(true); irInstrucciones();
  }

  function irInstrucciones() {
    $('instr-nombre').textContent = S.estudiante.nombres.split(' ')[0];
    const conCodigo = urlOk() && S.codigo;
    $('instr-codigo').hidden = !conCodigo; $('instr-otro-disp').hidden = !conCodigo;
    if (conCodigo) $('instr-codigo').innerHTML = `<span>Tu código de recuperación:</span><span class="num">${esc(S.codigo)}</span><p><b>Anótalo junto con tu cédula.</b> Si tu equipo falla, con estos dos datos puedes continuar la evaluación en otro dispositivo.</p>`;
    const total = PRUEBAS.reduce((a, p) => a + dur(p), 0);
    $('instr-total').textContent = fmt(total) + (ESCALA < 1 ? ' (modo demostración)' : '');
    let filas = '<thead><tr><th>Prueba / bloque</th><th class="num">Ítems</th><th class="num">Tiempo</th></tr></thead><tbody>';
    PRUEBAS.forEach((p, i) => {
      const n = p.bloques.reduce((a, b) => a + b.preguntas.length, 0);
      filas += `<tr class="fila-prueba"><td>${i + 1}. ${esc(p.nombre)}</td><td class="num">${n}</td><td class="num">${conTiempo(p) ? fmt(dur(p)) : 'Sin límite'}</td></tr>`;
      if (p.bloques.length > 1) p.bloques.forEach(b => {
        filas += `<tr><td>&nbsp;&nbsp;${esc(b.nombre)}</td><td class="num">${b.preguntas.length}</td><td class="num">~${b.minutosSugeridos} min</td></tr>`;
      });
    });
    $('tabla-estructura').innerHTML = filas + '</tbody>';
    S.fase = 'instrucciones'; guardar();
    mostrar('pant-instrucciones');
  }

  /* ---------------------- Examen ---------------------- */
  const pruebaAct = () => PRUEBAS[S.pruebaActual];
  const bloqueAct = () => pruebaAct().bloques[S.pos.b];
  const idsBloque = b => S.orden[b.id];

  function iniciarPrueba(pi) {
    const pr = S.pruebas[pi];
    if (pr.estado === 'pendiente') {
      const now = ahora();
      pr.estado = 'en_curso'; pr.inicioMs = now; pr.limiteMs = conTiempo(PRUEBAS[pi]) ? now + dur(PRUEBAS[pi]) : null;
      if (pi === 0) S.inicioMs = now;
    }
    S.pruebaActual = pi; S.fase = 'examen'; S.pos = { b: 0, i: 0 };
    guardar(); sincronizar(true); abrirExamen();
  }
  function abrirExamen() {
    mostrar('pant-examen');
    $('ex-alumno').innerHTML = esc(nombreCompleto()) + (urlOk() && S.codigo ? ` · <span class="be-codigo">Código: ${esc(S.codigo)}</span>` : '');
    pintarGuardado(true);
    renderExamen(); arrancarReloj();
  }
  function renderExamen() { renderBloques(); renderPregunta(); renderNav(); }

  function renderBloques() {
    const p = pruebaAct(), nav = $('ex-bloques');
    $('ex-prueba').textContent = p.nombre;
    if (p.bloques.length < 2) { nav.hidden = true; nav.innerHTML = ''; return; }
    nav.hidden = false;
    nav.innerHTML = p.bloques.map((b, bi) => {
      const ids = idsBloque(b), r = ids.filter(respondida).length;
      return `<button type="button" data-b="${bi}" class="${bi === S.pos.b ? 'activo' : ''}">${esc(b.nombre)}<small>${r}/${ids.length}</small></button>`;
    }).join('');
    const act = nav.querySelector('.activo');   // en celular, mostrar el bloque activo
    if (act) nav.scrollLeft = act.offsetLeft - (nav.clientWidth - act.offsetWidth) / 2;
  }

  function esPrimera() { return S.pos.b === 0 && S.pos.i === 0; }
  function esUltima() { const p = pruebaAct(); return S.pos.b === p.bloques.length - 1 && S.pos.i === idsBloque(bloqueAct()).length - 1; }

  function renderPregunta() {
    const b = bloqueAct(), ids = idsBloque(b), id = ids[S.pos.i], q = PREG[id].q, r = S.respuestas[id];
    let h = `<div class="meta"><span>${esc(b.nombre)} · Pregunta <b>${S.pos.i + 1}</b> de ${ids.length}</span>` +
      (pruebaAct().bloques.length > 1 ? `<span class="sug">Tiempo sugerido para este bloque: ${b.minutosSugeridos} min</span>` : '') + '</div>';
    h += `<div class="enunciado">${q.enunciado}</div>`; // HTML del banco (contenido de confianza)
    if (q.tipo === 'likert') {
      h += '<div class="opciones likert" role="radiogroup">' + BANCO.likert.map((t, i) =>
        `<button type="button" class="opcion ${r === i + 1 ? 'sel' : ''}" data-v="${i + 1}" role="radio" aria-checked="${r === i + 1}"><span class="letra">${i + 1}</span><span>${esc(t)}</span></button>`).join('') + '</div>';
    } else {
      const esFig = q.opciones.some(o => String(o.t ?? o).includes('<svg'));
      h += `<div class="opciones ${esFig ? 'figs' : ''}" role="radiogroup">` + S.ordenOp[id].map((orig, pos) => {
        const o = q.opciones[orig], txt = q.tipo === 'situacional' ? esc(o.t) : o;
        return `<button type="button" class="opcion ${r === orig ? 'sel' : ''}" data-v="${orig}" role="radio" aria-checked="${r === orig}"><span class="letra">${LETRAS[pos]}</span><span>${txt}</span></button>`;
      }).join('') + '</div>';
    }
    const marc = !!S.marcadas[id];
    h += `<div class="controles">
      <button type="button" class="btn btn-texto" data-acc="ant" ${esPrimera() ? 'disabled' : ''}>← Anterior</button>
      <button type="button" class="btn btn-marcar ${marc ? 'on' : ''}" data-acc="marcar">${marc ? '⚑ Marcada para revisar' : '⚐ Marcar para revisar'}</button>
      <button type="button" class="btn btn-prim" data-acc="sig">${esUltima() ? 'Ir a finalizar' : 'Siguiente →'}</button></div>`;
    $('ex-pregunta').innerHTML = h;
  }

  function renderNav() {
    const b = bloqueAct(), ids = idsBloque(b);
    $('nav-titulo').textContent = b.nombre;
    $('ex-navgrid').innerHTML = ids.map((id, i) =>
      `<button type="button" data-i="${i}" class="${respondida(id) ? 'resp' : ''} ${S.marcadas[id] ? 'marc' : ''} ${i === S.pos.i ? 'actual' : ''}" aria-label="Pregunta ${i + 1}${respondida(id) ? ', respondida' : ''}${S.marcadas[id] ? ', para revisar' : ''}">${i + 1}</button>`).join('');
    let tot = 0, res = 0, marc = 0;
    pruebaAct().bloques.forEach(bb => idsBloque(bb).forEach(id => { tot++; if (respondida(id)) res++; if (S.marcadas[id]) marc++; }));
    $('ex-resumen').innerHTML = `En esta prueba: <b>${res}</b> de ${tot} respondidas${marc ? ` · ${marc} para revisar` : ''}.`;
  }

  function mover(delta) {
    const p = pruebaAct();
    if (delta > 0) {
      if (S.pos.i < idsBloque(bloqueAct()).length - 1) S.pos.i++;
      else if (S.pos.b < p.bloques.length - 1) { S.pos.b++; S.pos.i = 0; renderBloques(); toast('Pasaste al bloque: ' + bloqueAct().nombre); sincronizar(true); }
      else { $('btn-finalizar-prueba').focus(); $('btn-finalizar-prueba').scrollIntoView({ behavior: 'smooth', block: 'center' }); toast('Llegaste al final. Revisa las pendientes o pulsa «Finalizar esta prueba».', 'dorado'); return; }
    } else {
      if (S.pos.i > 0) S.pos.i--;
      else if (S.pos.b > 0) { S.pos.b--; S.pos.i = idsBloque(bloqueAct()).length - 1; renderBloques(); }
    }
    guardar(); renderPregunta(); renderNav();
    $('ex-pregunta').scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  function clicPregunta(e) {
    const op = e.target.closest('.opcion'), acc = e.target.closest('[data-acc]');
    const id = idsBloque(bloqueAct())[S.pos.i];
    if (op) {
      S.respuestas[id] = Number(op.dataset.v);
      guardar(); renderPregunta(); renderNav(); renderBloques();
    } else if (acc) {
      const a = acc.dataset.acc;
      if (a === 'sig') mover(1);
      else if (a === 'ant') mover(-1);
      else if (a === 'marcar') { if (S.marcadas[id]) delete S.marcadas[id]; else S.marcadas[id] = true; guardar(); renderPregunta(); renderNav(); }
    }
  }

  /* ---------------------- Cronómetro ---------------------- */
  function arrancarReloj() { clearInterval(intervalo); tick(); intervalo = setInterval(tick, 1000); }
  function tick() {
    if (!S || S.fase !== 'examen') { clearInterval(intervalo); return; }
    const pi = S.pruebaActual, pr = S.pruebas[pi], now = ahora();
    const futuras = PRUEBAS.slice(pi + 1).reduce((a, p) => a + dur(p), 0);
    if (!pr.limiteMs) {   // prueba sin cronómetro (emocional)
      $('ex-tiempo').textContent = 'Sin límite';
      $('ex-global').textContent = fmt(futuras);
      $('reloj-prueba').classList.remove('aviso', 'critico');
      if (Date.now() - (S.guardadoMs || 0) > 15000) guardar();
      return;
    }
    const rest = pr.limiteMs - now;
    $('ex-tiempo').textContent = fmt(rest);
    $('ex-global').textContent = fmt(rest + futuras);
    const a5 = 300000 * ESCALA, a1 = 60000 * ESCALA, rel = $('reloj-prueba');
    rel.classList.toggle('aviso', rest <= a5 && rest > a1);
    rel.classList.toggle('critico', rest <= a1);
    if (rest <= a1 && !pr.avisos.a1) { pr.avisos.a1 = pr.avisos.a5 = true; guardar(); toast(ESCALA < 1 ? '¡Queda muy poco tiempo! (demo)' : '¡Queda 1 minuto para cerrar esta prueba!', 'alerta'); }
    else if (rest <= a5 && !pr.avisos.a5) { pr.avisos.a5 = true; guardar(); toast(ESCALA < 1 ? 'Queda poco tiempo (demo).' : 'Quedan 5 minutos para cerrar esta prueba.', 'dorado'); }
    if (rest <= 0) { cerrarPrueba(pi, true); return; }
    if (Date.now() - (S.guardadoMs || 0) > 15000) guardar();
  }

  async function pedirFinalizar() {
    const p = pruebaAct(); let pend = 0;
    p.bloques.forEach(b => idsBloque(b).forEach(id => { if (!respondida(id)) pend++; }));
    const ok = await modal({
      titulo: '¿Finalizar ' + p.nombre + '?',
      texto: (pend ? `<p>Tienes <b>${pend}</b> pregunta(s) sin responder.</p>` : '<p>Respondiste todas las preguntas.</p>') +
        '<p>Una vez finalizada, <b>no podrás volver</b> a esta prueba.' + (conTiempo(p) ? ' El tiempo sobrante no pasa a la siguiente.' : '') + '</p>',
      si: 'Sí, finalizar', no: 'Seguir respondiendo'
    });
    if (ok && S.fase === 'examen' && S.pruebaActual === PRUEBAS.indexOf(p)) cerrarPrueba(S.pruebaActual, false);
  }

  function cerrarPrueba(pi, auto) {
    const pr = S.pruebas[pi]; if (pr.estado === 'cerrada') return;
    clearInterval(intervalo);
    $('modal').hidden = true;
    pr.estado = 'cerrada'; pr.finMs = pr.limiteMs ? Math.min(ahora(), pr.limiteMs) : ahora();
    encolar(payloadParcial(pi));
    if (pi === PRUEBAS.length - 1) { finalizar(); return; }
    S.fase = 'transicion'; guardar(); sincronizar(true);
    mostrarTransicion(pi, auto);
  }

  function mostrarTransicion(pi, auto) {
    const p = PRUEBAS[pi], sig = PRUEBAS[pi + 1];
    $('tr-titulo').textContent = auto ? 'Se terminó el tiempo de la ' + p.nombre : '¡Terminaste la ' + p.nombre + '!';
    $('tr-mensaje').textContent = CONFIG.MENSAJES_MATTY[sig.id] || '¡Vas muy bien! Sigue así.';
    const n = sig.bloques.reduce((a, b) => a + b.preguntas.length, 0);
    $('tr-siguiente').innerHTML = `<div class="siguiente-info"><b>Siguiente: ${esc(sig.nombre)}</b><br>${n} ítems · ${conTiempo(sig) ? fmt(dur(sig)) : 'sin límite de tiempo'}` +
      (sig.bloques.length > 1 ? `<br><small>${sig.bloques.map(b => esc(b.nombre)).join(' · ')}</small>` : '') +
      (conTiempo(sig) ? '<br><small>El cronómetro empieza cuando pulses el botón.</small>' : '') + '</div>';
    $('btn-siguiente-prueba').textContent = 'Comenzar ' + sig.nombre;
    $('btn-siguiente-prueba').onclick = () => iniciarPrueba(pi + 1);
    mostrar('pant-transicion');
  }

  /* ---------------------- Resultados ---------------------- */
  function nivelAcad(pct) {
    return pct < 40 ? ['Inicial', 'n-inicial'] : pct < 60 ? ['En desarrollo', 'n-desarrollo'] : pct < 80 ? ['Satisfactorio', 'n-satisfactorio'] : ['Destacado', 'n-destacado'];
  }

  function calcular() {
    const bloques = [], subtotales = {};
    PRUEBAS.forEach(p => {
      if (p.tipo !== 'academica') return;
      let A = 0, T = 0;
      p.bloques.forEach(b => {
        let a = 0, resp = 0; const fall = [];
        b.preguntas.forEach(q => {
          const r = S.respuestas[q.id];
          if (r !== undefined) resp++;
          if (r !== undefined && r === claveDe(q)) a++;
          else if (!fall.includes(q.subtema)) fall.push(q.subtema);
        });
        const t = b.preguntas.length, pct = t ? Math.round(a * 100 / t) : 0, nv = nivelAcad(pct);
        bloques.push({ id: b.id, prueba: p.nombre, nombre: b.nombre, aciertos: a, total: t, respondidas: resp, pct, nivel: nv[0], clase: nv[1], subtemasFallados: fall });
        A += a; T += t;
      });
      subtotales[p.id] = { nombre: p.nombre, aciertos: A, total: T, pct: T ? Math.round(A * 100 / T) : 0 };
    });
    const A = bloques.reduce((s, b) => s + b.aciertos, 0), T = bloques.reduce((s, b) => s + b.total, 0);
    const global = T ? Math.round(A * 1000 / T) : 0;

    const acc = {};
    PRUEBAS.filter(p => p.tipo === 'emocional').forEach(p => p.bloques.forEach(b => b.preguntas.forEach(q => {
      const d = acc[q.dimension] || (acc[q.dimension] = { s: 0, min: 0, max: 0, n: 0 });
      const r = S.respuestas[q.id]; if (r === undefined) return;
      if (q.tipo === 'likert') { d.s += q.inversa ? 6 - r : r; d.min += 1; d.max += 5; }
      else { const ps = q.opciones.map(o => o.p); d.s += q.opciones[r].p; d.min += Math.min(...ps); d.max += Math.max(...ps); }
      d.n++;
    })));
    const emocional = Object.keys(BANCO.dimensiones).map(k => {
      const info = BANCO.dimensiones[k], d = acc[k];
      if (!d || !d.n) return { id: k, nombre: info.nombre, pct: null, nivel: 'Sin datos', clase: '', texto: 'No se respondieron ítems de esta dimensión.', tip: info.tip };
      const pct = Math.round((d.s - d.min) * 100 / ((d.max - d.min) || 1)), lv = pct < 40 ? 'bajo' : pct < 70 ? 'medio' : 'alto';
      return { id: k, nombre: info.nombre, pct, nivel: lv[0].toUpperCase() + lv.slice(1), clase: 'n-' + lv, texto: info[lv], tip: info.tip };
    });

    const fortalezas = [...bloques].sort((x, y) => y.pct - x.pct).filter(b => b.pct >= 60).slice(0, 3);
    const prioridades = [...bloques].sort((x, y) => x.pct - y.pct).filter(b => b.pct < 80).slice(0, 3);
    const tiempos = PRUEBAS.map((p, i) => {
      const pr = S.pruebas[i];
      return { prueba: p.nombre, usado: fmt(pr.inicioMs && pr.finMs ? pr.finMs - pr.inicioMs : 0), asignado: conTiempo(p) ? fmt(dur(p)) : 'sin límite' };
    });

    const reco = [];
    reco.push(global >= 800 ? 'Tu desempeño global es destacado. Sigue practicando con simulacros cronometrados para sostener el nivel hasta el día de la prueba.'
      : global >= 600 ? 'Tienes una base sólida. Con un refuerzo enfocado en tus áreas prioritarias puedes subir tu puntaje de forma notable.'
        : global >= 400 ? 'Tus conocimientos están en desarrollo. Te conviene un plan de estudio estructurado y constante, empezando por los bloques señalados como prioridad.'
          : 'Necesitas fortalecer las bases antes de la prueba de admisión. Un acompañamiento guiado y la práctica diaria te ayudarán a avanzar más rápido.');
    prioridades.forEach(b => { if (BANCO.recomendaciones[b.id]) reco.push(`<b>${esc(b.nombre)}:</b> ${esc(BANCO.recomendaciones[b.id])}`); });
    const emoBaja = emocional.filter(e => e.pct !== null && e.pct < 70).sort((x, y) => x.pct - y.pct)[0];
    if (emoBaja) reco.push(`<b>${esc(emoBaja.nombre)}:</b> ${esc(emoBaja.tip)}`);
    reco.push(`En el ${esc(CONFIG.INSTITUCION)} podemos acompañarte con un plan personalizado a partir de este diagnóstico. ¡${esc(CONFIG.ESLOGAN)}!`);

    return { bloques, subtotales, aciertos: A, total: T, global, nivelGlobal: nivelAcad(global / 10)[0], emocional, fortalezas, prioridades, tiempos, recomendaciones: reco };
  }

  function finalizar() {
    S.finMs = ahora(); S.fase = 'finalizada';
    S.resultados = calcular();
    S.finalEncolado = true;
    guardar(); sincronizar(true);
    const h = leer(LS_HIST) || []; h.push({ sesionId: S.sesionId, estudiante: S.estudiante, fecha: S.fechaTexto, global: S.resultados.global }); escribir(LS_HIST, h.slice(-100));
    encolar(payloadFinal());
    mostrarResultados();
  }

  function mostrarResultados() {
    $('informe').innerHTML = htmlInforme(S.resultados);
    pintarEnvio();
    mostrar('pant-resultados');
    // informes sin confirmación (incluidos los anteriores a este cambio): se vuelven a enviar
    if (!S.envioConfirmado && !S.envioRechazado) encolar(payloadFinal());
  }

  function htmlInforme(R) {
    const e = S.estudiante, ps = S.pruebas.map(x => x);
    const sub = R.subtotales;
    const datos = [
      ['Simulador', CONFIG.SIMULADOR], ['Estudiante', `${e.apellidos} ${e.nombres}`], ['Cédula', e.cedula || '—'], ['Colegio de procedencia', e.colegio],
      ['Universidad a la que aspira', e.universidad || '—'], ['Carrera de interés', e.carrera || '—'],
      ['Fecha', S.fechaTexto], ['Horario', `${fHora.format(new Date(ps[0].inicioMs || S.inicioMs))} – ${fHora.format(new Date(S.finMs))}`],
      ['Código de evaluación', S.sesionId], ['Salidas de la evaluación (cambios de pestaña)', String(S.salidasPestana)]
    ];
    const filaBloques = R.bloques.map(b => `<tr><td>${esc(b.nombre)}<br><small>${esc(b.prueba)}</small></td><td class="num">${b.aciertos}/${b.total}</td><td class="num">${b.pct} %</td><td><span class="nivel ${b.clase}">${b.nivel}</span></td></tr>`).join('');
    const barras = R.bloques.map(b => `<div class="barra"><span>${esc(b.nombre)}</span><span class="pista"><i class="${b.pct < 40 ? 'bajo' : b.pct < 60 ? 'medio' : ''}" style="width:${b.pct}%"></i><span class="meta60"></span></span><b>${b.pct}%</b></div>`).join('');
    const lista = (arr, vacio) => arr.length ? '<ul>' + arr.map(b => `<li><b>${esc(b.nombre)}</b> (${b.pct} %)` + (b.subtemasFallados && b.subtemasFallados.length && b.pct < 80 ? `<br><small>Reforzar: ${b.subtemasFallados.map(esc).join(', ')}</small>` : '') + '</li>').join('') + '</ul>' : `<p>${vacio}</p>`;
    const emo = R.emocional.map(d => `<tr><td><b>${esc(d.nombre)}</b></td><td><span class="nivel ${d.clase}">${esc(d.nivel)}</span></td><td>${esc(d.texto)}<br><small><b>Sugerencia:</b> ${esc(d.tip)}</small></td></tr>`).join('');
    const tiempos = R.tiempos.map(t => `${esc(t.prueba)}: ${t.usado} de ${t.asignado}`).join(' · ');

    return `
      <div class="inf-cab">
        <div class="marca-logo"><img src="assets/logo.jpg" alt="Logo" onerror="this.parentNode.classList.add('sin-img');this.remove()"><div class="fallback"><span class="fb1">EQUINOCCIO</span><span class="fb2">Pre-universitario</span></div></div>
        <div class="tit"><h2>Informe diagnóstico · Simulador de Admisión Universitaria</h2><p>«${esc(CONFIG.ESLOGAN)}»</p></div>
      </div>
      <div class="datos">${datos.map(([k, v]) => `<div><span>${k}:</span> <b>${esc(v)}</b></div>`).join('')}</div>

      <div class="kpis evitar-corte">
        <div class="kpi"><small>Puntaje global referencial</small><b>${R.global}</b> / 1000<br><small>${R.nivelGlobal}</small></div>
        <div class="kpi oro"><small>${esc(sub.psico ? sub.psico.nombre : 'Psicotécnica')}</small><b>${sub.psico ? sub.psico.pct : 0} %</b><br><small>${sub.psico ? sub.psico.aciertos + '/' + sub.psico.total : ''} aciertos</small></div>
        <div class="kpi"><small>${esc(sub.conoc ? sub.conoc.nombre : 'Conocimientos')}</small><b>${sub.conoc ? sub.conoc.pct : 0} %</b><br><small>${sub.conoc ? sub.conoc.aciertos + '/' + sub.conoc.total : ''} aciertos</small></div>
      </div>
      <p class="nota-barras">El puntaje sobre 1000 es una referencia interna de Equinoccio (aciertos/total × 1000) y no equivale a un puntaje oficial de la UCE ni de la EPN.</p>

      <div class="evitar-corte">
        <h3>Resultados por bloque</h3>
        <div class="tabla-envoltura"><table class="tabla"><thead><tr><th>Bloque</th><th class="num">Aciertos</th><th class="num">%</th><th>Nivel</th></tr></thead><tbody>${filaBloques}</tbody></table></div>
      </div>
      <div class="evitar-corte">
        <h3>Desempeño por materia</h3>
        <div class="barras">${barras}</div>
        <p class="nota-barras">La línea vertical marca el 60 %, nivel mínimo recomendado para llegar con seguridad a la prueba de admisión.</p>
      </div>
      <div class="dos-col evitar-corte" style="margin-top:14px">
        <div class="caja fuerte"><h4>Fortalezas</h4>${lista(R.fortalezas, 'Aún no se identifican bloques con 60 % o más. ¡Con práctica aparecerán pronto!')}</div>
        <div class="caja mejora"><h4>Prioridades de refuerzo</h4>${lista(R.prioridades, 'Todos tus bloques están en nivel destacado. ¡Excelente!')}</div>
      </div>
      <div class="evitar-corte">
        <h3>Perfil emocional</h3>
        <div class="tabla-envoltura"><table class="tabla"><thead><tr><th>Dimensión</th><th>Nivel</th><th>Interpretación</th></tr></thead><tbody>${emo}</tbody></table></div>
        <p class="aviso-emo">Resultado orientativo; no constituye un diagnóstico psicológico. Si algo de este perfil te preocupa, conversa con el equipo de Psicología y Orientación de Equinoccio.</p>
      </div>
      <div class="evitar-corte">
        <h3>Recomendaciones</h3>
        <div class="reco">${R.recomendaciones.map(t => `<p>${t}</p>`).join('')}</div>
      </div>
      <p class="nota-barras" style="margin-top:10px"><b>Tiempo empleado:</b> ${tiempos}</p>
      <div class="inf-pie"><span><b>${esc(CONFIG.INSTITUCION)}</b> · ${esc(CONFIG.DIRECCION)}</span><span>Documento confidencial · uso académico y de orientación</span></div>`;
  }

  /* ---------------------- PDF / impresión ---------------------- */
  function nombreArchivo() {
    return ('Diagnostico_' + S.estudiante.apellidos + '_' + S.estudiante.nombres).normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^A-Za-z0-9]+/g, '_') + '.pdf';
  }
  function imprimir() { try { window.print(); } catch (e) { toast('Este navegador no permite imprimir desde aquí.', 'alerta'); } }
  function descargarPDF() {
    if (!window.html2pdf) { toast('Se abrirá la ventana de impresión: elige «Guardar como PDF».'); imprimir(); return; }
    toast('Generando el PDF…');
    window.html2pdf().set({
      margin: [10, 10, 12, 10], filename: nombreArchivo(),
      image: { type: 'jpeg', quality: 0.95 },
      html2canvas: { scale: 2, useCORS: true, backgroundColor: '#ffffff' },
      jsPDF: { unit: 'mm', format: 'a4', orientation: 'portrait' },
      pagebreak: { mode: ['css', 'legacy'], avoid: ['.evitar-corte', 'tr'] }
    }).from($('informe')).save().catch(() => { toast('No se pudo generar el PDF; usa «Imprimir» > Guardar como PDF.', 'alerta'); });
  }

  /* ---------------------- Envío (Google Apps Script) ---------------------- */
  const urlOk = () => /^https:\/\/script\.google(usercontent)?\.com\//.test(CONFIG.URL_APPS_SCRIPT);
  const cola = () => leer(LS_COLA) || [];
  function base() { return { simulador: CONFIG.SIMULADOR, sesionId: S.sesionId, dispositivo: DISPOSITIVO, estudiante: S.estudiante, fecha: S.fechaTexto, enviadoEn: new Date().toISOString() }; }
  function payloadParcial(pi) {
    const p = PRUEBAS[pi], resp = {}; let tot = 0, res = 0;
    p.bloques.forEach(b => b.preguntas.forEach(q => { tot++; if (respondida(q.id)) { res++; resp[q.id] = S.respuestas[q.id]; } }));
    return { ...base(), tipo: 'parcial', prueba: p.id, pruebaNombre: p.nombre, respondidas: res, total: tot, respuestas: resp };
  }
  function payloadFinal() {
    const R = S.resultados;
    return {
      ...base(), tipo: 'final', prueba: '',
      inicio: fHora.format(new Date(S.pruebas[0].inicioMs || S.inicioMs)), fin: fHora.format(new Date(S.finMs)),
      global: R.global, nivelGlobal: R.nivelGlobal, subtotales: R.subtotales,
      bloques: R.bloques.map(b => ({ id: b.id, nombre: b.nombre, prueba: b.prueba, aciertos: b.aciertos, total: b.total, pct: b.pct, nivel: b.nivel, subtemasFallados: b.subtemasFallados })),
      emocional: R.emocional.map(d => ({ nombre: d.nombre, pct: d.pct, nivel: d.nivel, texto: d.texto, tip: d.tip })),
      fortalezas: R.fortalezas.map(b => b.nombre), prioridades: R.prioridades.map(b => b.nombre),
      recomendaciones: R.recomendaciones.map(t => t.replace(/<[^>]+>/g, '')),
      tiempos: R.tiempos, salidasPestana: S.salidasPestana, respuestas: S.respuestas
    };
  }
  function encolar(payload) {
    const c = cola(), clave = payload.sesionId + '|' + payload.tipo + '|' + (payload.prueba || '');
    if (!c.some(x => x.clave === clave)) { c.push({ clave, payload }); escribir(LS_COLA, c); }
    procesarCola();
  }
  async function procesarCola() {
    if (enviando) return;
    let c = cola();
    if (!c.length || !urlOk() || !navigator.onLine) { pintarEnvio(); return; }
    enviando = true;
    try {
      while (c.length) {
        const actual = c[0];
        const r = await fetch(CONFIG.URL_APPS_SCRIPT, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify(actual.payload) });
        const resp = (await r.text()).trim();
        const guardado = resp === 'ok' || resp === 'duplicado';
        // cualquier otra respuesta (servidor ocupado o con error): se queda en cola y se reintenta
        if (!guardado && !resp.startsWith('rechazado')) break;
        if (S && actual.clave.startsWith(S.sesionId + '|final')) {
          if (guardado) S.envioConfirmado = true; else S.envioRechazado = true;
          escribir(LS_ESTADO, S);
        }
        c = cola().filter(x => x.clave !== actual.clave); escribir(LS_COLA, c);
      }
    } catch (e) { /* sin red: se reintenta más tarde */ }
    finally { enviando = false; pintarEnvio(); }
  }
  function pintarEnvio() {
    const el = $('estado-envio'); if (!el || !S || S.fase !== 'finalizada') return;
    const pendiente = cola().some(x => x.clave.startsWith(S.sesionId + '|final'));
    if (!urlOk()) { el.className = 'estado-envio nc'; el.textContent = 'El envío automático por correo aún no está configurado. Descarga el PDF y entrégalo a tu docente.'; }
    else if (S.envioRechazado) { el.className = 'estado-envio nc'; el.textContent = 'No se pudo enviar el resultado. Descarga el PDF y entrégalo a tu docente.'; }
    else if (!pendiente && S.envioConfirmado) { el.className = 'estado-envio ok'; el.textContent = '✓ Resultados enviados a la institución.'; }
    else { el.className = 'estado-envio pend'; el.textContent = navigator.onLine ? 'Enviando resultados a la institución… No cierres la página hasta ver el ✓; descarga también tu PDF.' : 'Sin conexión: los resultados se enviarán solos al recuperar internet. Si cierras la página, vuelve a abrirla en este equipo.'; }
  }

  /* ---------------------- Copia en línea y otro dispositivo ---------------------- */
  // Consulta (GET) al Apps Script. Devuelve el JSON o null si no hubo respuesta.
  async function consultar(params) {
    if (!urlOk() || !navigator.onLine) return null;
    const ctrl = new AbortController(), t = setTimeout(() => ctrl.abort(), 12000);
    try {
      const r = await fetch(CONFIG.URL_APPS_SCRIPT + '?' + new URLSearchParams(params).toString(), { signal: ctrl.signal });
      const j = await r.json();
      if (j && j.ahora) fijarHoraServidor(j.ahora);
      return j;
    } catch (e) { return null; } finally { clearTimeout(t); }
  }
  function datosEstado() {
    return JSON.stringify({
      tipo: 'estado', simulador: CONFIG.SIMULADOR, cedula: S.estudiante.cedula, codigo: S.codigo, dispositivo: DISPOSITIVO, sesionId: S.sesionId,
      fase: S.fase, nombre: S.estudiante.apellidos + ' ' + S.estudiante.nombres, colegio: S.estudiante.colegio, estado: S
    });
  }
  // Envía la copia del avance (como máximo cada 60 s, o de inmediato si forzar = true)
  async function sincronizar(forzar) {
    if (!S || !S.codigo || !S.estudiante.cedula || !urlOk() || !navigator.onLine) return;
    if (!forzar && (!sucio || Date.now() - ultimaSync < INTERVALO_SYNC)) return;
    sucio = false; ultimaSync = Date.now();
    try {
      await fetch(CONFIG.URL_APPS_SCRIPT, { method: 'POST', mode: 'no-cors', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: datosEstado() });
    } catch (e) { sucio = true; }
  }
  function sincronizarAlSalir() {
    if (!S || !S.codigo || !urlOk() || !navigator.sendBeacon) return;
    try { navigator.sendBeacon(CONFIG.URL_APPS_SCRIPT, new Blob([datosEstado()], { type: 'text/plain;charset=utf-8' })); } catch (e) { }
  }
  // ¿Siguen siendo este equipo el que tiene la evaluación?
  async function verificarDispositivo() {
    if (!S || !S.codigo || S.fase === 'finalizada' || !urlOk()) return;
    const r = await consultar({ accion: 'verificar', simulador: CONFIG.SIMULADOR, cedula: S.estudiante.cedula, sesion: S.sesionId, dispositivo: DISPOSITIVO });
    if (r && r.ok && r.vigente === false) trasladada();
  }
  async function trasladada() {
    clearInterval(intervalo);
    S = null;
    try { localStorage.removeItem(LS_ESTADO); } catch (e) { }
    $('form-datos').reset(); $('fecha-hoy').textContent = fFecha.format(new Date());
    mostrar('pant-inicio');
    await modal({
      titulo: 'Tu evaluación continúa en otro dispositivo',
      texto: '<p>Esta evaluación se abrió en otro equipo con tu cédula y tu código. Para que no se mezclen las respuestas, aquí se cerró.</p><p>Si no fuiste tú, avisa de inmediato a tu docente.</p>',
      si: 'Entendido', no: ''
    });
  }
  async function abrirRecuperar(cedulaPrevia, mensaje) {
    const ok = await modal({
      titulo: 'Continuar mi evaluación',
      texto: `<p>Escribe tu cédula y el código de 4 dígitos que apareció al empezar la evaluación.</p>
        <label class="campo">Cédula o pasaporte<input id="r-cedula" maxlength="15" autocomplete="off" value="${esc(cedulaPrevia || '')}"></label>
        <label class="campo">Código de recuperación<input id="r-codigo" inputmode="numeric" maxlength="4" autocomplete="off"></label>
        <p class="error" role="alert">${esc(mensaje || '')}</p>`,
      si: 'Continuar', no: 'Cancelar'
    });
    if (!ok) return;
    const cedula = limpiarDoc($('r-cedula').value), codigo = $('r-codigo').value.replace(/\D/g, '');
    if (cedula.length < 5 || cedula.length > 15) return abrirRecuperar(cedula, 'Escribe tu número de cédula o pasaporte.');
    if (!/^\d{4}$/.test(codigo)) return abrirRecuperar(cedula, 'El código debe tener 4 dígitos.');
    toast('Buscando tu evaluación…');
    const r = await consultar({ accion: 'recuperar', simulador: CONFIG.SIMULADOR, cedula, codigo, dispositivo: DISPOSITIVO });
    if (!r) return abrirRecuperar(cedula, navigator.onLine ? 'No se pudo conectar con el servidor. Intenta de nuevo en unos segundos.' : 'Necesitas conexión a internet para continuar en este dispositivo.');
    if (!r.ok) {
      const msg = {
        no_existe: 'No encontramos una evaluación con esa cédula.',
        codigo: 'El código no es correcto. Revísalo o pide ayuda a tu docente.'
      }[r.motivo] || 'No se pudo recuperar la evaluación.';
      return abrirRecuperar(cedula, msg);
    }
    const est = r.estado;
    if (!estadoCompatible(est)) { await modal({ titulo: 'No se puede continuar', texto: '<p>La evaluación se creó con otra versión del banco de preguntas. Pide ayuda a tu docente.</p>', si: 'Entendido', no: '' }); return; }
    clearInterval(intervalo);
    S = est; S.dispositivo = DISPOSITIVO;
    guardar(); sincronizar(true);
    toast('¡Listo! Continúas donde te quedaste.');
    reanudar();
  }
  function estadoCompatible(e) {
    if (!e || e.version !== 1 || !e.estudiante || !e.orden) return false;
    return !Object.keys(PREG).some(id => { const b = PREG[id].b; return !e.orden[b.id] || !e.orden[b.id].includes(id); });
  }

  /* ---------------------- Reanudar / nueva ---------------------- */
  function reanudar() {
    const pi = S.pruebaActual, pr = S.pruebas[pi];
    if (S.fase === 'examen') { if (pr.limiteMs && ahora() >= pr.limiteMs) cerrarPrueba(pi, true); else abrirExamen(); }
    else if (S.fase === 'transicion') mostrarTransicion(pi, false);
    else if (S.fase === 'instrucciones') irInstrucciones();
    else if (S.fase === 'finalizada') mostrarResultados();
  }
  async function nuevaEvaluacion(desdeReanudar) {
    const ok = await modal({
      titulo: '¿Empezar una evaluación nueva?',
      texto: S && S.fase === 'finalizada'
        ? '<p>Se cerrará el informe en pantalla. Asegúrate de haber descargado el PDF.</p>'
        : `<p>Se borrará de este equipo el avance de <b>${esc(nombreCompleto())}</b>. Esta acción no se puede deshacer.</p>`,
      si: 'Sí, empezar de nuevo', no: 'Cancelar'
    });
    if (!ok) { if (desdeReanudar) preguntarReanudar(); return; }
    clearInterval(intervalo);
    try { localStorage.removeItem(LS_ESTADO); } catch (e) { }
    S = null; $('form-datos').reset(); $('fecha-hoy').textContent = fFecha.format(new Date());
    mostrar('pant-inicio');
  }
  async function preguntarReanudar() {
    const ok = await modal({
      titulo: 'Tienes una evaluación en curso',
      texto: `<p>Estudiante: <b>${esc(nombreCompleto())}</b><br>Colegio: ${esc(S.estudiante.colegio)}<br>Fecha: ${esc(S.fechaTexto)}</p><p>Recuerda: el cronómetro siguió corriendo mientras la página estuvo cerrada.</p>`,
      si: 'Continuar', no: 'Empezar una nueva'
    });
    if (ok) reanudar(); else nuevaEvaluacion(true);
  }

  /* ---------------------- Eventos ---------------------- */
  function enlazar() {
    $('form-datos').addEventListener('submit', enviarFormulario);
    $('btn-comenzar').addEventListener('click', () => iniciarPrueba(0));
    $('ex-pregunta').addEventListener('click', clicPregunta);
    $('ex-bloques').addEventListener('click', e => { const b = e.target.closest('[data-b]'); if (!b) return; S.pos = { b: Number(b.dataset.b), i: 0 }; guardar(); renderExamen(); });
    $('ex-navgrid').addEventListener('click', e => { const b = e.target.closest('[data-i]'); if (!b) return; S.pos.i = Number(b.dataset.i); guardar(); renderPregunta(); renderNav(); });
    $('btn-finalizar-prueba').addEventListener('click', pedirFinalizar);
    $('btn-pdf').addEventListener('click', descargarPDF);
    $('btn-imprimir').addEventListener('click', imprimir);
    $('btn-nueva').addEventListener('click', () => nuevaEvaluacion(false));
    $('btn-recuperar').addEventListener('click', () => abrirRecuperar(limpiarDoc(val('f-cedula'))));

    document.addEventListener('keydown', e => {
      if (!S || S.fase !== 'examen' || !$('modal').hidden || /INPUT|SELECT|TEXTAREA/.test(document.activeElement.tagName)) return;
      if (e.key === 'ArrowRight') mover(1); else if (e.key === 'ArrowLeft') mover(-1);
    });
    document.addEventListener('visibilitychange', () => {
      if (!S || S.fase !== 'examen') return;
      // Se cuenta al VOLVER a la pestaña, para no contar como salida una recarga de la página.
      if (document.hidden) { salioPestana = true; guardar(); sincronizarAlSalir(); }
      else if (salioPestana) {
        salioPestana = false; S.salidasPestana++; guardar(); tick();
        if ($('modal').hidden) modal({
          titulo: '⚠ Advertencia: saliste de la evaluación',
          texto: `<p>Cambiar de pestaña, de ventana o de aplicación durante la evaluación <b>se considera un posible intento de trampa</b> y queda registrado en tu informe y en el reporte que recibe la institución.</p><p class="cuenta-salidas">Salidas registradas: <b>${S.salidasPestana}</b></p>` +
            (S.pruebas[S.pruebaActual].limiteMs ? '<p>El cronómetro <b>no se detuvo</b>.</p>' : '') + '<p>Continúa sin salir de esta página.</p>',
          si: 'Entendido, continuar', no: ''
        });
      }
    });
    ['copy', 'cut', 'contextmenu'].forEach(ev => document.addEventListener(ev, e => { if (S && S.fase === 'examen' && e.target.closest && e.target.closest('#ex-pregunta')) e.preventDefault(); }));
    window.addEventListener('offline', () => { pintarGuardado(true); toast('Sin conexión. Puedes seguir: tus respuestas se guardan en este equipo.', 'dorado'); pintarEnvio(); });
    window.addEventListener('online', () => { pintarGuardado(true); toast('Conexión recuperada.'); procesarCola(); sincronizar(true); });
    window.addEventListener('pagehide', () => { guardar(); sincronizarAlSalir(); });
    setInterval(procesarCola, 30000);
    setInterval(() => sincronizar(false), 15000);
    setInterval(verificarDispositivo, INTERVALO_VERIF);
  }

  function iniciar() {
    $('fecha-hoy').textContent = fFecha.format(new Date());
    enlazar();
    S = leer(LS_ESTADO);
    // si el banco cambió desde que se empezó, la evaluación guardada no es compatible
    if (!estadoCompatible(S)) S = null;
    $('btn-recuperar').hidden = !urlOk();
    if (urlOk()) consultar({ accion: 'hora' });
    procesarCola();
    if (!S) { mostrar('pant-inicio'); return; }
    if (S.fase === 'finalizada') { mostrarResultados(); return; }
    if (S.fase === 'instrucciones') { irInstrucciones(); return; }
    mostrar('pant-inicio');
    preguntarReanudar();
  }

  iniciar();
})();
