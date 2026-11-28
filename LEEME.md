# Simulador de Admisión Universitaria · Preuniversitario Equinoccio

Evaluación web con tres pruebas, en este orden:

| Orden | Prueba | Preguntas | Tiempo |
|---|---|---|---|
| 1 | Emocional | 30 (24 Likert + 6 situacionales) | **Sin límite** |
| 2 | Psicotécnica: verbal 14 · lógico-abstracto 13 · numérico 13 | 40 | 40 min |
| 3 | Conocimientos: Matemáticas 10 · Álgebra 10 · Física 10 · Química 10 · Lenguaje 10 | 50 | 65 min |
| | **Parte cronometrada** | **90** | **1 h 45 min** |

Incluye guardado automático, continuación en otro dispositivo con cédula y código, advertencia al cambiar de pestaña, informe diagnóstico en PDF y envío de resultados por correo. Está adaptada para celulares.

**Estado: versión completa.** El banco tiene las 120 preguntas (90 académicas con clave y explicación + 30 emocionales). Distribución de dificultad de las académicas: 33 % media, 48 % media-alta y 19 % difícil.

## Qué se sube y qué no

- Sube a GitHub **solo el contenido de la carpeta `simulador`**.
- La carpeta **`PARA_DOCENTES_NO_SUBIR`** (solucionario y generador de claves) es solo para el equipo docente: **no la subas ni la compartas con estudiantes**.

## Archivos

| Archivo | Para qué sirve |
|---|---|
| `index.html` | Estructura de las pantallas |
| `styles.css` | Diseño con los colores de Equinoccio |
| `app.js` | Lógica: cronómetros, guardado, informe y envío. **Al inicio está `CONFIG`** |
| `preguntas.js` | Banco de preguntas (aquí se editan y añaden) |
| `apps-script.gs` | Código para Google Apps Script (correo + Hoja de Google) |
| `vendor/html2pdf.bundle.min.js` | Librería que genera el PDF (incluida para que funcione aunque falle internet) |
| `assets/logo.jpg` | Logo institucional (ya incluido) |
| `assets/matty.jpg` | Matty, la mascota (ya incluida) |

Para cambiar una imagen, reemplaza el archivo manteniendo el mismo nombre.

---

## 1. Publicar en GitHub Pages

1. Entra a GitHub con la cuenta **edwiningav-gif** y crea un repositorio público, por ejemplo `simulador-equinoccio`.
2. Pulsa **Add file → Upload files** y arrastra todos los archivos y las carpetas `assets` y `vendor`.
3. Pulsa **Commit changes**.
4. Ve a **Settings → Pages**. En *Branch* elige `main` y la carpeta `/ (root)`, y pulsa **Save**.
5. En uno o dos minutos la página estará en:
   `https://edwiningav-gif.github.io/simulador-equinoccio/`

**Para probar sin esperar 1 h 45 min**, añade `?demo` al final de la dirección. Así los tiempos se dividen para 10:
`https://edwiningav-gif.github.io/simulador-equinoccio/?demo`

## 2. Configurar el envío por correo (unos 10 minutos)

