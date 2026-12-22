/**
 * Simulador de Admisión · Preuniversitario Equinoccio
 * Backend gratuito en Google Apps Script
 * - Guarda cada avance y cada resultado en una Hoja de Google.
 * - Envía el informe final en PDF a CORREO_DESTINO.
 * - Guarda una copia en línea de cada evaluación (pestaña "Sesiones") para que el
 *   estudiante pueda continuar en otro dispositivo con su cédula y su código de 4 dígitos.
 * - Un mismo script atiende a VARIOS simuladores: cada uno envía su nombre (CONFIG.SIMULADOR
 *   en app.js) y las sesiones se separan por cédula + simulador.
 *
 * Instalación: ver LEEME.md (sección "Configurar el envío por correo").
 */

const CORREO_DESTINO = 'edwiningav@gmail.com';
const URL_LOGO = 'https://edwiningav-gif.github.io/simulador-equinoccio/assets/logo.jpg'; // logo del correo (déjalo vacío '' si no quieres logo)
const SIMULADOR_POR_DEFECTO = 'Simulador Equinoccio'; // para envíos sin nombre de simulador

const HORAS_ABANDONO = 6;        // una evaluación sin actividad por más de 6 h se considera abandonada

/* ===================== Consultas (GET) ===================== */
function doGet(e) {
  const p = (e && e.parameter) || {};
  const ahora = Date.now();
  if (!p.accion) return ContentService.createTextOutput('Servicio del Simulador Equinoccio activo.');
  try {
    if (p.accion === 'hora') return json_({ ok: true, ahora: ahora });
    const cedula = limpiarDoc_(p.cedula);
    if (!cedula) return json_({ ok: false, motivo: 'cedula', ahora: ahora });
    const sim = nombreSim_(p.simulador);
    const sh = hojaSesiones_();

    if (p.accion === 'existe') {
      const fila = buscarFila_(sh, cedula, sim);
      if (!fila) return json_({ ok: true, existe: false, ahora: ahora });
      const f = leerFila_(sh, fila);
      return json_({ ok: true, existe: true, enCurso: f.fase !== 'finalizada' && !abandonada_(f, ahora), ahora: ahora });
    }

    if (p.accion === 'verificar') {
      const fila = buscarFila_(sh, cedula, sim);
      if (!fila) return json_({ ok: true, existe: false, ahora: ahora });
      const f = leerFila_(sh, fila);
      // solo se invalida si es la MISMA evaluación y ahora la tiene otro dispositivo
      const vigente = !(f.sesion === p.sesion && f.disp !== p.dispositivo);
      return json_({ ok: true, existe: true, vigente: vigente, ahora: ahora });
    }

    if (p.accion === 'recuperar') {
      const lock = LockService.getScriptLock();
      lock.waitLock(25000);
      try {
        const fila = buscarFila_(sh, cedula, sim);
        if (!fila) return json_({ ok: false, motivo: 'no_existe', ahora: ahora });
        const f = leerFila_(sh, fila);
        if (String(p.codigo || '') !== f.codigo) return json_({ ok: false, motivo: 'codigo', ahora: ahora });
        // código correcto: este dispositivo pasa a ser el dueño de la evaluación
        sh.getRange(fila, COL.disp, 1, 2).setValues([[String(p.dispositivo || ''), new Date()]]);
        return json_({ ok: true, estado: JSON.parse(f.estado), ahora: ahora });
      } finally {
        lock.releaseLock();
      }
    }
    return json_({ ok: false, motivo: 'accion', ahora: ahora });
  } catch (err) {
    console.error(err);
    return json_({ ok: false, motivo: 'error', detalle: String(err), ahora: ahora });
  }
}

