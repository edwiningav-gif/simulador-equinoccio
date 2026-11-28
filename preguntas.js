/* =====================================================================
   BANCO DE PREGUNTAS – Simulador de Admisión · Preuniversitario Equinoccio
   ---------------------------------------------------------------------
   ORDEN Y CANTIDADES (120 ítems; 90 cronometrados en 1 h 45 min):
   1. Emocional ......... 30 ítems (24 Likert + 6 situacionales) · SIN límite de tiempo
   2. Psicotécnica ...... 40 ítems · 40 min  (RV 14 · RLA 13 · RN 13)
   3. Conocimientos ..... 50 ítems · 65 min  (MAT 10 · ALG 10 · FIS 10 · QUI 10 · LEN 10)
   "minutos: 0" en una prueba significa que no tiene cronómetro.

   IMPORTANTE: este archivo es público (lo descarga el navegador del estudiante).
   Por eso NO contiene respuestas legibles ni explicaciones: las claves están
   codificadas y las explicaciones están en el solucionario para docentes.

   Cómo añadir o cambiar una pregunta académica:
   {
     id: "rv15",                      // único en todo el banco
     subtema: "Analogías",            // aparece en el informe si se falla
     dificultad: "medio-alto",        // medio | medio-alto | difícil
     enunciado: "Texto (admite HTML y SVG)",
     opciones: ["A", "B", "C", "D"],  // escritas en el orden original
     k: "...."                        // clave codificada
   }
   Para generar "k" usa la herramienta PARA_DOCENTES_NO_SUBIR/generar-clave.html
   (no la subas a GitHub).
   ===================================================================== */

/* ------------------ Ayudantes para figuras (SVG) ------------------ */
function svgFig(contenido, w, h) {
  w = w || 80; h = h || 80;
  return `<svg class="fig-svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" role="img" aria-label="figura">${contenido}</svg>`;
}
// Cuadro con un punto en una esquina (0 sup-izq, 1 sup-der, 2 inf-der, 3 inf-izq) y triángulo lleno o vacío
function figCuadro(esquina, trianguloLleno) {
  const pos = [[18, 18], [62, 18], [62, 62], [18, 62]][esquina];
  return svgFig(`<rect x="6" y="6" width="68" height="68" rx="4" fill="none" stroke="currentColor" stroke-width="3"/>
    <polygon points="40,26 54,52 26,52" fill="${trianguloLleno ? 'currentColor' : 'none'}" stroke="currentColor" stroke-width="3"/>
    <circle cx="${pos[0]}" cy="${pos[1]}" r="6" fill="currentColor"/>`);
}
// Polígono regular de n lados con cierta cantidad de puntos dentro
function poligono(n, puntos) {
  const pts = [];
  for (let i = 0; i < n; i++) { const a = -Math.PI / 2 + i * 2 * Math.PI / n; pts.push((40 + 30 * Math.cos(a)).toFixed(1) + ',' + (42 + 30 * Math.sin(a)).toFixed(1)); }
  let dots = '';
  for (let j = 0; j < puntos; j++) dots += `<circle cx="${40 + (j - (puntos - 1) / 2) * 10}" cy="46" r="3.5" fill="currentColor"/>`;
  return svgFig(`<polygon points="${pts.join(' ')}" fill="none" stroke="currentColor" stroke-width="3"/>${dots}`);
}
// Forma básica (círculo, cuadrado, triángulo) con relleno negro, blanco o gris
function forma(tipo, relleno, cx, cy, t) {
  cx = cx || 40; cy = cy || 40; t = t || 24;
  const fill = relleno === 'negro' ? 'currentColor' : relleno === 'gris' ? '#9aa3b5' : 'none';
  const st = 'stroke="currentColor" stroke-width="3"';
  if (tipo === 'circulo') return `<circle cx="${cx}" cy="${cy}" r="${t}" fill="${fill}" ${st}/>`;
  if (tipo === 'cuadrado') return `<rect x="${cx - t}" y="${cy - t}" width="${2 * t}" height="${2 * t}" fill="${fill}" ${st}/>`;
  return `<polygon points="${cx},${cy - t} ${cx + t},${cy + t * 0.8} ${cx - t},${cy + t * 0.8}" fill="${fill}" ${st}/>`;
}
const fig = (tipo, relleno) => svgFig(forma(tipo, relleno));
// Figura grande hueca con una pequeña rellena dentro
const anidada = (exterior, interior) => svgFig(forma(exterior, 'blanco', 40, 42, 32) + forma(interior, 'negro', 40, 44, 9));
// Ficha de dominó vertical
function domino(a, b) {
  const P = { 0: [], 1: [[1, 1]], 2: [[0, 0], [2, 2]], 3: [[0, 0], [1, 1], [2, 2]], 4: [[0, 0], [2, 0], [0, 2], [2, 2]], 5: [[0, 0], [2, 0], [1, 1], [0, 2], [2, 2]], 6: [[0, 0], [0, 1], [0, 2], [2, 0], [2, 1], [2, 2]] };
  const pips = (n, y0) => P[n].map(([c, f]) => `<circle cx="${13 + c * 12}" cy="${y0 + 12 + f * 12}" r="4" fill="currentColor"/>`).join('');
  return svgFig(`<rect x="3" y="3" width="44" height="90" rx="7" fill="none" stroke="currentColor" stroke-width="3"/><line x1="8" y1="48" x2="42" y2="48" stroke="currentColor" stroke-width="2"/>${pips(a, 3)}${pips(b, 51)}`, 50, 96);
}
// Flecha girada (0 = hacia arriba, en grados, sentido horario)
const flecha = ang => svgFig(`<g transform="rotate(${ang} 40 40)"><line x1="40" y1="66" x2="40" y2="20" stroke="currentColor" stroke-width="5" stroke-linecap="round"/><polygon points="40,10 52,28 28,28" fill="currentColor"/></g><circle cx="40" cy="40" r="35" fill="none" stroke="currentColor" stroke-width="1" stroke-dasharray="3 4" opacity=".5"/>`);
function serieFiguras(figs) {
  return `<div class="serie-figs">${figs.map(f => `<span class="celda-fig">${f}</span>`).join('')}<span class="celda-fig incognita">?</span></div>`;
}
function matriz(celdas) { // 9 celdas; null = incógnita
  return `<div class="matriz">${celdas.map(c => c ? `<span class="celda-fig">${c}</span>` : '<span class="celda-fig incognita">?</span>').join('')}</div>`;
}
const filaFigs = (...items) => `<div class="serie-figs fila-analogia">${items.map(x => x === '?' ? '<span class="celda-fig incognita">?</span>' : x.startsWith('<svg') ? `<span class="celda-fig">${x}</span>` : `<span class="conector">${x}</span>`).join('')}</div>`;