1. Abre [Google Sheets](https://sheets.google.com) con la cuenta **edwiningav@gmail.com** y crea una hoja nueva llamada «Resultados Simulador Equinoccio».
2. En esa hoja ve a **Extensiones → Apps Script**.
3. Borra el código que aparece y pega todo el contenido de `apps-script.gs`. Guarda con el ícono del disquete.
4. Arriba, en el selector de funciones, elige **probarEnvio** y pulsa **Ejecutar**. Google te pedirá permisos:
   *Revisar permisos → elige tu cuenta → Configuración avanzada → Ir al proyecto (no seguro) → Permitir*.
   Es tu propio script, por eso Google muestra ese aviso. Deberías recibir un correo de prueba con un PDF adjunto.
5. Pulsa **Implementar → Nueva implementación**. En el engranaje elige **Aplicación web** y configura:
   - Descripción: `Simulador v1`
   - Ejecutar como: **Yo (edwiningav@gmail.com)**
   - Quién tiene acceso: **Cualquier persona**
6. Pulsa **Implementar** y copia la **URL de la aplicación web** (termina en `/exec`).
7. Abre `app.js` y reemplaza `PEGAR_AQUI` por esa URL:
   ```js
   URL_APPS_SCRIPT: "https://script.google.com/macros/s/XXXXXXXX/exec",
   ```
8. Sube el `app.js` modificado a GitHub.

Desde entonces, por cada estudiante:
- cada minuto se actualiza su fila en la pestaña **Sesiones** (copia en línea para continuar en otro dispositivo);
- al cerrar cada prueba se guarda una fila en la pestaña **Avances** (respaldo de respuestas);
- al terminar se guarda una fila en **Resultados** y llega un correo a **edwiningav@gmail.com** con el informe en PDF.

> **¿Ya tenías el Apps Script instalado de la versión anterior?** Reemplaza todo el código por el nuevo `apps-script.gs` y publica una versión nueva: Implementar → Administrar implementaciones → lápiz → Versión: *Nueva versión* → Implementar. La URL no cambia.

> **Límites:** una cuenta Gmail gratuita puede enviar unos 100 correos diarios desde Apps Script; si se supera, los resultados igual quedan en la Hoja. Con la copia en línea cada minuto, el servicio gratuito funciona bien con unos **40–50 estudiantes rindiendo al mismo tiempo**. Para grupos más grandes, conviene escalonar los turnos.
>
> **Si cambias el código de `apps-script.gs`:** ve a Implementar → Administrar implementaciones → editar (lápiz) → Versión: *Nueva versión*. La URL no cambia.
>
> **Logo en el correo:** en `apps-script.gs`, pon en `URL_LOGO` la dirección pública del logo, por ejemplo `https://edwiningav-gif.github.io/simulador-equinoccio/assets/logo.jpg`.

## 3. Cómo funciona el guardado

- Las respuestas se guardan en el navegador del estudiante cada vez que contesta, cada 15 segundos y al cambiar de pregunta. Además, hay una copia en línea cada minuto (ver sección 4).
- Si se va el internet, la evaluación sigue funcionando y los envíos quedan en cola. Se mandan solos cuando vuelve la conexión.
- Si se cierra o recarga la página, al abrirla otra vez **en el mismo equipo y navegador** aparece «Continuar». El cronómetro sigue corriendo, porque se guarda la hora límite.
- Para seguir en **otro** equipo se usan la cédula y el código (sección 4).
- **En el modo incógnito el guardado no es confiable.** Pide a los estudiantes que usen una ventana normal.

## 4. Continuar en otro dispositivo (cédula + código)

Solo funciona cuando el envío por correo ya está configurado (paso 2).

- El estudiante escribe su **cédula** (o pasaporte) al inicio. Si el número no parece una cédula ecuatoriana válida, la página solo le pide que lo revise; no lo bloquea.
- En la pantalla de instrucciones recibe un **código de 4 dígitos**, que además queda visible en la barra superior durante el examen. Debe anotarlo.
- Si su equipo falla, abre la página en otro dispositivo y pulsa **«¿Empezaste en otro dispositivo? Continúa con tu cédula y código»**. Sigue en la misma pregunta, con el mismo orden de preguntas y el mismo cronómetro, que se calcula con la hora del servidor de Google.
- El primer equipo se bloquea en menos de un minuto («Tu evaluación continúa en otro dispositivo»), y el servidor ya no acepta respuestas desde él.
- La copia en línea se actualiza cada minuto, al cambiar de bloque, al cerrar cada prueba y al salir de la pestaña. Si el equipo se apagó de golpe, se puede perder lo respondido en el último minuto.
- Si el estudiante escribe mal el código, puede volver a intentarlo sin límite (la evaluación es supervisada).
- **¿Olvidó su código?** Lo ves en la pestaña **Sesiones** de tu Hoja (columna «Código»), junto a su cédula.
- Si alguien intenta empezar una evaluación nueva con una cédula que tiene otra en curso, la página le pide el código. Una evaluación sin actividad durante 6 horas se considera abandonada, y entonces sí se puede empezar otra.
- La cédula es un dato personal de menores de edad: aparece en el informe y en tu Hoja privada. No compartas la Hoja.

### Cambio de pestaña

Si el estudiante cambia de pestaña, de ventana o de aplicación durante cualquiera de las tres pruebas, al volver ve una advertencia: eso se considera un posible intento de trampa. Cada salida se cuenta y aparece en el informe PDF, en el correo y en la columna «Salidas de la evaluación» de la Hoja. Una recarga de la página no cuenta como salida.

## 5. Editar o añadir preguntas (`preguntas.js`)

**Este archivo es público**: lo descarga el navegador de cada estudiante. Por eso no contiene respuestas legibles ni explicaciones. Las claves están codificadas, y las explicaciones y respuestas están en el **solucionario para docentes**, que va aparte.

Cada pregunta académica tiene esta forma:

```js
{
  id: "f11",                        // único
  subtema: "Trabajo y energía",     // aparece en el informe si se falla
  dificultad: "medio-alto",
  enunciado: "Texto de la pregunta (puede usar <sup>, <sub>, <b>…)",
  opciones: ["opción A", "opción B", "opción C", "opción D"],
  k: "CLAVE_CODIFICADA"
}
```

**Para generar la clave `k`:** abre en tu navegador `PARA_DOCENTES_NO_SUBIR/generar-clave.html`, escribe el id y la letra correcta (según el orden en que escribiste las opciones) y copia el resultado. En pantalla, las opciones se barajan solas.

**Nunca escribas la explicación ni la respuesta dentro de `preguntas.js`.** Anótalas en tu solucionario.

> Las claves no se ven a simple vista ni aparecen en ninguna pantalla ni en el PDF del estudiante. Aun así, una página que funciona sin internet necesita las claves dentro del navegador para calificar. Una persona con conocimientos avanzados de programación podría llegar a descifrarlas. Para una evaluación diagnóstica supervisada, este nivel es suficiente.

## 6. Opciones en `CONFIG` (inicio de `app.js`)

- `MENSAJES_MATTY`: frases de Matty entre una prueba y otra.
- Tiempos: en `preguntas.js`, cada prueba tiene `minutos` (0 = sin límite) y cada bloque `minutosSugeridos` (solo orientativo).
- `DIRECCION`, `ESLOGAN`: textos del pie y del encabezado del informe.

## 7. Varios simuladores con el mismo Apps Script

Un solo Apps Script y una sola Hoja de Google sirven para **todos** los simuladores que crees, aunque estén en repositorios distintos.

- Cada simulador tiene su nombre en `app.js`: `SIMULADOR: "UCE-EPN Diciembre 2026"`. **Debe ser distinto en cada simulador.**
- En la Hoja, las pestañas Sesiones, Avances y Resultados tienen una columna **Simulador** para filtrar.
- El asunto del correo empieza con el nombre del simulador.
- Un mismo estudiante puede rendir varios simuladores con la misma cédula: cada uno tiene su propio código y su propio avance, y no se mezclan.

**Crear un simulador nuevo:**
1. Crea en GitHub un repositorio vacío y público (por ejemplo `simulacro-epn-enero`) y da acceso a la app de Claude.
2. Copia los archivos de este simulador y cambia en `app.js` el nombre `SIMULADOR`. En `preguntas.js` cambia las preguntas y los tiempos (`minutos` de cada prueba).
3. No cambies `URL_APPS_SCRIPT`: usa la misma URL.
4. Activa GitHub Pages (Settings > Pages > main > / (root)).

## 8. Consejos para el día del simulacro

- Abre la página un rato antes en cada equipo para que cargue completa. Después ya no necesita internet hasta el envío final.
- Si varios estudiantes usan el mismo equipo por turnos, al terminar cada uno debe descargar su PDF. Luego se pulsa **Nueva evaluación (otro estudiante)**.
- Revisa la pestaña *Resultados* de tu Hoja para tener la vista general del grupo.