/* ===================== Envíos (POST) ===================== */
function doPost(e) {
  const lock = LockService.getScriptLock();
  lock.waitLock(25000);
  try {
    const d = JSON.parse(e.postData.contents);
    if (d.tipo === 'estado') return texto_(guardarEstado_(d));

    const clave = [d.sesionId, d.tipo, d.prueba || ''].join('|');
    const ss = SpreadsheetApp.getActiveSpreadsheet();

    if (d.tipo === 'final') {
      if (!esDuenio_(d)) return texto_('rechazado: otro dispositivo');
      const sh = hoja_(ss, 'Resultados', cabeceraResultados_(d));
      const repetido = yaExiste_(sh, clave);
      if (!repetido) { sh.appendRow(filaResultados_(d, clave)); SpreadsheetApp.flush(); }
      // si el correo falla, el resultado ya está guardado y reenviarPendientes() lo vuelve a intentar
      intentarCorreo_(ss, d, clave);
      if (repetido) return texto_('duplicado');
    } else {
      const sh = hoja_(ss, 'Avances', ['Clave', 'Recibido', 'Simulador', 'Estudiante', 'Cédula', 'Colegio', 'Fecha', 'Prueba', 'Respondidas', 'Total', 'Respuestas (JSON)']);
      if (yaExiste_(sh, clave)) return texto_('duplicado');
      sh.appendRow([clave, new Date(), nombreSim_(d.simulador), d.estudiante.apellidos + ' ' + d.estudiante.nombres, "'" + (d.estudiante.cedula || ''), d.estudiante.colegio,
        d.fecha, d.pruebaNombre, d.respondidas, d.total, JSON.stringify(d.respuestas)]);
    }
    return texto_('ok');
  } catch (err) {
    console.error(err);
    return texto_('error: ' + err);
  } finally {
    lock.releaseLock();
  }
}

/* ---------- Copia en línea (pestaña Sesiones) ---------- */
const COL = { cedula: 1, simulador: 2, codigo: 3, sesion: 4, disp: 5, act: 6, nombre: 7, colegio: 8, fase: 9, estado: 10 };
const NCOL = 10;

function nombreSim_(v) {
  const s = String(v || '').trim().slice(0, 80);
  return s || SIMULADOR_POR_DEFECTO;
}

// Cédula o pasaporte: solo letras y números, en mayúsculas (5 a 15 caracteres)
function limpiarDoc_(v) {
  const d = String(v || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
  return d.length >= 5 && d.length <= 15 ? d : '';
}

function hojaSesiones_() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let sh = ss.getSheetByName('Sesiones');
  if (!sh) {
    sh = hoja_(ss, 'Sesiones', ['Cédula / pasaporte', 'Simulador', 'Código', 'Sesión', 'Dispositivo', 'Actualizado', 'Estudiante', 'Colegio', 'Fase', 'Estado (JSON)']);
    sh.getRange('A:C').setNumberFormat('@');   // cédula, simulador y código como texto (conserva ceros iniciales)
  }
  return sh;
}
// Busca la fila de una cédula en un simulador concreto
function buscarFila_(sh, cedula, simulador) {
  const n = sh.getLastRow();
  if (n < 2) return null;
  const sim = nombreSim_(simulador);
  const datos = sh.getRange(2, COL.cedula, n - 1, 2).getValues();
  for (let i = 0; i < datos.length; i++) {
    if (String(datos[i][0]) === cedula && String(datos[i][1]) === sim) return i + 2;
  }
  return null;
}
function leerFila_(sh, fila) {
  const v = sh.getRange(fila, 1, 1, NCOL).getValues()[0];
  return {
    cedula: String(v[0]), simulador: String(v[1]), codigo: String(v[2]), sesion: String(v[3]), disp: String(v[4]),
    act: v[5] ? new Date(v[5]).getTime() : 0, fase: String(v[8]), estado: v[9]
  };
}
function abandonada_(f, ahora) { return (ahora - f.act) > HORAS_ABANDONO * 3600000; }