window.BANCO = {
  pruebas: [
    /* ===================== 1. EMOCIONAL (sin límite de tiempo) ===================== */
    {
      id: "emo",
      nombre: "Prueba Emocional",
      tipo: "emocional",
      minutos: 0,             // 0 = sin límite de tiempo
      bloques: [
        {
          id: "ie", nombre: "Inteligencia emocional", minutosSugeridos: 0,
          preguntas: [
            /* --- Autoconocimiento --- */
            { id: "e1", tipo: "likert", dimension: "autoconocimiento", inversa: false, enunciado: "Puedo identificar con claridad qué emoción siento cuando algo me afecta." },
            { id: "e7", tipo: "likert", dimension: "autoconocimiento", inversa: false, enunciado: "Sé en qué materias soy fuerte y en cuáles necesito mejorar." },
            { id: "e13", tipo: "likert", dimension: "autoconocimiento", inversa: true, enunciado: "Me cuesta explicar por qué me siento mal cuando estoy de mal humor." },
            { id: "e19", tipo: "likert", dimension: "autoconocimiento", inversa: false, enunciado: "Reconozco cuándo el cansancio o el estrés están afectando mi rendimiento." },
            /* --- Autorregulación --- */
            { id: "e2", tipo: "likert", dimension: "autorregulacion", inversa: true, enunciado: "Cuando me enojo, digo o hago cosas de las que luego me arrepiento." },
            { id: "e8", tipo: "likert", dimension: "autorregulacion", inversa: false, enunciado: "Cuando algo me frustra, logro calmarme antes de responder." },
            { id: "e14", tipo: "likert", dimension: "autorregulacion", inversa: true, enunciado: "Si me aburro, dejo de estudiar aunque tenga tareas pendientes." },
            { id: "e20", tipo: "likert", dimension: "autorregulacion", inversa: false, enunciado: "Puedo concentrarme en mis tareas aunque haya distracciones a mi alrededor." },
            /* --- Motivación y metas --- */
            { id: "e3", tipo: "likert", dimension: "motivacion", inversa: false, enunciado: "Me pongo metas de estudio y las cumplo aunque me cueste." },
            { id: "e9", tipo: "likert", dimension: "motivacion", inversa: false, enunciado: "Tengo claro por qué quiero ingresar a la universidad." },
            { id: "e15", tipo: "likert", dimension: "motivacion", inversa: true, enunciado: "Si un tema me resulta difícil, lo dejo para después y casi nunca lo retomo." },
            { id: "e21", tipo: "likert", dimension: "motivacion", inversa: false, enunciado: "Cuando obtengo un mal resultado, me esfuerzo más la próxima vez." },
            /* --- Empatía --- */
            { id: "e4", tipo: "likert", dimension: "empatia", inversa: false, enunciado: "Me doy cuenta cuando un compañero está pasando por un mal momento, aunque no me lo diga." },
            { id: "e10", tipo: "likert", dimension: "empatia", inversa: false, enunciado: "Intento entender el punto de vista de los demás aunque no esté de acuerdo." },
            { id: "e16", tipo: "likert", dimension: "empatia", inversa: true, enunciado: "Me cuesta darme cuenta de cuándo mis comentarios hieren a otras personas." },
            { id: "e22", tipo: "likert", dimension: "empatia", inversa: false, enunciado: "Cuando un amigo me cuenta un problema, lo escucho con atención sin interrumpir." },
            /* --- Habilidades sociales --- */
            { id: "e5", tipo: "likert", dimension: "habilidades_sociales", inversa: true, enunciado: "Me resulta difícil expresar que no estoy de acuerdo sin terminar discutiendo." },
            { id: "e11", tipo: "likert", dimension: "habilidades_sociales", inversa: false, enunciado: "Me resulta fácil trabajar en equipo con compañeros que no son mis amigos." },
            { id: "e17", tipo: "likert", dimension: "habilidades_sociales", inversa: false, enunciado: "Pido ayuda a mis profesores o compañeros cuando no entiendo algo." },
            { id: "e23", tipo: "likert", dimension: "habilidades_sociales", inversa: true, enunciado: "Evito participar en clase por miedo a equivocarme delante de los demás." },
            /* --- Manejo de la ansiedad y la frustración --- */
            { id: "e6", tipo: "likert", dimension: "ansiedad", inversa: true, enunciado: "Antes de un examen me pongo tan nervioso o nerviosa que olvido lo que había estudiado." },
            { id: "e12", tipo: "likert", dimension: "ansiedad", inversa: false, enunciado: "Cuando no sé una respuesta en un examen, logro seguir con las demás sin bloquearme." },
            { id: "e18", tipo: "likert", dimension: "ansiedad", inversa: true, enunciado: "Pienso con frecuencia que me irá mal en la prueba de admisión." },
            { id: "e24", tipo: "likert", dimension: "ansiedad", inversa: true, enunciado: "Antes de una evaluación importante duermo mal o me siento con malestar." },

            /* --- Situacionales (una por dimensión) --- */
            { id: "es3", tipo: "situacional", dimension: "autoconocimiento",
              enunciado: "Debes elegir entre dos carreras que te gustan y no logras decidirte. ¿Qué haces?",
              opciones: [
                { t: "Analizo mis intereses, mis habilidades y lo que disfruto, y busco información de ambas carreras.", p: 4 },
                { t: "Pregunto a un orientador o a personas que estudian esas carreras antes de decidir.", p: 3 },
                { t: "Elijo la carrera que van a estudiar mis amigos.", p: 2 },
                { t: "Dejo que otras personas decidan por mí sin dar mi opinión.", p: 1 }
              ] },
            { id: "es4", tipo: "situacional", dimension: "autorregulacion",
              enunciado: "Durante un examen, un compañero hace ruido constantemente y eso te molesta. ¿Qué haces?",
              opciones: [
                { t: "Respiro, me concentro en mi prueba y, si continúa, aviso con calma al docente.", p: 4 },
                { t: "Intento ignorarlo, aunque me cuesta concentrarme un rato.", p: 3 },
                { t: "Le digo en voz alta y de mala manera que se calle.", p: 2 },
                { t: "Me enojo tanto que ya no logro responder bien la prueba.", p: 1 }
              ] },
            { id: "es5", tipo: "situacional", dimension: "motivacion",
              enunciado: "Faltan tres meses para la prueba de admisión y llevas dos semanas sin estudiar. ¿Qué haces?",
              opciones: [
                { t: "Armo un horario realista y empiezo hoy mismo con un tema corto.", p: 4 },
                { t: "Me propongo estudiar todo el fin de semana para recuperar el tiempo.", p: 3 },
                { t: "Espero a sentirme con más ganas para empezar.", p: 2 },
                { t: "Pienso que ya es tarde y que no vale la pena intentarlo.", p: 1 }
              ] },
            { id: "es6", tipo: "situacional", dimension: "empatia",
              enunciado: "Un compañero nuevo pasa solo durante el recreo todos los días. ¿Qué haces?",
              opciones: [
                { t: "Me acerco, converso con él y lo invito a mi grupo.", p: 4 },
                { t: "Lo saludo con amabilidad cada vez que lo veo.", p: 3 },
                { t: "Pienso que ya hará amigos por su cuenta.", p: 2 },
                { t: "Hago bromas con mis amigos sobre él.", p: 1 }
              ] },
            { id: "es1", tipo: "situacional", dimension: "ansiedad",
              enunciado: "Sacas una nota baja en un simulacro para el que te habías preparado mucho. ¿Qué es lo más probable que hagas?",
              opciones: [
                { t: "Reviso mis errores con calma y ajusto mi plan de estudio.", p: 4 },
                { t: "Me desanimo un par de días y después retomo el estudio.", p: 3 },
                { t: "Pienso que la prueba estuvo mal hecha y sigo estudiando igual.", p: 2 },
                { t: "Concluyo que no sirvo para esto y estudio menos.", p: 1 }
              ] },
            { id: "es2", tipo: "situacional", dimension: "habilidades_sociales",
              enunciado: "En un trabajo grupal, un compañero no ha hecho su parte y la entrega es mañana. ¿Qué haces?",
              opciones: [
                { t: "Hablo con él en privado para entender qué pasó y acordamos cómo terminar.", p: 4 },
                { t: "Le cuento al docente con calma y propongo al grupo cómo repartir lo que falta.", p: 3 },
                { t: "Hago su parte yo solo sin decir nada.", p: 2 },
                { t: "Lo expongo frente a todo el grupo para que quede mal.", p: 1 }
              ] }
          ]
        }
      ]
    },

    /* ===================== 2. PSICOTÉCNICA (40 min) ===================== */
    {
      id: "psico",
      nombre: "Prueba Psicotécnica",
      tipo: "academica",
      minutos: 40,
      bloques: [
        {
          id: "rv", nombre: "Razonamiento verbal", minutosSugeridos: 10,
          preguntas: [
            { id: "rv1", subtema: "Analogías", dificultad: "medio-alto",
              enunciado: "Elige el par de palabras que guarda la misma relación que el par base:<br><strong>CINCEL : ESCULTOR</strong>",
              opciones: ["bisturí : cirujano", "pincel : lienzo", "martillo : clavo", "aguja : hilo"], k: "NHl1PUQ9dGg=" },
            { id: "rv2", subtema: "Sinónimos en contexto", dificultad: "medio-alto",
              enunciado: "Su actitud <strong>displicente</strong> durante la reunión molestó a todos los asistentes.<br>¿Qué palabra puede reemplazar a la destacada sin cambiar el sentido?",
              opciones: ["indiferente", "agresiva", "entusiasta", "nerviosa"], k: "NXl1PUQ9dGg=" },
            { id: "rv3", subtema: "Antónimos en contexto", dificultad: "difícil",
              enunciado: "El orador fue tan <strong>prolijo</strong> en su exposición que el público terminó aburrido.<br>Elige el ANTÓNIMO de la palabra destacada según el contexto.",
              opciones: ["extenso", "esmerado", "conciso", "descuidado"], k: "Nnl1PUY9dGg=" },
            { id: "rv4", subtema: "Término excluido", dificultad: "medio",
              enunciado: "Señala el término que NO pertenece al grupo:<br><strong>efímero · fugaz · perecedero · perenne · transitorio</strong>",
              opciones: ["efímero", "perecedero", "transitorio", "perenne"], k: "N3l1PUc9dGg=" },
            { id: "rv5", subtema: "Oraciones incompletas", dificultad: "medio-alto",
              enunciado: "Aunque el informe era ________, los directivos lo consideraron ________ porque omitía datos clave.",
              opciones: ["breve – completo", "extenso – insuficiente", "detallado – exhaustivo", "corto – suficiente"], k: "OHl1PUU9dGg=" },
            { id: "rv6", subtema: "Analogías", dificultad: "medio-alto",
              enunciado: "Elige el par que guarda la misma relación que el par base:<br><strong>SEQUÍA : HAMBRUNA</strong>",
              opciones: ["lluvia : nube", "virus : epidemia", "médico : salud", "termómetro : fiebre"], k: "OXl1PUU9dGg=" },
            { id: "rv7", subtema: "Plan de redacción", dificultad: "medio-alto",
              enunciado: "Ordena las oraciones para formar un texto coherente sobre <strong>el volcán Cotopaxi</strong>:<ol class=\"lista-oraciones\"><li>Su última erupción de gran magnitud ocurrió en 1877.</li><li>Desde 2015 presenta actividad que se vigila de forma permanente.</li><li>El Cotopaxi es uno de los volcanes activos más altos del mundo.</li><li>Por eso, los cantones cercanos cuentan con planes de evacuación.</li><li>Se ubica en la provincia de Cotopaxi, al sur de Quito.</li></ol>",
              opciones: ["3 – 5 – 1 – 2 – 4", "5 – 3 – 2 – 1 – 4", "3 – 1 – 5 – 4 – 2", "1 – 3 – 5 – 2 – 4"], k: "Onl1PUQ9dGg=" },
            { id: "rv8", subtema: "Conectores", dificultad: "medio",
              enunciado: "El estudiante preparó con mucho esfuerzo el examen; ________, no logró la nota que esperaba.",
              opciones: ["por lo tanto", "es decir", "además", "sin embargo"], k: "O3l1PUc9dGg=" },
            { id: "rv9", subtema: "Comprensión de textos (inferencia)", dificultad: "medio-alto",
              enunciado: "«En las ciudades andinas, el aumento del parque automotor ha incrementado los tiempos de traslado. Algunas alcaldías han optado por ampliar las vías, pero estudios urbanos muestran que, a mediano plazo, más carriles atraen más autos y la congestión regresa».<br>Del texto se infiere que:",
              opciones: ["ampliar las vías no resuelve la congestión de forma duradera.", "las alcaldías no deberían invertir en movilidad.", "el parque automotor dejará de crecer pronto.", "los estudios urbanos son poco confiables."], k: "PHl1PUQ9dGg=" },
            { id: "rv10", subtema: "Sinónimos", dificultad: "medio",
              enunciado: "Elige el SINÓNIMO de: <strong>INOCUO</strong>",
              opciones: ["ingenuo", "inofensivo", "inútil", "inodoro"], k: "MzR5dT1FPXRo" },
            { id: "rv11", subtema: "Antónimos", dificultad: "medio-alto",
              enunciado: "Elige el ANTÓNIMO de: <strong>MAGNÁNIMO</strong>",
              opciones: ["generoso", "valiente", "mezquino", "humilde"], k: "NDR5dT1GPXRo" },
            { id: "rv12", subtema: "Analogías", dificultad: "medio-alto",
              enunciado: "Elige el par que guarda la misma relación que el par base:<br><strong>ÁRBOL : BOSQUE</strong>",
              opciones: ["hoja : rama", "pez : agua", "soldado : general", "abeja : enjambre"], k: "NTR5dT1HPXRo" },
            { id: "rv13", subtema: "Término excluido", dificultad: "difícil",
              enunciado: "Señala el término que NO pertenece al grupo:<br><strong>sustantivo · adjetivo · verbo · sujeto · adverbio</strong>",
              opciones: ["adjetivo", "sujeto", "verbo", "adverbio"], k: "NjR5dT1FPXRo" },
            { id: "rv14", subtema: "Oraciones incompletas", dificultad: "difícil",
              enunciado: "La teoría fue ________ por la comunidad científica, pues los nuevos experimentos ________ sus predicciones.",
              opciones: ["refutada – contradijeron", "aceptada – contradijeron", "refutada – confirmaron", "ignorada – demostraron"], k: "NzR5dT1EPXRo" }
          ]
        },
        {
          id: "rla", nombre: "Razonamiento lógico-abstracto", minutosSugeridos: 13,
          preguntas: [
            { id: "rla1", subtema: "Series alfabéticas", dificultad: "medio-alto",
              enunciado: "¿Qué letra continúa la serie? (Considera el abecedario de 26 letras, sin la Ñ)<br><strong class=\"serie\">B, E, I, N, …</strong>",
              opciones: ["R", "S", "T", "U"], k: "NGRvdT1GPXRo" },
            { id: "rla2", subtema: "Series de figuras", dificultad: "medio",
              enunciado: "Observa la secuencia y elige la figura que la continúa:" + serieFiguras([figCuadro(0, true), figCuadro(1, false), figCuadro(2, true)]),
              opciones: [figCuadro(3, false), figCuadro(3, true), figCuadro(0, false), figCuadro(2, false)], k: "NWRvdT1EPXRo" },
            { id: "rla3", subtema: "Series de figuras", dificultad: "medio-alto",
              enunciado: "Observa la secuencia y elige la figura que la continúa:" + serieFiguras([poligono(3, 3), poligono(4, 2), poligono(5, 1)]),
              opciones: [poligono(6, 1), poligono(6, 0), poligono(7, 0), poligono(5, 0)], k: "NmRvdT1FPXRo" },
            { id: "rla4", subtema: "Matrices (tipo Raven)", dificultad: "medio-alto",
              enunciado: "¿Qué figura completa la matriz? En cada fila y en cada columna aparece una sola vez cada forma y cada relleno." +
                matriz([fig('circulo', 'negro'), fig('cuadrado', 'blanco'), fig('triangulo', 'gris'),
                        fig('cuadrado', 'gris'), fig('triangulo', 'negro'), fig('circulo', 'blanco'),
                        fig('triangulo', 'blanco'), fig('circulo', 'gris'), null]),
              opciones: [fig('cuadrado', 'blanco'), fig('circulo', 'negro'), fig('cuadrado', 'negro'), fig('triangulo', 'negro')], k: "N2RvdT1GPXRo" },
            { id: "rla5", subtema: "Analogías de figuras", dificultad: "medio-alto",
              enunciado: "Completa la analogía:" + filaFigs(anidada('cuadrado', 'circulo'), 'es a', anidada('circulo', 'cuadrado'), 'como', anidada('triangulo', 'cuadrado'), 'es a', '?'),
              opciones: [anidada('cuadrado', 'triangulo'), anidada('triangulo', 'circulo'), anidada('circulo', 'triangulo'), anidada('cuadrado', 'cuadrado')], k: "OGRvdT1EPXRo" },
            { id: "rla6", subtema: "Series alfanuméricas", dificultad: "difícil",
              enunciado: "¿Qué término continúa la serie? (Abecedario de 26 letras, sin la Ñ)<br><strong class=\"serie\">A1, C3, F6, J10, …</strong>",
              opciones: ["N14", "O14", "O15", "P15"], k: "OWRvdT1GPXRo" },
            { id: "rla7", subtema: "Deducción lógica", dificultad: "medio",
              enunciado: "Todos los estudiantes del curso A aprobaron Física. Algunos de los que aprobaron Física también aprobaron Química. Pedro es del curso A.<br>¿Qué afirmación es <strong>necesariamente</strong> verdadera?",
              opciones: ["Pedro aprobó Química.", "Pedro aprobó Física.", "Pedro no aprobó Química.", "Todos los que aprobaron Física son del curso A."], k: "OmRvdT1FPXRo" },
            { id: "rla8", subtema: "Ordenamiento", dificultad: "medio-alto",
              enunciado: "Ana es más alta que Beto. Carla es más baja que Beto, pero más alta que Diego. Elena es más alta que Ana.<br>Ordenados de mayor a menor estatura, ¿quién ocupa el <strong>tercer</strong> lugar?",
              opciones: ["Ana", "Carla", "Elena", "Beto"], k: "O2RvdT1HPXRo" },
            { id: "rla9", subtema: "Series de dominó", dificultad: "medio",
              enunciado: "¿Qué ficha continúa la serie?" + serieFiguras([domino(6, 1), domino(5, 2), domino(4, 3)]),
              opciones: [domino(3, 4), domino(4, 4), domino(2, 5), domino(3, 3)], k: "PGRvdT1EPXRo" },
            { id: "rla10", subtema: "Conteo de figuras", dificultad: "medio-alto",
              enunciado: "¿Cuántos triángulos hay en total en la figura?<div class=\"serie-figs\"><span class=\"celda-fig grande\">" +
                svgFig('<polygon points="60,8 112,86 8,86" fill="none" stroke="currentColor" stroke-width="3"/><line x1="60" y1="8" x2="43" y2="86" stroke="currentColor" stroke-width="3"/><line x1="60" y1="8" x2="77" y2="86" stroke="currentColor" stroke-width="3"/>', 120, 94) + "</span></div>",
              opciones: ["3", "5", "6", "7"], k: "MzRkb3U9Rj10aA==" },
            { id: "rla11", subtema: "Series alfabéticas", dificultad: "medio-alto",
              enunciado: "¿Qué letra continúa la serie? (Abecedario de 26 letras, sin la Ñ)<br><strong class=\"serie\">Z, X, U, Q, L, …</strong>",
              opciones: ["G", "F", "E", "H"], k: "NDRkb3U9RT10aA==" },
            { id: "rla12", subtema: "Series de figuras (giros)", dificultad: "medio",
              enunciado: "La flecha gira siempre lo mismo y en el mismo sentido. ¿Qué posición sigue?" + serieFiguras([flecha(0), flecha(45), flecha(90)]),
              opciones: [flecha(180), flecha(315), flecha(135), flecha(225)], k: "NTRkb3U9Rj10aA==" },
            { id: "rla13", subtema: "Deducción lógica", dificultad: "medio-alto",
              enunciado: "«Si llueve, el partido se suspende». Se sabe que el partido <strong>no</strong> se suspendió.<br>¿Qué se puede concluir con certeza?",
              opciones: ["Llovió, pero igual se jugó.", "No se puede saber si llovió.", "El partido se jugó en otro estadio.", "No llovió."], k: "NjRkb3U9Rz10aA==" }
          ]
        },
        {
          id: "rn", nombre: "Razonamiento numérico", minutosSugeridos: 17,
          preguntas: [
            { id: "rn1", subtema: "Series numéricas", dificultad: "medio",
              enunciado: "¿Qué número continúa la serie?<br><strong class=\"serie\">4, 9, 19, 39, 79, …</strong>",
              opciones: ["158", "159", "160", "161"], k: "NHF1PUU9dGg=" },
            { id: "rn2", subtema: "Porcentajes", dificultad: "medio-alto",
              enunciado: "El precio de un artículo sube un 20 % y, una semana después, el nuevo precio baja un 20 %. ¿Qué porcentaje del precio original representa el precio final?",
              opciones: ["100 %", "96 %", "98 %", "104 %"], k: "NXF1PUU9dGg=" },
            { id: "rn3", subtema: "Regla de tres inversa", dificultad: "medio",
              enunciado: "Seis obreros construyen un muro en 12 días. Trabajando al mismo ritmo, ¿en cuántos días lo construirán 9 obreros?",
              opciones: ["18 días", "10 días", "8 días", "6 días"], k: "NnF1PUY9dGg=" },
            { id: "rn4", subtema: "Problemas de edades", dificultad: "difícil",
              enunciado: "Hace 5 años, la edad de Ana era el triple de la de su hermano. Dentro de 5 años será el doble. ¿Cuántos años tiene Ana hoy?",
              opciones: ["30", "35", "25", "40"], k: "N3F1PUU9dGg=" },
            { id: "rn5", subtema: "Problemas de móviles", dificultad: "medio-alto",
              enunciado: "Dos ciudades están separadas por 120 km. De cada una sale al mismo tiempo un auto hacia la otra: uno a 50 km/h y el otro a 30 km/h. ¿Cuánto tardan en encontrarse?",
              opciones: ["1 h 20 min", "2 h", "1 h 30 min", "1 h 12 min"], k: "OHF1PUY9dGg=" },
            { id: "rn6", subtema: "Mezclas", dificultad: "medio-alto",
              enunciado: "Se mezclan 20 litros de una solución con 30 % de alcohol y 30 litros de otra con 10 % de alcohol. ¿Qué porcentaje de alcohol tiene la mezcla?",
              opciones: ["20 %", "15 %", "16 %", "18 %"], k: "OXF1PUc9dGg=" },
            { id: "rn7", subtema: "Series numéricas", dificultad: "medio",
              enunciado: "¿Qué número continúa la serie?<br><strong class=\"serie\">2, 3, 5, 9, 17, …</strong>",
              opciones: ["33", "31", "34", "25"], k: "OnF1PUQ9dGg=" },
            { id: "rn8", subtema: "Promedios", dificultad: "medio-alto",
              enunciado: "El promedio de 5 números es 16. Si se elimina uno de ellos, el promedio de los 4 restantes es 15. ¿Qué número se eliminó?",
              opciones: ["16", "19", "20", "15"], k: "O3F1PUY9dGg=" },
            { id: "rn9", subtema: "Conteo (permutaciones)", dificultad: "difícil",
              enunciado: "Cuatro amigos se sientan en una fila de 4 asientos. Si dos de ellos quieren estar siempre juntos, ¿de cuántas maneras distintas pueden sentarse?",
              opciones: ["24", "6", "12", "18"], k: "PHF1PUY9dGg=" },
            { id: "rn10", subtema: "Fracciones", dificultad: "medio-alto",
              enunciado: "Juan gastó 1/3 de su dinero en libros y 1/4 de lo que le quedaba en transporte. Si al final le sobraron $30, ¿cuánto dinero tenía al inicio?",
              opciones: ["$60", "$72", "$90", "$45"], k: "MzRxdT1EPXRo" },
            { id: "rn11", subtema: "Porcentajes", dificultad: "medio-alto",
              enunciado: "Un celular cuesta $280 después de aplicarle un descuento del 20 %. ¿Cuál era su precio original?",
              opciones: ["$336", "$300", "$350", "$380"], k: "NDRxdT1GPXRo" },
            { id: "rn12", subtema: "Analogías numéricas", dificultad: "medio-alto",
              enunciado: "Halla el número que falta:<br><strong class=\"serie\">3 → 10 · 5 → 26 · 7 → 50 · 9 → ?</strong>",
              opciones: ["81", "80", "90", "82"], k: "NTRxdT1HPXRo" },
            { id: "rn13", subtema: "Problemas de trabajo conjunto", dificultad: "difícil",
              enunciado: "Un grifo llena un tanque en 6 h y otro lo llena en 3 h. Un desagüe lo vacía en 4 h. Si el tanque está vacío y se abren los tres a la vez, ¿en cuánto tiempo se llena?",
              opciones: ["2 h", "4 h", "3 h", "6 h"], k: "NjRxdT1FPXRo" }
          ]
        }
      ]
    },

    /* ===================== 3. CONOCIMIENTOS (65 min) ===================== */
    {
      id: "conoc",
      nombre: "Prueba de Conocimientos",
      tipo: "academica",
      minutos: 65,
      bloques: [
        {
          id: "mat", nombre: "Matemáticas", minutosSugeridos: 13,
          preguntas: [
            { id: "m1", subtema: "Geometría: triángulos rectángulos", dificultad: "difícil",
              enunciado: "Un triángulo rectángulo tiene catetos de 9 cm y 12 cm. ¿Cuánto mide la altura trazada sobre la hipotenusa?",
              opciones: ["7,2 cm", "6 cm", "7,5 cm", "8 cm"], k: "NHA9RD10aA==" },
            { id: "m2", subtema: "Probabilidad", dificultad: "medio-alto",
              enunciado: "Se lanzan dos dados normales al mismo tiempo. ¿Cuál es la probabilidad de que la suma de los puntos sea 8?",
              opciones: ["1/6", "5/36", "1/9", "7/36"], k: "NXA9RT10aA==" },
            { id: "m3", subtema: "Trigonometría", dificultad: "medio",
              enunciado: "En un triángulo rectángulo, sen α = 3/5. ¿Cuál es el valor de tan α?",
              opciones: ["4/3", "3/4", "4/5", "5/4"], k: "NnA9RT10aA==" },
            { id: "m4", subtema: "Funciones", dificultad: "medio",
              enunciado: "Si f(x) = 2x<sup>2</sup> − 3x + 1, ¿cuánto vale f(−2)?",
              opciones: ["3", "−1", "15", "11"], k: "N3A9Rj10aA==" },
            { id: "m5", subtema: "Geometría: circunferencia", dificultad: "medio",
              enunciado: "Un círculo tiene un área de 36π cm². ¿Cuál es la longitud de su circunferencia?",
              opciones: ["6π cm", "36π cm", "18π cm", "12π cm"], k: "OHA9Rz10aA==" },
            { id: "m6", subtema: "Estadística", dificultad: "medio-alto",
              enunciado: "Las notas de un estudiante son 6, 7, 8, 9, 10 y 10. ¿Cuál es la mediana?",
              opciones: ["8,5", "8", "9", "10"], k: "OXA9RD10aA==" },
            { id: "m7", subtema: "Geometría del espacio", dificultad: "medio-alto",
              enunciado: "La diagonal de una cara de un cubo mide 6√2 cm. ¿Cuál es el volumen del cubo?",
              opciones: ["72√2 cm³", "216 cm³", "432 cm³", "108 cm³"], k: "OnA9RT10aA==" },
            { id: "m8", subtema: "Ecuación de la recta", dificultad: "medio",
              enunciado: "¿Cuál es la ecuación de la recta que pasa por los puntos (1, 2) y (3, 8)?",
              opciones: ["y = 3x + 1", "y = 2x + 2", "y = 3x − 1", "y = x + 1"], k: "O3A9Rj10aA==" },
            { id: "m9", subtema: "Probabilidad", dificultad: "difícil",
              enunciado: "Una urna tiene 4 bolas rojas y 6 azules. Se extraen 2 bolas, una tras otra, <strong>sin reposición</strong>. ¿Cuál es la probabilidad de que ambas sean rojas?",
              opciones: ["4/25", "1/5", "4/15", "2/15"], k: "PHA9Rz10aA==" },
            { id: "m10", subtema: "Trigonometría aplicada", dificultad: "medio-alto",
              enunciado: "Desde un punto del suelo situado a 30 m de la base de un edificio, se observa su parte más alta con un ángulo de elevación de 60°. ¿Cuál es la altura del edificio?",
              opciones: ["30√3 m", "15 m", "10√3 m", "60 m"], k: "MzRwPUQ9dGg=" }
          ]
        },
        {
          id: "alg", nombre: "Álgebra", minutosSugeridos: 13,
          preguntas: [
            { id: "a1", subtema: "Factorización de trinomios", dificultad: "medio",
              enunciado: "Al factorizar x<sup>2</sup> − 5x − 14 se obtiene:",
              opciones: ["(x − 7)(x + 2)", "(x + 7)(x − 2)", "(x − 14)(x + 1)", "(x − 7)(x − 2)"], k: "NGQ9RD10aA==" },
            { id: "a2", subtema: "Ecuaciones logarítmicas", dificultad: "difícil",
              enunciado: "Si log<sub>2</sub>(x − 1) + log<sub>2</sub>(x + 1) = 3, ¿cuál es el valor de x?",
              opciones: ["3", "±3", "−3", "9"], k: "NWQ9RD10aA==" },
            { id: "a3", subtema: "Sistemas de ecuaciones", dificultad: "medio",
              enunciado: "Si x + y = 7 y 2x − y = 5, ¿cuál es el valor de x · y?",
              opciones: ["7", "12", "10", "20"], k: "NmQ9RT10aA==" },
            { id: "a4", subtema: "Productos notables", dificultad: "medio",
              enunciado: "El desarrollo de (2a − 3b)<sup>2</sup> es:",
              opciones: ["4a² − 9b²", "4a² − 6ab + 9b²", "4a² − 12ab + 9b²", "4a² + 12ab + 9b²"], k: "N2Q9Rj10aA==" },
            { id: "a5", subtema: "Inecuaciones", dificultad: "medio-alto",
              enunciado: "¿Cuál es la solución de la inecuación 3 − 2x > 7?",
              opciones: ["x > −2", "x < 2", "x > 2", "x < −2"], k: "OGQ9Rz10aA==" },
            { id: "a6", subtema: "Leyes de exponentes", dificultad: "medio",
              enunciado: "Al simplificar (x<sup>3</sup> · x<sup>−5</sup>) / x<sup>−4</sup> se obtiene:",
              opciones: ["x²", "x⁻⁶", "x⁴", "x¹²"], k: "OWQ9RD10aA==" },
            { id: "a7", subtema: "Ecuaciones cuadráticas (discriminante)", dificultad: "medio-alto",
              enunciado: "¿Para qué valor positivo de k la ecuación x<sup>2</sup> + kx + 9 = 0 tiene una única solución real (raíz doble)?",
              opciones: ["3", "9", "6", "18"], k: "OmQ9Rj10aA==" },
            { id: "a8", subtema: "Radicales y racionalización", dificultad: "medio",
              enunciado: "Al racionalizar 6 / √3 se obtiene:",
              opciones: ["3√2", "2√3", "√3", "6√3"], k: "O2Q9RT10aA==" },
            { id: "a9", subtema: "Ecuaciones exponenciales", dificultad: "difícil",
              enunciado: "Resuelve: 4<sup>x</sup> = 8<sup>x − 1</sup>",
              opciones: ["−3", "1", "2", "3"], k: "PGQ9Rz10aA==" },
            { id: "a10", subtema: "Fracciones algebraicas", dificultad: "medio-alto",
              enunciado: "Al simplificar (x<sup>2</sup> − 9) / (x<sup>2</sup> + 6x + 9) se obtiene:",
              opciones: ["(x + 3)/(x − 3)", "(x − 3)/(x + 3)", "−1", "(x − 3)/(x + 9)"], k: "MzRkPUU9dGg=" }
          ]
        },
        {
          id: "fis", nombre: "Física", minutosSugeridos: 14,
          preguntas: [
            { id: "f1", subtema: "Caída libre", dificultad: "medio-alto",
              enunciado: "Se deja caer una piedra desde la terraza de un edificio y tarda 3 s en llegar al suelo. Con g = 10 m/s² y sin resistencia del aire, ¿cuál es la altura del edificio?",
              opciones: ["30 m", "45 m", "90 m", "60 m"], k: "NGk9RT10aA==" },
            { id: "f2", subtema: "Dinámica: leyes de Newton", dificultad: "difícil",
              enunciado: "Un bloque de 4 kg se arrastra sobre una superficie horizontal con una fuerza horizontal de 30 N. El coeficiente de rozamiento cinético es 0,25 y g = 10 m/s². ¿Cuál es la aceleración del bloque?",
              opciones: ["7,5 m/s²", "5 m/s²", "2,5 m/s²", "10 m/s²"], k: "NWk9RT10aA==" },
            { id: "f3", subtema: "MRUV", dificultad: "medio",
              enunciado: "Un auto parte del reposo y acelera de forma constante a 2 m/s² durante 8 s. ¿Qué distancia recorre?",
              opciones: ["16 m", "128 m", "64 m", "32 m"], k: "Nmk9Rj10aA==" },
            { id: "f4", subtema: "MRU y conversión de unidades", dificultad: "medio",
              enunciado: "Un bus viaja con rapidez constante de 72 km/h. ¿Cuántos metros recorre en 15 s?",
              opciones: ["1080 m", "150 m", "270 m", "300 m"], k: "N2k9Rz10aA==" },
            { id: "f5", subtema: "Conservación de la energía", dificultad: "medio-alto",
              enunciado: "Un cuerpo de 2 kg se suelta desde 20 m de altura. Sin resistencia del aire y con g = 10 m/s², ¿con qué rapidez llega al suelo?",
              opciones: ["20 m/s", "400 m/s", "14 m/s", "40 m/s"], k: "OGk9RD10aA==" },
            { id: "f6", subtema: "Trabajo y potencia", dificultad: "medio-alto",
              enunciado: "Un motor eleva con velocidad constante una carga de 50 kg hasta 12 m de altura en 6 s (g = 10 m/s²). ¿Qué potencia desarrolla?",
              opciones: ["100 W", "1000 W", "6000 W", "3600 W"], k: "OWk9RT10aA==" },
            { id: "f7", subtema: "Tiro horizontal", dificultad: "difícil",
              enunciado: "Desde una altura de 45 m se lanza horizontalmente un objeto con una rapidez de 20 m/s (g = 10 m/s²). ¿A qué distancia horizontal del punto de lanzamiento cae?",
              opciones: ["90 m", "45 m", "60 m", "30 m"], k: "Omk9Rj10aA==" },
            { id: "f8", subtema: "Movimiento circular uniforme", dificultad: "medio-alto",
              enunciado: "Una rueda gira uniformemente con un período de 0,5 s. ¿Cuáles son su frecuencia y su velocidad angular?",
              opciones: ["f = 0,5 Hz; ω = π rad/s", "f = 2 Hz; ω = 2π rad/s", "f = 0,5 Hz; ω = 4π rad/s", "f = 2 Hz; ω = 4π rad/s"], k: "O2k9Rz10aA==" },
            { id: "f9", subtema: "Hidrostática", dificultad: "medio",
              enunciado: "¿Qué presión hidrostática soporta un buzo a 15 m de profundidad en agua dulce? (ρ = 1000 kg/m³; g = 10 m/s²)",
              opciones: ["150 kPa", "15 kPa", "1,5 kPa", "1500 kPa"], k: "PGk9RD10aA==" },
            { id: "f10", subtema: "Circuitos eléctricos", dificultad: "difícil",
              enunciado: "Tres resistencias de 6 Ω conectadas en paralelo se alimentan con una batería de 12 V. ¿Cuál es la corriente total del circuito?",
              opciones: ["0,67 A", "6 A", "2 A", "18 A"], k: "MzRpPUU9dGg=" }
          ]
        },
        {
          id: "qui", nombre: "Química", minutosSugeridos: 13,
          preguntas: [
            { id: "q1", subtema: "Estequiometría", dificultad: "difícil",
              enunciado: "Según la reacción 2H<sub>2</sub> + O<sub>2</sub> → 2H<sub>2</sub>O, ¿cuántos gramos de agua se forman cuando reaccionan por completo 4 g de hidrógeno con suficiente oxígeno? (H = 1; O = 16)",
              opciones: ["18 g", "36 g", "32 g", "72 g"], k: "NHQ9RT10aA==" },
            { id: "q2", subtema: "pH y soluciones", dificultad: "medio-alto",
              enunciado: "Una solución tiene [H<sup>+</sup>] = 1 × 10<sup>−3</sup> mol/L. ¿Cuál es su pH y cómo se clasifica?",
              opciones: ["pH = 3; ácida", "pH = 11; básica", "pH = 3; básica", "pH = 11; ácida"], k: "NXQ9RD10aA==" },
            { id: "q3", subtema: "Estructura atómica", dificultad: "medio",
              enunciado: "Un átomo neutro tiene número atómico Z = 17 y número másico A = 35. ¿Cuántos neutrones tiene?",
              opciones: ["17", "35", "18", "52"], k: "NnQ9Rj10aA==" },
            { id: "q4", subtema: "Configuración electrónica", dificultad: "medio",
              enunciado: "¿Cuántos electrones de valencia tiene un átomo cuya configuración electrónica es 1s² 2s² 2p⁶ 3s² 3p⁴?",
              opciones: ["4", "2", "16", "6"], k: "N3Q9Rz10aA==" },
            { id: "q5", subtema: "Tabla periódica (propiedades)", dificultad: "medio-alto",
              enunciado: "En la tabla periódica, la electronegatividad, en general:",
              opciones: ["aumenta de izquierda a derecha en un período y disminuye al bajar en un grupo.", "disminuye de izquierda a derecha y aumenta al bajar en un grupo.", "aumenta al bajar en un grupo y no cambia en un período.", "es igual para todos los elementos de un mismo período."], k: "OHQ9RD10aA==" },
            { id: "q6", subtema: "Enlace químico", dificultad: "medio",
              enunciado: "¿Qué tipo de enlace se forma entre el sodio (Na) y el cloro (Cl) en el cloruro de sodio (NaCl)?",
              opciones: ["Covalente polar", "Iónico", "Covalente apolar", "Metálico"], k: "OXQ9RT10aA==" },
            { id: "q7", subtema: "Nomenclatura inorgánica", dificultad: "medio-alto",
              enunciado: "¿Cuál es el nombre tradicional del compuesto H<sub>2</sub>SO<sub>4</sub>?",
              opciones: ["Ácido sulfuroso", "Ácido sulfhídrico", "Ácido sulfúrico", "Ácido hiposulfuroso"], k: "OnQ9Rj10aA==" },
            { id: "q8", subtema: "Concentración molar", dificultad: "medio-alto",
              enunciado: "Se disuelven 20 g de NaOH en agua hasta completar 500 mL de solución. ¿Cuál es su molaridad? (Na = 23; O = 16; H = 1)",
              opciones: ["0,5 M", "2 M", "0,04 M", "1 M"], k: "O3Q9Rz10aA==" },
            { id: "q9", subtema: "Leyes de los gases", dificultad: "difícil",
              enunciado: "Un gas ocupa 4 L a 27 °C. Si a presión constante se calienta hasta 177 °C, ¿qué volumen ocupará?",
              opciones: ["6 L", "26,2 L", "2,67 L", "4 L"], k: "PHQ9RD10aA==" },
            { id: "q10", subtema: "Balanceo de ecuaciones", dificultad: "medio-alto",
              enunciado: "Al balancear la combustión C<sub>3</sub>H<sub>8</sub> + O<sub>2</sub> → CO<sub>2</sub> + H<sub>2</sub>O con los menores coeficientes enteros, ¿cuál es el coeficiente del O<sub>2</sub>?",
              opciones: ["3", "5", "4", "10"], k: "MzR0PUU9dGg=" }
          ]
        },
        {
          id: "len", nombre: "Lenguaje y Comunicación", minutosSugeridos: 12,
          preguntas: [
            { id: "l1", subtema: "Acentuación (tilde diacrítica)", dificultad: "medio-alto",
              enunciado: "¿En qué oración todas las palabras están tildadas correctamente?",
              opciones: ["Aún no sé si él vendrá con tu hermano.", "Aun no se si el vendrá con tú hermano.", "Aún no sé si el vendra con tu hermano.", "Aun no sé si él vendrá con tú hermano."], k: "NG89RD10aA==" },
            { id: "l2", subtema: "Figuras literarias", dificultad: "medio",
              enunciado: "«Tus ojos son dos luceros que iluminan mi camino».<br>¿Qué figura literaria predomina?",
              opciones: ["Símil", "Metáfora", "Hipérbole", "Personificación"], k: "NW89RT10aA==" },
            { id: "l3", subtema: "Comprensión lectora (inferencia)", dificultad: "medio",
              enunciado: "«Cuando llegó el sobre de la universidad con el resultado de su postulación, Sofía lo dejó sobre la mesa sin abrirlo durante toda la tarde. Caminaba alrededor, lo miraba y volvía a sus tareas».<br>¿Qué se infiere del comportamiento de Sofía?",
              opciones: ["No le interesa estudiar en la universidad.", "Ya sabía que no había sido aceptada.", "Siente nervios ante el posible resultado.", "Estaba enojada con su familia."], k: "Nm89Rj10aA==" },
            { id: "l4", subtema: "Concordancia", dificultad: "medio-alto",
              enunciado: "¿Qué oración presenta un <strong>error</strong> de concordancia?",
              opciones: ["La mayoría de los estudiantes llegó temprano.", "Ni Pedro ni Juan vinieron a clase.", "El equipo y su entrenador viajaron a Cuenca.", "Los problemas que surgieron fue resuelto rápidamente."], k: "N289Rz10aA==" },
            { id: "l5", subtema: "Categorías gramaticales", dificultad: "medio",
              enunciado: "En la oración «Los jóvenes estudiaban <strong>atentamente</strong> en la biblioteca», la palabra destacada es:",
              opciones: ["un adverbio de modo.", "un adjetivo calificativo.", "un sustantivo abstracto.", "un verbo en gerundio."], k: "OG89RD10aA==" },
            { id: "l6", subtema: "Sujeto y predicado", dificultad: "medio-alto",
              enunciado: "¿Cuál es el núcleo del sujeto en «El viejo faro de la costa iluminaba las noches de tormenta»?",
              opciones: ["viejo", "faro", "costa", "noches"], k: "OW89RT10aA==" },
            { id: "l7", subtema: "Tipología textual", dificultad: "medio",
              enunciado: "Un texto cuyo propósito principal es convencer al lector de adoptar una postura mediante razones y evidencias es un texto:",
              opciones: ["expositivo.", "narrativo.", "argumentativo.", "descriptivo."], k: "Om89Rj10aA==" },
            { id: "l8", subtema: "Ortografía", dificultad: "difícil",
              enunciado: "¿En qué serie <strong>todas</strong> las palabras están bien escritas?",
              opciones: ["exhuberante, absorver, coibido", "exuberante, absorver, cohibido", "exhuberante, absorber, cohíbido", "exuberante, absorber, cohibido"], k: "O289Rz10aA==" },
            { id: "l9", subtema: "Figuras literarias", dificultad: "medio",
              enunciado: "«Lloró tanto que formó un río con sus lágrimas».<br>¿Qué figura literaria se emplea?",
              opciones: ["Hipérbole", "Símil", "Personificación", "Onomatopeya"], k: "PG89RD10aA==" },
            { id: "l10", subtema: "Idea principal", dificultad: "medio-alto",
              enunciado: "«La tecnología no es buena ni mala: depende del uso que le demos. Un mismo celular puede servir para aprender un idioma o para perder horas frente a contenido sin valor».<br>¿Cuál es la idea principal del texto?",
              opciones: ["Los celulares son perjudiciales para los jóvenes.", "El valor de la tecnología depende de cómo se utilice.", "Aprender idiomas es el mejor uso de la tecnología.", "La tecnología siempre genera pérdida de tiempo."], k: "MzRvPUU9dGg=" }
          ]
        }
      ]
    }
  ],

  /* -------- Escala Likert (no cambiar el orden: 1 → 5) -------- */
  likert: ["Nunca", "Casi nunca", "A veces", "Casi siempre", "Siempre"],

  /* -------- Dimensiones emocionales e interpretación por nivel -------- */
  dimensiones: {
    autoconocimiento: {
      nombre: "Autoconocimiento",
      bajo: "Te cuesta ponerle nombre a lo que sientes y reconocer cómo influye en tu estudio.",
      medio: "Reconoces tus emociones en la mayoría de situaciones, aunque a veces te toman por sorpresa.",
      alto: "Identificas con claridad tus emociones, tus fortalezas y tus límites.",
      tip: "Al terminar cada sesión de estudio, anota en una línea cómo te sentiste y por qué."
    },
    autorregulacion: {
      nombre: "Autorregulación",
      bajo: "Las emociones intensas y las distracciones suelen ganarte la partida.",
      medio: "Sueles controlar tus reacciones, pero bajo presión se te complica.",
      alto: "Manejas bien tus impulsos y mantienes la calma y la concentración en momentos tensos.",
      tip: "Antes de reaccionar, haz una pausa de 10 segundos y respira profundo tres veces."
    },
    motivacion: {
      nombre: "Motivación y metas",
      bajo: "Te cuesta sostener el esfuerzo cuando los resultados no llegan rápido.",
      medio: "Tienes metas, aunque tu constancia varía según el día.",
      alto: "Te pones metas claras y perseveras para cumplirlas.",
      tip: "Divide tu meta de ingreso en metas semanales pequeñas y celebra cada una."
    },
    empatia: {
      nombre: "Empatía",
      bajo: "A veces no notas cómo se sienten las personas a tu alrededor.",
      medio: "Percibes el estado de ánimo de los demás en situaciones claras.",
      alto: "Captas con facilidad lo que sienten los demás y respondes con sensibilidad.",
      tip: "En tu próxima conversación, pregunta «¿cómo estás?» y escucha sin interrumpir."
    },
    habilidades_sociales: {
      nombre: "Habilidades sociales",
      bajo: "Expresar desacuerdos, pedir ayuda o participar frente a otros te resulta difícil.",
      medio: "Te relacionas bien, aunque los conflictos o hablar en público todavía te incomodan.",
      alto: "Te comunicas con asertividad, pides ayuda cuando la necesitas y aportas en grupo.",
      tip: "Practica decir «yo pienso… porque…» en lugar de «tú siempre…»."
    },
    ansiedad: {
      nombre: "Manejo de la ansiedad y la frustración",
      bajo: "La presión de los exámenes y los malos resultados te afectan bastante.",
      medio: "Sientes nervios ante las pruebas, pero en general logras manejarlos.",
      alto: "Enfrentas los exámenes con calma y usas los errores para mejorar.",
      tip: "Haz simulacros cronometrados: acostumbrarte al formato reduce los nervios el día real."
    }
  },

  /* -------- Recomendación por bloque cuando sale bajo -------- */
  recomendaciones: {
    rv: "Lee a diario un texto breve y subraya palabras nuevas; practica analogías, antónimos en contexto y términos excluidos.",
    rla: "En las series de figuras, identifica primero qué cambia (posición, número, relleno) y luego cómo cambia; practica deducción lógica.",
    rn: "Practica porcentajes, fracciones y problemas de edades y móviles planteando la ecuación antes de calcular.",
    mat: "Repasa geometría, trigonometría y probabilidad con ejercicios graduados y revisa siempre las unidades.",
    alg: "Refuerza productos notables, factorización, inecuaciones y propiedades de exponentes y logaritmos.",
    fis: "Antes de calcular, dibuja el problema y anota los datos con sus unidades; repasa cinemática, dinámica y energía.",
    qui: "Repasa el concepto de mol, la nomenclatura y el balanceo; practica estequiometría paso a paso.",
    len: "Repasa reglas de tildación y ortografía, concordancia y figuras literarias; practica comprensión lectora inferencial."
  }
};
