/* FOR · Reto del formador · web móvil del participante.
   - Sin cuenta ni correo: solo nombre o alias.
   - Una pregunta por pantalla, se puede volver atrás y revisar antes de entregar.
   - La corrección la hace el servidor (Apps Script). Este archivo no conoce las soluciones.
   - Las respuestas se guardan en el navegador hasta que el servidor confirma que están guardadas.
     El reintento usa el mismo identificador, así que no duplica la fila. */
(function () {
  'use strict';
  const BANCO = window.RETO_PREGUNTAS;
  const API = (window.RETO_CONFIG || {}).api || '';
  const SIMULADOR = window.RETO_SIMULADOR || null;  // solo en la vista previa local
  const CLAVE = 'reto-for-' + BANCO.version;
  const N = BANCO.preguntas.length;
  const app = document.getElementById('app');
  const LETRAS = ['A', 'B', 'C', 'D'];

  const nuevoId = () => {
    if (window.crypto && crypto.randomUUID) return crypto.randomUUID();
    const b = new Uint8Array(16); crypto.getRandomValues(b);
    return Array.from(b, (x) => x.toString(16).padStart(2, '0')).join('').replace(/^(.{8})(.{4})(.{4})(.{4})/, '$1-$2-$3-$4-');
  };
  const leer = () => { try { return JSON.parse(localStorage.getItem(CLAVE)) || null; } catch (e) { return null; } };
  const guardar = () => { try { localStorage.setItem(CLAVE, JSON.stringify(est)); } catch (e) { /* modo privado: sigue en memoria */ } };
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

  let est = leer() || { id: nuevoId(), alias: '', fase: 'inicio', actual: 0, respuestas: {}, resultado: null };
  if (est.fase === 'enviando') est.fase = 'error';  // se cerró la página durante el envío: se reintenta con el mismo id

  /* ---------- Pantallas ---------- */
  function cabecera(paso) {
    const pct = paso == null ? 0 : (paso + 1) / N * 100;
    return `<header class="r-cab"><span class="mono r-marca">Reto del formador</span>
      ${paso == null ? '' : `<span class="mono r-cuenta">${paso + 1}/${N}</span>`}
      <span class="r-barra" aria-hidden="true"><i style="width:${pct}%"></i></span></header>`;
  }
  function inicio() {
    return `${cabecera(null)}
    <section class="r-pantalla r-inicio">
      <p class="mono r-chip">IA para formadores · 18/12/2026</p>
      <h1>Reto del formador</h1>
      <p class="r-lead">Ocho casos de la charla con algún dato cambiado. Sin prisa: no cuenta la velocidad.</p>
      <form id="f-alias" class="r-alias" autocomplete="off">
        <label for="alias">Tu nombre o alias</label>
        <input id="alias" name="alias" maxlength="30" required value="${esc(est.alias)}" placeholder="Por ejemplo, Lámpara 2" enterkeyhint="go" autocapitalize="words">
        <button class="r-boton principal" type="submit">Empezar</button>
      </form>
      <p class="r-priv">No hace falta cuenta ni correo. Solo se guardan tu alias, tus respuestas y la puntuación, en una hoja privada del ponente. En pantalla solo se proyectan resultados sin nombres.</p>
    </section>`;
  }
  function pregunta(k) {
    const q = BANCO.preguntas[k], elegida = est.respuestas[q.id], ultima = k === N - 1;
    return `${cabecera(k)}
    <section class="r-pantalla r-pregunta" data-k="${k}">
      <p class="mono r-chip">${esc(q.tema)}</p>
      <h2 class="r-enunciado">${esc(q.enunciado)}</h2>
      <ol class="r-opciones" role="radiogroup" aria-label="Opciones">
        ${q.opciones.map((o, i) => `<li><button type="button" class="r-opcion${elegida === o.id ? ' elegida' : ''}" role="radio" aria-checked="${elegida === o.id}" data-op="${o.id}"><span class="mono l">${LETRAS[i]}</span><span class="t">${esc(o.texto)}</span></button></li>`).join('')}
      </ol>
    </section>
    <nav class="r-pie">
      <button type="button" class="r-boton" data-ir="${k - 1}" ${k === 0 ? 'disabled' : ''}>← Anterior</button>
      <button type="button" class="r-boton principal" data-ir="${ultima ? 'revision' : k + 1}" ${elegida ? '' : 'disabled'}>${ultima ? 'Revisar' : 'Siguiente →'}</button>
    </nav>`;
  }
  function revision() {
    const faltan = BANCO.preguntas.filter((q) => !est.respuestas[q.id]).length;
    return `${cabecera(N - 1)}
    <section class="r-pantalla r-revision">
      <p class="mono r-chip">Antes de entregar</p>
      <h2>Revisa tus respuestas</h2>
      <p class="r-lead">Toca una para cambiarla.</p>
      <ol class="r-lista">
        ${BANCO.preguntas.map((q, k) => { const i = q.opciones.findIndex((o) => o.id === est.respuestas[q.id]); return `<li><button type="button" class="r-fila${i < 0 ? ' falta' : ''}" data-ir="${k}">
          <span class="mono n">${k + 1}</span><span class="d"><b>${esc(q.tema)}</b><span>${i < 0 ? 'Sin responder' : LETRAS[i] + ' · ' + esc(q.opciones[i].texto)}</span></span></button></li>`; }).join('')}
      </ol>
    </section>
    <nav class="r-pie">
      <button type="button" class="r-boton" data-ir="${N - 1}">← Volver</button>
      <button type="button" class="r-boton principal" data-entregar ${faltan ? 'disabled' : ''}>${faltan ? 'Faltan ' + faltan : 'Entregar'}</button>
    </nav>`;
  }
  function enviando() {
    return `${cabecera(N - 1)}<section class="r-pantalla r-estado"><span class="r-girando" aria-hidden="true"></span><h2>Guardando tu entrega…</h2><p class="r-lead">No cierres esta página.</p></section>`;
  }
  function error() {
    return `${cabecera(N - 1)}<section class="r-pantalla r-estado">
      <p class="mono r-chip ambar">Sin confirmar</p>
      <h2>No se ha podido guardar</h2>
      <p class="r-lead">${esc(est.error || 'Revisa la conexión.')} Tus respuestas siguen en este teléfono. Al reintentar no se duplica la entrega.</p>
      <button type="button" class="r-boton principal ancho" data-entregar>Reintentar</button>
      <button type="button" class="r-boton ancho" data-ir="revision">Revisar respuestas</button>
    </section>`;
  }
  function resultado() {
    const r = est.resultado;
    const fallos = r.fallos || [];
    return `${cabecera(null)}
    <section class="r-pantalla r-resultado">
      <p class="mono r-chip ok">Entrega guardada${r.repetida ? ' · ya estaba registrada' : ''}</p>
      <p class="r-nota"><b>${r.puntuacion}</b><span>/${r.total}</span></p>
      <p class="r-lead">${r.puntuacion === r.total ? 'Todas correctas.' : fallos.length === 1 ? 'Una para repasar:' : 'Estas son las que conviene repasar:'}</p>
      <ol class="r-fallos">
        ${fallos.map((f) => `<li><p class="mono n">Pregunta ${f.n} · ${esc(f.tema)}</p>
          <p class="tuya"><span>Tu respuesta</span>${esc(f.elegida)}</p>
          <p class="buena"><span>Correcta</span>${esc(f.correcta)}</p>
          <p class="por">${esc(f.explicacion)}</p></li>`).join('')}
      </ol>
      <p class="r-priv">Gracias, ${esc(est.alias)}. Mira la pantalla: comentamos las dos preguntas con más dudas.</p>
    </section>`;
  }

  /* ---------- Render con transición breve (sin esperas para leer) ---------- */
  let dir = 0;
  function pintar() {
    const html = { inicio, revision, enviando, error, resultado }[est.fase];
    app.innerHTML = html ? html() : pregunta(est.actual);
    app.dataset.fase = est.fase;
    const p = app.querySelector('.r-pantalla');
    if (p && dir) { p.classList.add(dir > 0 ? 'entra-der' : 'entra-izq'); requestAnimationFrame(() => requestAnimationFrame(() => p.classList.remove('entra-der', 'entra-izq'))); }
    dir = 0;
    window.scrollTo(0, 0);
    const foco = app.querySelector('#alias') || app.querySelector('h1, h2');
    if (foco && est.fase !== 'inicio') { foco.setAttribute('tabindex', '-1'); foco.focus({ preventScroll: true }); }
  }
  function ir(destino) {
    if (destino === 'revision') { dir = 1; est.fase = 'revision'; }
    else {
      const k = Math.max(0, Math.min(N - 1, Number(destino)));
      dir = est.fase === 'pregunta' && k > est.actual ? 1 : -1;
      est.fase = 'pregunta'; est.actual = k;
    }
    guardar(); pintar();
  }

  async function entregar() {
    if (!API && !SIMULADOR) { est.fase = 'error'; est.error = 'El servicio del reto aún no está configurado.'; guardar(); pintar(); return; }
    est.fase = 'enviando'; guardar(); pintar();
    const cuerpo = JSON.stringify({ id: est.id, alias: est.alias, version: BANCO.version, respuestas: est.respuestas });
    try {
      let r;
      if (SIMULADOR) r = await SIMULADOR(cuerpo);
      else {
        const ctl = new AbortController(); const t = setTimeout(() => ctl.abort(), 20000);
        const resp = await fetch(API, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: cuerpo, signal: ctl.signal, redirect: 'follow' });
        clearTimeout(t);
        r = await resp.json();
      }
      if (r && r.ok && r.guardado) { est.fase = 'resultado'; est.resultado = r; est.error = ''; if (r.respuestas) est.respuestas = r.respuestas; }
      else { est.fase = 'error'; est.error = (r && r.mensaje) || 'El servidor no ha confirmado la entrega.'; }
    } catch (e) {
      est.fase = 'error'; est.error = e && e.name === 'AbortError' ? 'La conexión ha tardado demasiado.' : 'No hay conexión con el servidor.';
    }
    guardar(); pintar();
  }

  /* ---------- Eventos ---------- */
  app.addEventListener('submit', (e) => {
    e.preventDefault();
    const v = app.querySelector('#alias').value.replace(/\s+/g, ' ').trim();
    if (!v) return;
    est.alias = v.slice(0, 30); dir = 1; est.fase = 'pregunta'; est.actual = 0; guardar(); pintar();
  });
  app.addEventListener('click', (e) => {
    const op = e.target.closest('[data-op]');
    if (op) {
      const q = BANCO.preguntas[est.actual];
      est.respuestas[q.id] = op.dataset.op; guardar();
      app.querySelectorAll('.r-opcion').forEach((b) => { const s = b === op; b.classList.toggle('elegida', s); b.setAttribute('aria-checked', s); });
      const sig = app.querySelector('.r-pie .principal'); if (sig) sig.disabled = false;
      return;
    }
    const d = e.target.closest('[data-ir]'); if (d && !d.disabled) { ir(d.dataset.ir); return; }
    if (e.target.closest('[data-entregar]')) entregar();
  });
  document.addEventListener('keydown', (e) => {
    if (est.fase !== 'pregunta' || e.target.tagName === 'INPUT') return;
    const k = ['a', 'b', 'c', 'd', '1', '2', '3', '4'].indexOf(e.key.toLowerCase());
    if (k >= 0) { const b = app.querySelectorAll('.r-opcion')[k % 4]; if (b) b.click(); }
  });
  pintar();
})();