function guardarEstado_(d) {
  const cedula = limpiarDoc_(d.cedula);
  if (!cedula || !/^\d{4}$/.test(String(d.codigo || ''))) return 'datos inválidos';
  const sh = hojaSesiones_();
  const sim = nombreSim_(d.simulador);
  const valores = [cedula, sim, String(d.codigo), d.sesionId, d.dispositivo, new Date(), d.nombre, d.colegio, d.fase, JSON.stringify(d.estado)];
  const fila = buscarFila_(sh, cedula, sim);
  if (!fila) {
    const nueva = sh.getLastRow() + 1;
    sh.getRange(nueva, 1, 1, 3).setNumberFormat('@');
    sh.getRange(nueva, 1, 1, NCOL).setValues([valores]);
    return 'creada';
  }
  const f = leerFila_(sh, fila);
  if (f.sesion === d.sesionId) {
    // misma evaluación: solo escribe el dispositivo que la tiene y con el código correcto
    if (f.disp !== d.dispositivo || f.codigo !== String(d.codigo)) return 'rechazado: otro dispositivo';
  } else if (f.fase !== 'finalizada' && !abandonada_(f, Date.now())) {
    // hay otra evaluación en curso con esta cédula
    return 'rechazado: evaluación en curso';
  }
  sh.getRange(fila, 1, 1, NCOL).setValues([valores]);
  return 'ok';
}
function esDuenio_(d) {
  const cedula = limpiarDoc_(d.estudiante && d.estudiante.cedula);
  if (!cedula || !d.dispositivo) return true;
  const sh = hojaSesiones_(), fila = buscarFila_(sh, cedula, d.simulador);
  if (!fila) return true;
  const f = leerFila_(sh, fila);
  return !(f.sesion === d.sesionId && f.disp !== d.dispositivo);
}

/* ---------- Hoja de cálculo ---------- */
function hoja_(ss, nombre, cabecera) {
  let sh = ss.getSheetByName(nombre);
  if (!sh) sh = ss.insertSheet(nombre);
  if (sh.getLastRow() === 0) {
    sh.appendRow(cabecera);
    sh.getRange(1, 1, 1, cabecera.length).setFontWeight('bold').setBackground('#0B1F4B').setFontColor('#ffffff');
    sh.setFrozenRows(1);
  }
  return sh;
}
function yaExiste_(sh, clave) {
  const n = sh.getLastRow();
  if (n < 2) return false;
  return sh.getRange(2, 1, n - 1, 1).getValues().some(r => r[0] === clave);
}
function cabeceraResultados_(d) {
  return ['Clave', 'Recibido', 'Simulador', 'Apellidos', 'Nombres', 'Cédula', 'Colegio', 'Universidad', 'Carrera', 'Fecha', 'Inicio', 'Fin',
    'Puntaje /1000', 'Nivel', 'Psicotécnica %', 'Conocimientos %']
    .concat(d.bloques.map(b => b.nombre + ' %'))
    .concat(d.emocional.map(x => x.nombre))
    .concat(['Salidas de la evaluación (posible trampa)', 'Detalle (JSON)']);
}
function filaResultados_(d, clave) {
  const e = d.estudiante, s = d.subtotales || {};
  return [clave, new Date(), nombreSim_(d.simulador), e.apellidos, e.nombres, "'" + (e.cedula || ''), e.colegio, e.universidad, e.carrera, d.fecha, d.inicio, d.fin,
    d.global, d.nivelGlobal, s.psico ? s.psico.pct : '', s.conoc ? s.conoc.pct : '']
    .concat(d.bloques.map(b => b.pct))
    .concat(d.emocional.map(x => x.nivel))
    .concat([d.salidasPestana, JSON.stringify(d)]);
}

/* ---------- Correo con PDF ---------- */
function hojaCorreos_(ss) { return hoja_(ss, 'Correos', ['Clave', 'Enviado']); }

function intentarCorreo_(ss, d, clave) {
  try {
    const sh = hojaCorreos_(ss);
    if (yaExiste_(sh, clave)) return;
    enviarCorreo_(d);
    sh.appendRow([clave, new Date()]);
  } catch (err) {
    console.error('Correo pendiente ' + clave + ': ' + err);
  }
}

/** Se ejecuta sola cada 10 minutos: envía los informes guardados que aún no tienen correo. */
function reenviarPendientes() {
  const lock = LockService.getScriptLock();
  lock.waitLock(25000);
  try {
    const ss = SpreadsheetApp.getActiveSpreadsheet();
    const sh = ss.getSheetByName('Resultados');
    if (!sh || sh.getLastRow() < 2) return;
    sh.getRange(2, 1, sh.getLastRow() - 1, sh.getLastColumn()).getValues().forEach(f => {
      try {
        // el detalle completo es la última celda con contenido de la fila
        const detalle = f.filter(v => v !== '').pop();
        intentarCorreo_(ss, JSON.parse(detalle), f[0]);
      } catch (err) { console.error(err); }
    });
  } finally {
    lock.releaseLock();
  }
}

/** Ejecutar UNA sola vez: marca los resultados antiguos y programa los reintentos. */
function instalarReintentos() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const res = ss.getSheetByName('Resultados'), sh = hojaCorreos_(ss);
  if (res && res.getLastRow() > 1) {
    res.getRange(2, 1, res.getLastRow() - 1, 1).getValues().forEach(r => {
      if (!yaExiste_(sh, r[0])) sh.appendRow([r[0], 'anterior']);
    });
  }
  ScriptApp.getProjectTriggers().filter(t => t.getHandlerFunction() === 'reenviarPendientes').forEach(t => ScriptApp.deleteTrigger(t));
  ScriptApp.newTrigger('reenviarPendientes').timeBased().everyMinutes(10).create();
}

function enviarCorreo_(d) {
  const e = d.estudiante;
  const html = informeHtml_(d);
  const nombre = ('Diagnostico_' + e.apellidos + '_' + e.nombres).replace(/[^A-Za-z0-9áéíóúñÁÉÍÓÚÑ]+/g, '_') + '.pdf';
  const pdf = Utilities.newBlob(html, 'text/html', 'informe.html').getAs('application/pdf').setName(nombre);
  MailApp.sendEmail({
    to: CORREO_DESTINO,
    subject: 'Diagnóstico – ' + nombreSim_(d.simulador) + ' – ' + e.apellidos + ' ' + e.nombres + ' – ' + e.colegio,
    htmlBody: html,
    attachments: [pdf],
    name: 'Simulador Equinoccio'
  });
}

function esc_(s) {
  return String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

function informeHtml_(d) {
  const e = d.estudiante, s = d.subtotales || {};
  const az = '#0B1F4B', oro = '#C8962E';
  const th = `style="background:${az};color:#fff;padding:6px 8px;text-align:left;font-size:12px"`;
  const td = 'style="padding:5px 8px;border-bottom:1px solid #d9dee8;font-size:12px"';
  const filas = d.bloques.map(b => `<tr><td ${td}>${esc_(b.nombre)}</td><td ${td}>${b.aciertos}/${b.total}</td><td ${td}>${b.pct} %</td><td ${td}>${esc_(b.nivel)}</td><td ${td}>${esc_((b.subtemasFallados || []).join(', '))}</td></tr>`).join('');
  const emo = d.emocional.map(x => `<tr><td ${td}><b>${esc_(x.nombre)}</b></td><td ${td}>${esc_(x.nivel)}</td><td ${td}>${esc_(x.texto)}</td></tr>`).join('');
  const reco = (d.recomendaciones || []).map(t => `<li style="margin-bottom:4px">${esc_(t)}</li>`).join('');
  const logo = URL_LOGO ? `<img src="${URL_LOGO}" alt="Equinoccio" style="height:60px">` : `<b style="font-size:22px;color:${az}">EQUINOCCIO</b>`;
  return `<div style="font-family:Arial,Helvetica,sans-serif;color:#1a2233;max-width:720px">
    <table style="width:100%;border-bottom:4px solid ${oro};margin-bottom:10px"><tr>
      <td>${logo}</td>
      <td style="text-align:right"><b style="color:${az};font-size:16px">Informe diagnóstico · Simulador de Admisión</b><br><span style="color:${oro};font-weight:bold">«Juntos, aseguremos tu futuro»</span></td>
    </tr></table>
    <p style="font-size:13px;line-height:1.6">
      <b>Simulador:</b> ${esc_(nombreSim_(d.simulador))}<br>
      <b>Estudiante:</b> ${esc_(e.apellidos)} ${esc_(e.nombres)} · <b>Cédula:</b> ${esc_(e.cedula || '—')}<br>
      <b>Colegio:</b> ${esc_(e.colegio)}<br>
      <b>Universidad / carrera de interés:</b> ${esc_(e.universidad || '—')} / ${esc_(e.carrera || '—')}<br>
      <b>Fecha:</b> ${esc_(d.fecha)} · ${esc_(d.inicio)} – ${esc_(d.fin)}<br>
      <b>Código:</b> ${esc_(d.sesionId)} · <b>Salidas de la evaluación (cambios de pestaña):</b> <span style="${d.salidasPestana > 0 ? 'color:#b4232a;font-weight:bold' : ''}">${esc_(d.salidasPestana)}</span>
    </p>
    <table style="width:100%;border-collapse:collapse;margin:8px 0"><tr>
      <td style="background:${az};color:#fff;padding:10px;width:33%"><small>Puntaje global referencial</small><br><b style="font-size:22px">${d.global}</b> / 1000<br><small>${esc_(d.nivelGlobal)}</small></td>
      <td style="background:${oro};color:${az};padding:10px;width:33%"><small>Psicotécnica</small><br><b style="font-size:22px">${s.psico ? s.psico.pct : 0} %</b></td>
      <td style="background:${az};color:#fff;padding:10px;width:33%"><small>Conocimientos</small><br><b style="font-size:22px">${s.conoc ? s.conoc.pct : 0} %</b></td>
    </tr></table>
    <h3 style="color:${az};font-size:14px">Resultados por bloque</h3>
    <table style="width:100%;border-collapse:collapse"><tr><th ${th}>Bloque</th><th ${th}>Aciertos</th><th ${th}>%</th><th ${th}>Nivel</th><th ${th}>Subtemas a reforzar</th></tr>${filas}</table>
    <h3 style="color:${az};font-size:14px">Perfil emocional</h3>
    <table style="width:100%;border-collapse:collapse"><tr><th ${th}>Dimensión</th><th ${th}>Nivel</th><th ${th}>Interpretación</th></tr>${emo}</table>
    <p style="font-size:11px;color:#5b6578;font-style:italic">Resultado orientativo; no constituye un diagnóstico psicológico.</p>
    <h3 style="color:${az};font-size:14px">Recomendaciones</h3>
    <ul style="font-size:12px">${reco}</ul>
    <p style="font-size:11px;color:#5b6578;border-top:2px solid ${az};padding-top:6px">Preuniversitario Equinoccio · Plaza Apolo, 3.er piso, Cacha XV N5-174 y Capitán Geovanny Calles, Cuatro Esquinas, Calderón, Quito · Documento confidencial.</p>
  </div>`;
}

function texto_(t) {
  return ContentService.createTextOutput(t);
}
function json_(o) {
  return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON);
}

/** Ejecuta esta función una vez desde el editor para autorizar Gmail y Hojas y comprobar el envío. */
function probarEnvio() {
  enviarCorreo_({
    simulador: 'Prueba de correo', sesionId: 'PRUEBA', fecha: 'fecha de prueba', inicio: '08:00', fin: '09:45', global: 650, nivelGlobal: 'Satisfactorio',
    estudiante: { nombres: 'Estudiante', apellidos: 'De Prueba', cedula: '1712345675', colegio: 'Colegio de prueba', universidad: 'UCE', carrera: 'Medicina' },
    subtotales: { psico: { pct: 70 }, conoc: { pct: 60 } },
    bloques: [{ nombre: 'Física', aciertos: 1, total: 2, pct: 50, nivel: 'En desarrollo', subtemasFallados: ['Caída libre'] }],
    emocional: [{ nombre: 'Autorregulación', nivel: 'Medio', texto: 'Texto de prueba.' }],
    recomendaciones: ['Esto es un correo de prueba.'], salidasPestana: 0
  });
}
