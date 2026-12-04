let reportes = [];
let noticiaCount = 0;
let contextoReporteActual = null;

window.navegarA = function(idVista) {
    document.querySelectorAll('[id^="view-"]').forEach(el => el.classList.add('hidden'));
    const destino = document.getElementById(idVista);
    if (destino) {
        destino.classList.remove('hidden');
        window.scrollTo({ top: 0, behavior: 'smooth' });
    }
    if (idVista === 'view-menu' && window.menuActivar) window.menuActivar();
};

document.addEventListener("DOMContentLoaded", () => {
    const container = document.getElementById('noticias-container');
    if (container && container.children.length === 0) {
        window.agregarNoticia();
    }

    // ---- Chat del asistente: Enter envía, Shift+Enter agrega línea nueva,
    // y el textarea crece solo con el texto sin perder lo que se escribe ----
    const chatInput = document.getElementById('chat-input');
    if (chatInput) {
        const autoResize = () => {
            chatInput.style.height = 'auto';
            chatInput.style.height = Math.min(chatInput.scrollHeight, 112) + 'px';
        };
        chatInput.addEventListener('input', autoResize);
        chatInput.addEventListener('keydown', (e) => {
            if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                window.enviarPregunta();
            }
        });
    }
});

window.agregarNoticia = function() {
    noticiaCount++;
    const id = noticiaCount;
    const container = document.getElementById('noticias-container');
    if (!container) return;

    const div = document.createElement('div');
    // CLASE CLAVE: Añadido 'noticia-item' para que el selector la encuentre siempre
    div.className = 'noticia-item bg-slate-50 border border-slate-200 rounded-lg p-5 mb-4';
    div.id = `noticia-${id}`;
    div.innerHTML = `
        <div class="flex justify-between items-center mb-3">
            <span class="font-bold text-sm text-navy">Fuente ${id}</span>
            ${id > 1 ? `<button onclick="window.eliminarNoticia(${id})" class="text-red-500 text-xs hover:underline font-bold"><i class="fa-solid fa-trash"></i> Quitar</button>` : ''}
        </div>
        <input type="text" id="link-${id}" class="w-full border border-slate-300 rounded-md px-3 py-2 text-sm mb-3 focus:outline-none focus:border-teal" placeholder="Enlace web de la noticia (opcional)">
        <textarea id="articulo-${id}" class="w-full border border-slate-300 rounded-md px-3 py-2 text-sm h-32 focus:outline-none focus:border-teal" placeholder="Pega el texto completo de la noticia aquí..."></textarea>
    `;
    container.appendChild(div);
};

window.eliminarNoticia = function(id) {
    document.getElementById(`noticia-${id}`)?.remove();
};

window.analizarTodas = async function() {
    const btn = document.getElementById('btnAnalizar');
    const status = document.getElementById('status');

    // Selector blindado que busca las cajas de noticias
    const items = document.querySelectorAll('.noticia-item');
    if (items.length === 0) {
        alert('Agrega al menos una noticia.');
        return;
    }

    const noticias = [];
    let valido = true;

    items.forEach(item => {
        const id = item.id.replace('noticia-', '');
        const linkEl = document.getElementById(`link-${id}`);
        const textoEl = document.getElementById(`articulo-${id}`);

        const link = linkEl ? linkEl.value.trim() : '';
        const texto = textoEl ? textoEl.value.trim() : '';

        if (!texto) {
            if (textoEl) textoEl.classList.add('border-red-500');
            valido = false;
        } else {
            if (textoEl) textoEl.classList.remove('border-red-500');
            noticias.push({ link, texto });
        }
    });

    if (!valido || noticias.length === 0) {
        alert('Por favor, completa el texto de la noticia en todas las fuentes agregadas.');
        return;
    }

    if (btn) { btn.disabled = true; btn.classList.add('opacity-50'); }
    reportes = [];

    for (let i = 0; i < noticias.length; i++) {
        if (status) status.innerHTML = `<i class="fa-solid fa-spinner fa-spin text-teal"></i> Analizando fuente ${i + 1} de ${noticias.length}...`;
        try {
            const res = await SarlaftAuth.authFetch('/api/analizar', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ articulos: [noticias[i].texto], link: noticias[i].link })
            });
            if (!res.ok) throw new Error("Error en el servidor");
            const result = await res.json();
            result._link = noticias[i].link;
            reportes.push(result);
        } catch (e) {
            alert(`Error procesando fuente ${i + 1}: ${e.message}`);
            if (btn) { btn.disabled = false; btn.classList.remove('opacity-50'); }
            if (status) status.textContent = '';
            return;
        }
    }

    if (status) status.textContent = '';
    if (btn) { btn.disabled = false; btn.classList.remove('opacity-50'); }

    contextoReporteActual = reportes[0];

    renderTodosReportes();
    window.navegarA('view-reporte');
    document.getElementById('asistente-flotante').classList.remove('hidden');

    // Guardar la sesión en el historial del analista (incluye el chat).
    window.__chatLog = [];
    const ch = document.getElementById('chat-historial');
    if (ch) ch.innerHTML = '<div class="text-center text-teal text-xs mb-3 border-b pb-2">Reporte cargado. Asistente listo para responder.</div>';
    try {
        await Historial.nueva('noticias', (reportes[0] && reportes[0].titulo) || 'Análisis de noticias',
            () => { guardarManual(); return { reportes, fuentes: noticias, chat: window.__chatLog }; });
    } catch (e) { console.warn('Historial:', e); }
};

window.restaurarNoticias = function(p, id, titulo) {
    reportes = p.reportes || [];
    contextoReporteActual = reportes[0] || null;
    window.__chatLog = p.chat || [];
    renderTodosReportes();
    document.querySelectorAll('.persona-card').forEach(aplicarManual);
    window.navegarA('view-reporte');
    document.getElementById('asistente-flotante').classList.remove('hidden');
    const h = document.getElementById('chat-historial');
    h.innerHTML = window.__chatLog.map(m => burbuja(m.r, m.t, m.f)).join('') || '<div class="text-center text-teal text-xs mb-3 border-b pb-2">Sesión restaurada.</div>';
    Historial.adoptar('noticias', id, titulo, () => { guardarManual(); return { reportes, fuentes: p.fuentes || [], chat: window.__chatLog }; });
};

window.volverNoticias = function() {
    window.navegarA('view-noticias');
    document.getElementById('asistente-flotante').classList.add('hidden');
    document.getElementById('panel-chat').classList.add('hidden');
};

window.toggleChat = function() {
    const panel = document.getElementById('panel-chat');
    if (panel.classList.contains('hidden')) {
        panel.classList.remove('hidden');
        panel.style.display = 'flex';
    } else {
        panel.classList.add('hidden');
        panel.style.display = 'none';
    }
};

function renderTodosReportes() {
    const cont = document.getElementById('reportes-container');
    if (!cont) return;
    cont.innerHTML = '';
    reportes.forEach((data, ri) => {
        const bloque = document.createElement('div');
        bloque.className = 'reporte-bloque mb-10';
        bloque.id = `reporte-${ri}`;
        bloque.innerHTML = buildReporteHTML(data, ri);
        cont.appendChild(bloque);
    });
}

function resaltar(texto) {
    if (!texto) return '';
    return String(texto).replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>');
}

function buildReporteHTML(data, ri) {
    const personasHTML = (data.personas || []).map((p, pi) => p.eliminada ? '' : buildPersonaHTML(p, ri, pi)).join('');
    const iconos = {
        cal: '<i class="fa-solid fa-calendar text-teal mr-1"></i>',
        lug: '<i class="fa-solid fa-location-dot text-teal mr-1"></i>',
        med: '<i class="fa-solid fa-newspaper text-teal mr-1"></i>'
    };

    return `
    <div class="cover bg-navy text-white rounded-xl p-8 mb-6 shadow-md" style="-webkit-print-color-adjust: exact; print-color-adjust: exact; background-color: #0f1b2d !important; color: white !important;">
        <h2 class="text-2xl font-extrabold mb-3">${data.titulo || '—'}</h2>
        <div class="meta flex flex-wrap gap-5 text-sm opacity-90">
            <span>${iconos.cal} ${data.fecha || 'No disponible'}</span>
            <span>${iconos.lug} ${data.lugar || 'No disponible'}</span>
            <span>${iconos.med} ${data.medio || 'No disponible'}</span>
        </div>
        ${data._link ? `<div class="mt-4 text-xs opacity-70 break-all"><i class="fa-solid fa-link mr-1"></i> ${data._link}</div>` : ''}
    </div>
    <div class="resumen bg-white border border-slate-200 border-l-4 border-l-gold rounded-lg p-6 mb-6 shadow-sm" style="-webkit-print-color-adjust: exact; print-color-adjust: exact; border-left-color: #c9a227 !important;">
        <h3 class="text-xs font-bold text-slate-500 uppercase tracking-widest mb-2">Resumen general</h3>
        <p class="text-sm text-navy leading-relaxed">${resaltar(data.resumen)}</p>
        <h3 class="text-xs font-bold text-slate-500 uppercase tracking-widest mt-5 mb-2">Hechos clave</h3>
        <ul class="list-disc pl-5 text-sm text-navy leading-relaxed space-y-1">${(data.hechos_clave || []).map(h => `<li>${resaltar(h)}</li>`).join('')}</ul>
    </div>
    <div id="personas-${ri}">${personasHTML}</div>
    <button class="add-persona-btn no-print mt-2 bg-green-50 text-green-700 border border-green-300 px-4 py-2 rounded-lg text-sm font-bold hover:bg-green-100 transition-colors" onclick="window.agregarPersona(${ri})">+ Agregar involucrado manualmente</button>
    ${buildFuentesHTML(data.fuentes_consultadas)}
    `;
}

function buildFuentesHTML(fuentes) {
    if (!fuentes || fuentes.length === 0) return '';
    const items = fuentes.map(f => `<li class="truncate"><a href="${f}" target="_blank" class="text-teal hover:underline">${f}</a></li>`).join('');
    return `
    <div class="resumen fuentes-consultadas bg-white border border-slate-200 rounded-lg p-6 mt-6 shadow-sm">
        <h3 class="text-xs font-bold text-slate-500 uppercase tracking-widest mb-3">Fuentes consultadas</h3>
        <ul class="list-disc pl-5 text-sm space-y-1">${items}</ul>
    </div>`;
}

function claseEstadoStyle(estado) {
    const e = String(estado || '').toLowerCase();
    if (e.includes('detenid')) return 'background-color: #b9770e !important; color: white !important;';
    if (e.includes('conden')) return 'background-color: #b3261e !important; color: white !important;';
    if (e.includes('prófug') || e.includes('profug')) return 'background-color: #6b21a8 !important; color: white !important;';
    if (e.includes('fallec')) return 'background-color: #6b7280 !important; color: white !important;';
    if (e.includes('asesin')) return 'background-color: #111827 !important; color: white !important;';
    return 'background-color: #3b5b7a !important; color: white !important;';
}

function filaTablaHTML(tipo, num, bcs, fid, prodbcs, prodfid, estado) {
    const tipoVal = tipo ? escaparHTML(tipo) : '<span class="text-slate-400 italic">Pendiente</span>';
    const numVal = num ? escaparHTML(num) : '<span class="text-slate-400 italic">Pendiente</span>';
    const bcsVal = bcs ? '<span class="font-bold text-green-700">✓ Sí</span>' : '<span class="text-slate-500">No</span>';
    const fidVal = fid ? '<span class="font-bold text-green-700">✓ Sí</span>' : '<span class="text-slate-500">No</span>';
    const estadoTxt = escaparHTML(estado || 'Investigado');
    return `
    <tr class="bg-white border-b">
        <td class="p-2 border font-semibold text-navy">${tipoVal}</td>
        <td class="p-2 border text-navy">${numVal}</td>
        <td class="p-2 border">${bcsVal}</td>
        <td class="p-2 border text-navy">${escaparHTML(prodbcs || '—')}</td>
        <td class="p-2 border">${fidVal}</td>
        <td class="p-2 border text-navy">${escaparHTML(prodfid || '—')}</td>
        <td class="p-2 border text-center"><span class="px-2 py-1 rounded-full text-[10px] font-bold uppercase tracking-wider" style="-webkit-print-color-adjust: exact; print-color-adjust: exact; ${claseEstadoStyle(estadoTxt)}">${estadoTxt}</span></td>
    </tr>`;
}

function buildPersonaHTML(p, ri, pi) {
    const manual = p.manual || {};
    const valor = k => escaparHTML(manual[k] || '');
    const cls = 'w-full border border-slate-300 rounded p-2 text-sm focus:border-navy outline-none';
    const nivelRaw = String(p.nivel_riesgo_sugerido || 'medio').toLowerCase().trim();
    let badgeStyle = 'background-color: #b9770e !important; color: white !important;';
    if (nivelRaw === 'alto') badgeStyle = 'background-color: #b3261e !important; color: white !important;';
    if (nivelRaw === 'bajo') badgeStyle = 'background-color: #2e7d32 !important; color: white !important;';
    const estados = ['Investigado', 'Detenido', 'Capturado', 'Imputado', 'Condenado', 'Absuelto', 'Prófugo', 'Fallecido', 'Asesinado', 'Víctima', 'Testigo'];
    const estadoActual = p.estado_proceso || 'Investigado';
    const opcionesEstado = estados.includes(estadoActual) ? estados : [estadoActual, ...estados];
    const editorNarrativo = p.es_manual ? `
        <div class="grid grid-cols-2 gap-4 mb-3">
            <div><label class="block text-xs font-bold text-slate-600 mb-1">Rol / vínculo</label><input type="text" value="${escaparHTML(p.cargo_o_actividad || '')}" data-pfield="cargo_o_actividad" oninput="window.actualizarCampoPersona(${ri},${pi},this)" class="${cls}"></div>
            <div><label class="block text-xs font-bold text-slate-600 mb-1">Hechos / delitos</label><textarea rows="2" data-pfield="rol_en_hechos" oninput="window.actualizarCampoPersona(${ri},${pi},this)" class="${cls}">${escaparHTML(p.rol_en_hechos || '')}</textarea></div>
            <div><label class="block text-xs font-bold text-slate-600 mb-1">Análisis de riesgo</label><textarea rows="2" data-pfield="analisis_riesgo" oninput="window.actualizarCampoPersona(${ri},${pi},this)" class="${cls}">${escaparHTML(p.analisis_riesgo || '')}</textarea></div>
            <div><label class="block text-xs font-bold text-slate-600 mb-1">¿Por qué este nivel?</label><textarea rows="2" data-pfield="justificacion_riesgo" oninput="window.actualizarCampoPersona(${ri},${pi},this)" class="${cls}">${escaparHTML(p.justificacion_riesgo || '')}</textarea></div>
        </div>` : '';
    const editorManual = `
        <div class="edit-fields no-print bg-slate-50 p-5 rounded-lg border border-slate-200 mt-5 shadow-inner">
            <h4 class="font-bold text-xs text-navy mb-3 uppercase tracking-wider">Completar Debida Diligencia Manual</h4>
            ${editorNarrativo}
            <div class="grid grid-cols-2 gap-4 mb-3">
                <div>
                    <label class="block text-xs font-bold text-slate-600 mb-1">Tipo de identificación *</label>
                    <select id="tipo-${ri}-${pi}" class="${cls}" onchange="window.actualizarTabla(${ri},${pi})">
                        <option value="">Seleccionar...</option><option value="?" ${manual.tipo === '?' ? 'selected' : ''}>Desconocido</option><option value="CC" ${manual.tipo === 'CC' ? 'selected' : ''}>Cédula de Ciudadanía</option><option value="CE" ${manual.tipo === 'CE' ? 'selected' : ''}>Cédula de Extranjería</option><option value="NIT" ${manual.tipo === 'NIT' ? 'selected' : ''}>NIT</option><option value="Pasaporte" ${manual.tipo === 'Pasaporte' ? 'selected' : ''}>Pasaporte</option>
                    </select>
                </div>
                <div>
                    <label class="block text-xs font-bold text-slate-600 mb-1">Número de identificación *</label>
                    <input type="text" id="num-${ri}-${pi}" value="${valor('num')}" class="${cls}" oninput="window.actualizarTabla(${ri},${pi})">
                </div>
            </div>
            <div class="flex gap-6 mb-3 text-sm font-bold text-slate-700">
                <label class="flex items-center gap-2 cursor-pointer"><input type="checkbox" id="bcs-${ri}-${pi}" ${manual.bcs ? 'checked' : ''} onchange="window.actualizarTabla(${ri},${pi})"> Cliente Banco (BCS)</label>
                <label class="flex items-center gap-2 cursor-pointer"><input type="checkbox" id="fid-${ri}-${pi}" ${manual.fid ? 'checked' : ''} onchange="window.actualizarTabla(${ri},${pi})"> Cliente Fiduciaria</label>
            </div>
            <div class="grid grid-cols-2 gap-4 mb-3">
                <div>
                    <label class="block text-xs font-bold text-slate-600 mb-1">Productos BCS</label>
                    <input type="text" id="prodbcs-${ri}-${pi}" value="${valor('prodbcs')}" class="${cls}" oninput="window.actualizarTabla(${ri},${pi})">
                </div>
                <div>
                    <label class="block text-xs font-bold text-slate-600 mb-1">Productos Fiduciaria</label>
                    <input type="text" id="prodfid-${ri}-${pi}" value="${valor('prodfid')}" class="${cls}" oninput="window.actualizarTabla(${ri},${pi})">
                </div>
            </div>
            <div class="mb-3">
                <label class="block text-xs font-bold text-slate-600 mb-1">Editar nombre del involucrado</label>
                <input type="text" id="nombre-edit-${ri}-${pi}" value="${escaparHTML(manual['nombre-edit'] || p.nombre || '')}" data-pfield="nombre" oninput="window.actualizarCampoPersona(${ri},${pi},this)" class="${cls}" placeholder="Nombre completo">
            </div>
            <div class="grid grid-cols-2 gap-4 mb-3">
                <div>
                    <label class="block text-xs font-bold text-slate-600 mb-1">Nivel de riesgo</label>
                    <select data-pfield="nivel_riesgo_sugerido" onchange="window.actualizarCampoPersona(${ri},${pi},this)" class="${cls}">${['alto', 'medio', 'bajo'].map(v => `<option value="${v}" ${nivelRaw === v ? 'selected' : ''}>${v[0].toUpperCase() + v.slice(1)}</option>`).join('')}</select>
                </div>
                <div>
                    <label class="block text-xs font-bold text-slate-600 mb-1">Estado del investigado</label>
                    <select data-pfield="estado_proceso" onchange="window.actualizarCampoPersona(${ri},${pi},this)" class="${cls}">${opcionesEstado.map(v => `<option value="${escaparHTML(v)}" ${estadoActual === v ? 'selected' : ''}>${escaparHTML(v)}</option>`).join('')}</select>
                </div>
            </div>
            <div>
                <label class="block text-xs font-bold text-slate-600 mb-1">Recomendación del analista</label>
                <textarea id="recom-${ri}-${pi}" class="w-full border border-slate-300 rounded p-3 text-sm h-20 focus:border-navy outline-none" placeholder="Escribe tu recomendación..." oninput="window.actualizarRecomendacion(${ri},${pi})">${valor('recom')}</textarea>
            </div>
        </div>`;

    return `
    <div class="persona-card bg-white border border-slate-200 rounded-xl p-6 mb-5 shadow-sm break-inside-avoid" id="persona-${ri}-${pi}" data-estado="${escaparHTML(p.estado_proceso || 'Investigado')}">
        <div class="flex justify-between items-start mb-4">
            <div class="flex gap-4 items-center">
                <div class="w-12 h-12 rounded-full bg-navy text-white flex items-center justify-center shadow" style="-webkit-print-color-adjust: exact; print-color-adjust: exact; background-color: #0f1b2d !important;"><i class="fa-solid fa-user"></i></div>
                <div>
                    <div class="font-bold text-lg text-navy" id="nombre-display-${ri}-${pi}">${escaparHTML(manual['nombre-edit'] || p.nombre || 'Sin identificar')}</div>
                    <div class="text-xs text-slate-500" id="rol-display-${ri}-${pi}">${escaparHTML(p.cargo_o_actividad || '')}</div>
                </div>
            </div>
            <div class="flex gap-3 items-center">
                <span id="riesgo-display-${ri}-${pi}" class="px-3 py-1 rounded-full text-xs font-bold uppercase tracking-widest shadow-sm" style="-webkit-print-color-adjust: exact; print-color-adjust: exact; ${badgeStyle}">${nivelRaw.toUpperCase()}</span>
                <button class="no-print text-red-500 hover:text-red-700 bg-red-50 p-2 rounded" onclick="window.eliminarPersona(${ri}, ${pi})"><i class="fa-solid fa-trash"></i></button>
            </div>
        </div>

        <div class="text-sm text-navy mb-5 space-y-2 leading-relaxed">
            <div><strong class="text-slate-800">Hechos / Delitos:</strong> <span id="hechos-display-${ri}-${pi}">${resaltar(escaparHTML(p.rol_en_hechos))}</span></div>
            <div><strong class="text-slate-800">Análisis de riesgo:</strong> <span id="analisis-display-${ri}-${pi}">${resaltar(escaparHTML(p.analisis_riesgo))}</span></div>
            <div class="text-xs text-slate-500 italic mt-2"><strong class="text-slate-600">¿Por qué este nivel?</strong> <span id="justificacion-display-${ri}-${pi}">${resaltar(escaparHTML(p.justificacion_riesgo)) || 'No especificado'}</span></div>
        </div>

        <div class="tabla-datos mt-4 overflow-x-auto rounded border">
            <table class="w-full text-left text-xs">
                <thead>
                    <tr class="bg-slate-50 text-navy" style="-webkit-print-color-adjust: exact; print-color-adjust: exact; background-color: #f8fafc !important;">
                        <th class="p-2 border">TIPO ID</th><th class="p-2 border">NÚMERO ID</th><th class="p-2 border">CTE BCS</th><th class="p-2 border">PROD BCS</th><th class="p-2 border">CTE FIDU</th><th class="p-2 border">PROD FIDU</th><th class="p-2 border text-center">ESTADO</th>
                    </tr>
                </thead>
                <tbody id="tabla-body-${ri}-${pi}">${filaTablaHTML(manual.tipo || '', manual.num || '', manual.bcs, manual.fid, manual.prodbcs || '', manual.prodfid || '', p.estado_proceso)}</tbody>
            </table>
        </div>

        <div class="recomendacion-box ${manual.recom ? '' : 'hidden'} mt-4 bg-amber-50 border-l-4 border-amber-500 p-4 rounded text-sm text-navy shadow-inner" id="recom-display-${ri}-${pi}" style="-webkit-print-color-adjust: exact; print-color-adjust: exact; background-color: #fffbeb !important; border-left-color: #f59e0b !important;">${manual.recom ? `<strong class="text-amber-900 block mb-1">Recomendación del analista:</strong> ${escaparHTML(manual.recom).replace(/\n/g, '<br>')}` : ''}</div>
        ${editorManual}
    </div>`;
}

window.actualizarTabla = function(ri, pi) {
    const tipo = document.getElementById(`tipo-${ri}-${pi}`)?.value || '';
    const num = document.getElementById(`num-${ri}-${pi}`)?.value || '';
    const bcs = document.getElementById(`bcs-${ri}-${pi}`)?.checked || false;
    const fid = document.getElementById(`fid-${ri}-${pi}`)?.checked || false;
    const prodbcs = document.getElementById(`prodbcs-${ri}-${pi}`)?.value || '';
    const prodfid = document.getElementById(`prodfid-${ri}-${pi}`)?.value || '';

    const tbody = document.getElementById(`tabla-body-${ri}-${pi}`);
    const card = document.getElementById(`persona-${ri}-${pi}`);
    if (tbody && card) {
        tbody.innerHTML = filaTablaHTML(tipo, num, bcs, fid, prodbcs, prodfid, card.dataset.estado);
    }
};

window.actualizarCampoPersona = function(ri, pi, el) {
    const persona = reportes[ri]?.personas?.[pi];
    if (!persona) return;
    const campo = el.dataset.pfield;
    persona[campo] = el.value;

    const destinos = {
        nombre: `nombre-display-${ri}-${pi}`,
        cargo_o_actividad: `rol-display-${ri}-${pi}`,
        rol_en_hechos: `hechos-display-${ri}-${pi}`,
        analisis_riesgo: `analisis-display-${ri}-${pi}`,
        justificacion_riesgo: `justificacion-display-${ri}-${pi}`
    };
    const destino = destinos[campo] && document.getElementById(destinos[campo]);
    if (destino) destino.textContent = el.value || (campo === 'justificacion_riesgo' ? 'No especificado' : '');

    if (campo === 'nivel_riesgo_sugerido') {
        const badge = document.getElementById(`riesgo-display-${ri}-${pi}`);
        const colores = { alto: '#b3261e', medio: '#b9770e', bajo: '#2e7d32' };
        if (badge) {
            badge.textContent = (el.value || 'medio').toUpperCase();
            badge.style.setProperty('background-color', colores[el.value] || colores.medio, 'important');
        }
    }
    if (campo === 'estado_proceso') {
        const card = document.getElementById(`persona-${ri}-${pi}`);
        if (card) card.dataset.estado = el.value;
        window.actualizarTabla(ri, pi);
    }
};

window.actualizarRecomendacion = function(ri, pi) {
    const texto = document.getElementById(`recom-${ri}-${pi}`)?.value.trim();
    const disp = document.getElementById(`recom-display-${ri}-${pi}`);
    if (!disp) return;
    if (texto) {
        disp.innerHTML = `<strong class="text-amber-900 block mb-1">Recomendación del analista:</strong> ${escaparHTML(texto).replace(/\n/g, '<br>')}`;
        disp.classList.remove('hidden');
        disp.style.display = 'block';
    } else {
        disp.classList.add('hidden');
        disp.style.display = 'none';
    }
};

window.agregarPersona = function(ri) {
    const personaVacia = { nombre: 'Nuevo involucrado', rol_en_hechos: '', cargo_o_actividad: '', analisis_riesgo: '', estado_proceso: 'Investigado', justificacion_riesgo: '', nivel_riesgo_sugerido: 'medio', es_manual: true, manual: {} };
    if (!reportes[ri].personas) reportes[ri].personas = [];
    const pi = reportes[ri].personas.length;
    reportes[ri].personas.push(personaVacia);

    const cont = document.getElementById(`personas-${ri}`);
    const div = document.createElement('div');
    div.innerHTML = buildPersonaHTML(personaVacia, ri, pi);
    cont.appendChild(div.firstElementChild);
};

window.eliminarPersona = function(ri, pi) {
    if (reportes[ri]?.personas?.[pi]) reportes[ri].personas[pi].eliminada = true;
    document.getElementById(`persona-${ri}-${pi}`)?.remove();
    Historial.sync('noticias');
};

function escaparHTML(texto) {
    const div = document.createElement('div');
    div.textContent = texto;
    return div.innerHTML;
}

window.exportarExcel = function() {
    let ok = true;
    const filas = [];
    const hoy = new Date().toLocaleDateString('es-CO');

    reportes.forEach((data, ri) => {
        (data.personas || []).forEach((p, pi) => {
            const card = document.getElementById(`persona-${ri}-${pi}`);
            if(!card) return;
            const tipo = document.getElementById(`tipo-${ri}-${pi}`)?.value || '';
            const num = document.getElementById(`num-${ri}-${pi}`)?.value || '';

            if (!tipo || !num.trim()) ok = false;

            filas.push({
                'Fecha Ingreso': hoy,
                'Originador': data.medio || '',
                'Enlace': data._link || (data.fuentes_consultadas || [])[0] || '',
                'Titular': data.titulo || '',
                'Personas involucradas': document.getElementById(`nombre-edit-${ri}-${pi}`)?.value || p.nombre || '',
                'Tipo de Documento': tipo,
                'N° Documento': num,
                'Cliente de BCS': document.getElementById(`bcs-${ri}-${pi}`)?.checked ? 'Sí' : 'No',
                'Producto en BCS': document.getElementById(`prodbcs-${ri}-${pi}`)?.value || '',
                'Cliente de FIDU': document.getElementById(`fid-${ri}-${pi}`)?.checked ? 'Sí' : 'No',
                'Producto en FIDU': document.getElementById(`prodfid-${ri}-${pi}`)?.value || '',
                'Estado': p.estado_proceso || '',
                'Fecha Respuesta': hoy,
                'Tipo delito': p.rol_en_hechos || ''
            });
        });
    });

    if (!ok) return alert("Completa el Tipo y Número de identificación de todos los involucrados antes de exportar.");
    if (filas.length === 0) return alert('No hay datos.');

    const ws = XLSX.utils.json_to_sheet(filas);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "SARLAFT");
    XLSX.writeFile(wb, `Reporte_SARLAFT_${hoy.replace(/\//g, '-')}.xlsx`);
};



// ---------- Persistencia de lo que el analista completa a mano ----------
function guardarManual() {
    document.querySelectorAll('.persona-card').forEach(card => {
        const [ri, pi] = card.id.replace('persona-', '').split('-'); const p = reportes[ri]?.personas?.[pi]; if (!p) return;
        const editor = card.querySelector('.edit-fields');
        if (editor) {
            const m = p.manual || {};
            editor.querySelectorAll('[id]').forEach(e => { m[e.id.replace(/-\d+-\d+$/, '')] = e.type === 'checkbox' ? e.checked : e.value; });
            p.manual = m;
        }
    });
}
function aplicarManual(card) {
    if (!card) return; const [ri, pi] = card.id.replace('persona-', '').split('-'); const m = reportes[ri]?.personas?.[pi]?.manual; if (!m) return;
    Object.entries(m).forEach(([k, v]) => { const e = document.getElementById(`${k}-${ri}-${pi}`); if (!e) return; if (e.type === 'checkbox') e.checked = !!v; else e.value = v; });
    if (m['nombre-edit']) { const d = document.getElementById(`nombre-display-${ri}-${pi}`); if (d) d.textContent = m['nombre-edit']; }
    window.actualizarTabla(+ri, +pi); window.actualizarRecomendacion(+ri, +pi);
}
document.addEventListener('input', e => {
    if (!e.target.closest || !e.target.closest('#reportes-container')) return;
    clearTimeout(window.__gm); window.__gm = setTimeout(() => { guardarManual(); Historial.sync('noticias'); }, 900);
});
document.addEventListener('change', e => {
    if (!e.target.closest || !e.target.closest('#reportes-container')) return;
    clearTimeout(window.__gm); window.__gm = setTimeout(() => { guardarManual(); Historial.sync('noticias'); }, 900);
});

// ---------- Markdown seguro para el chat ----------
function mdSeguro(t) {
    const L = escaparHTML(String(t || '')).split('\n'), out = []; let i = 0;
    const inl = x => x.replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>').replace(/(^|[\s(])\*([^*\n]+)\*/g, '$1<em>$2</em>').replace(/`([^`]+)`/g, '<code>$1</code>').replace(/(https?:\/\/[^\s<)]+)/g, '<a href="$1" target="_blank" rel="noopener noreferrer">$1</a>');
    const tr = /^\s*\|.*\|\s*$/, li = /^\s*[-*•]\s+/, ol = /^\s*\d+[.)]\s+/;
    while (i < L.length) {
        const l = L[i];
        if (tr.test(l)) { const r = []; while (i < L.length && tr.test(L[i])) r.push(L[i++]); const rows = r.filter(x => !/^[\s|:-]+$/.test(x)).map(x => x.trim().replace(/^\||\|$/g, '').split('|').map(c => inl(c.trim())));
            if (rows.length) out.push('<table><thead><tr>' + rows[0].map(c => `<th>${c}</th>`).join('') + '</tr></thead><tbody>' + rows.slice(1).map(r2 => '<tr>' + r2.map(c => `<td>${c}</td>`).join('') + '</tr>').join('') + '</tbody></table>'); }
        else if (li.test(l)) { const it = []; while (i < L.length && li.test(L[i])) it.push(inl(L[i++].replace(li, ''))); out.push('<ul>' + it.map(x => `<li>${x}</li>`).join('') + '</ul>'); }
        else if (ol.test(l)) { const it = []; while (i < L.length && ol.test(L[i])) it.push(inl(L[i++].replace(ol, ''))); out.push('<ol>' + it.map(x => `<li>${x}</li>`).join('') + '</ol>'); }
        else if (/^#{1,4}\s+/.test(l)) { out.push(`<div class="md-h">${inl(l.replace(/^#{1,4}\s+/, ''))}</div>`); i++; }
        else if (!l.trim()) i++; else { out.push(`<p>${inl(l)}</p>`); i++; }
    }
    return out.join('');
}
function fuentesChat(f) {
    return (f && f.length) ? `<div class="mt-2 pt-2 border-t border-slate-100 text-[10px] text-slate-400 break-all">Fuentes: ${f.slice(0, 4).map(u => `<a href="${escaparHTML(u)}" target="_blank" rel="noopener noreferrer" class="text-teal hover:underline">${escaparHTML(u.replace(/^https?:\/\/(www\.)?/, '').split('/')[0])}</a>`).join(' · ')}</div>` : '';
}
function burbuja(r, t, f) {
    return r === 'u'
        ? `<div class="self-end bg-navy text-white px-3 py-2 rounded-lg text-xs max-w-[88%] mb-2 shadow-sm break-words whitespace-pre-wrap">${escaparHTML(t)}</div>`
        : `<div class="md self-start bg-white border border-slate-200 text-navy px-3 py-2 rounded-lg text-xs max-w-[92%] mb-2 shadow-sm break-words">${mdSeguro(t)}${fuentesChat(f)}</div>`;
}
function resumenContexto(r) {
    if (!r) return {};
    return { titulo: r.titulo, fecha: r.fecha, lugar: r.lugar, medio: r.medio, resumen: r.resumen, hechos_clave: r.hechos_clave,
        personas: (r.personas || []).filter(p => !p.eliminada).map(p => ({ nombre: (p.manual && p.manual['nombre-edit']) || p.nombre, cargo: p.cargo_o_actividad, rol: p.rol_en_hechos, riesgo: p.nivel_riesgo_sugerido, analisis: p.analisis_riesgo, estado: p.estado_proceso, datos_analista: p.extra })) };
}
window.enviarPregunta = async function() {
    const input = document.getElementById('chat-input'), pregunta = input.value.trim();
    if (!pregunta) return;
    if (!contextoReporteActual) return alert('Primero debes generar un reporte.');
    const h = document.getElementById('chat-historial');
    h.insertAdjacentHTML('beforeend', burbuja('u', pregunta));
    input.value = ''; input.style.height = 'auto';
    const b = document.createElement('div');
    b.className = 'md self-start bg-white border border-slate-200 text-navy px-3 py-2 rounded-lg text-xs max-w-[92%] mb-2 shadow-sm break-words';
    b.innerHTML = '<span class="chat-typing"><i></i><i></i><i></i></span>'; h.appendChild(b); h.scrollTop = h.scrollHeight;
    const ctrl = new AbortController(), to = setTimeout(() => ctrl.abort(), 58000);
    let texto = '', fuentes = [];
    try {
        const res = await SarlaftAuth.authFetch('/api/chat', { method: 'POST', headers: { 'Content-Type': 'application/json' }, signal: ctrl.signal,
            body: JSON.stringify({ pregunta, contexto: resumenContexto(contextoReporteActual), historial: (window.__chatLog || []).slice(-6).map(m => ({ r: m.r, t: m.t })) }) });
        if (!res.ok) { let m = 'Error ' + res.status; try { m = (await res.json()).error || m; } catch (_) {} throw new Error(m); }
        const rd = res.body.getReader(), dec = new TextDecoder(); let buf = '';
        for (;;) {
            const { done, value } = await rd.read(); if (done) break;
            buf += dec.decode(value, { stream: true }); const parts = buf.split('\n\n'); buf = parts.pop();
            for (const part of parts) {
                if (!part.startsWith('data: ') || part === 'data: [DONE]') continue;
                let j; try { j = JSON.parse(part.slice(6)); } catch (_) { continue; }
                if (j.e) throw new Error(j.e);
                if (j.f) fuentes = j.f;
                if (j.t) { texto += j.t; b.innerHTML = mdSeguro(texto) + '<span class="chat-cursor"></span>'; h.scrollTop = h.scrollHeight; }
            }
        }
        if (!texto) throw new Error('La IA no devolvió texto. Intenta de nuevo.');
        b.innerHTML = mdSeguro(texto) + fuentesChat(fuentes);
        (window.__chatLog = window.__chatLog || []).push({ r: 'u', t: pregunta }, { r: 'a', t: texto, f: fuentes });
        Historial.sync('noticias');
    } catch (e) {
        window.__ultimaPregunta = pregunta;
        b.className = 'self-start bg-red-50 text-red-700 px-3 py-2 rounded-lg text-xs max-w-[92%] mb-2 shadow-sm';
        b.innerHTML = escaparHTML(e.name === 'AbortError' ? 'La respuesta tardó demasiado.' : e.message) + ' <button class="underline font-bold ml-1" onclick="document.getElementById(\'chat-input\').value=window.__ultimaPregunta;window.enviarPregunta()">Reintentar</button>';
    } finally { clearTimeout(to); h.scrollTop = h.scrollHeight; }
};

// ---------- PDF: documento A4 limpio, independiente de la pantalla ----------
function construirImpresion() {
    guardarManual();
    const e = escaparHTML, cop = n => new Intl.NumberFormat('es-CO', { style: 'currency', currency: 'COP', maximumFractionDigits: 0 }).format(+n || 0);
    const col = { alto: '#b3261e', medio: '#b9770e', bajo: '#2e7d32' };
    const bloques = reportes.map(r => {
        const ps = (r.personas || []).filter(p => !p.eliminada).map(p => {
            const m = p.manual || {}, x = p.extra || {}, niv = String(p.nivel_riesgo_sugerido || 'medio').toLowerCase();
            const campos = [['Alias', x.alias], ['Nacionalidad', x.nacionalidad], ['Nacimiento', x.fecha_nacimiento], ['Vínculo', x.vinculo], ['PEP', x.pep ? 'Sí' + (x.cargo_pep ? ' — ' + x.cargo_pep : '') : ''],
                ['Entidad', x.entidad], ['Ciudad', x.ciudad], ['Valor involucrado', x.valor ? cop(x.valor) : ''], ['Fecha del hecho', x.fecha_hecho], ['Fuente', x.fuente], ['Observaciones', x.obs]].filter(c => c[1]);
            return `<section class="pr-p"><div class="pr-ph"><b>${e(m['nombre-edit'] || p.nombre || 'Sin identificar')}</b><span class="pr-b" style="background:${col[niv] || '#b9770e'}">${e(niv.toUpperCase())}</span></div>
                <div class="pr-sub">${e(p.cargo_o_actividad || '')}${p.estado_proceso ? ' · ' + e(p.estado_proceso) : ''}</div>
                <div><b>Hechos:</b> ${e(p.rol_en_hechos || '—')}</div><div><b>Análisis de riesgo:</b> ${e(p.analisis_riesgo || '—')}</div>${p.justificacion_riesgo ? `<div style="color:#64748b;font-size:9pt"><i>${e(p.justificacion_riesgo)}</i></div>` : ''}
                ${campos.length ? '<table><tbody>' + campos.map(c => `<tr><th style="width:32%">${c[0]}</th><td>${e(c[1])}</td></tr>`).join('') + '</tbody></table>' : ''}
                <table><thead><tr><th>Tipo ID</th><th>N.º ID</th><th>Cte. Banco</th><th>Prod. Banco</th><th>Cte. Fid.</th><th>Prod. Fid.</th></tr></thead><tbody><tr><td>${e(m.tipo || '—')}</td><td>${e(m.num || '—')}</td><td>${m.bcs ? 'Sí' : 'No'}</td><td>${e(m.prodbcs || '—')}</td><td>${m.fid ? 'Sí' : 'No'}</td><td>${e(m.prodfid || '—')}</td></tr></tbody></table>
                ${m.recom ? `<div class="pr-rec"><b>Recomendación del analista:</b> ${e(m.recom).replace(/\n/g, '<br>')}</div>` : ''}</section>`;
        }).join('');
        return `<div class="pr-cover"><h1>${e(r.titulo || 'Informe SARLAFT')}</h1><div class="pr-meta">${e(r.fecha || 's/f')} · ${e(r.lugar || 's/d')} · ${e(r.medio || 's/d')}${r._link ? '<br>' + e(r._link) : ''}</div></div>
            <h2>Resumen general</h2><div>${e(r.resumen || '')}</div>${(r.hechos_clave || []).length ? '<h2>Hechos clave</h2><ul>' + r.hechos_clave.map(h => `<li>${e(h).replace(/\*\*/g, '')}</li>`).join('') + '</ul>' : ''}
            <h2>Involucrados</h2>${ps || '<p>Sin involucrados.</p>'}${(r.fuentes_consultadas || []).length ? '<h2>Fuentes consultadas</h2><ul class="pr-f">' + r.fuentes_consultadas.map(f => `<li><a>${e(f)}</a></li>`).join('') + '</ul>' : ''}`;
    }).join('<div style="break-after:page"></div>');
    let host = document.getElementById('print-reporte'); if (!host) { host = document.createElement('div'); host.id = 'print-reporte'; document.body.appendChild(host); }
    host.innerHTML = bloques + `<div class="pr-foot">Documento confidencial · Generado por ${e(document.getElementById('usuario-actual')?.textContent || '')} el ${new Date().toLocaleString('es-CO')}. Un hallazgo en prensa no implica responsabilidad penal.</div>`;
}
window.exportarPDF = function() {
    guardarManual();
    const faltan = [...document.querySelectorAll('.persona-card')].some(c => { const [ri, pi] = c.id.replace('persona-', '').split('-'); return !document.getElementById(`tipo-${ri}-${pi}`)?.value || !document.getElementById(`num-${ri}-${pi}`)?.value.trim(); });
    if (faltan && !confirm('Hay involucrados sin tipo o número de identificación. ¿Exportar el PDF de todos modos?')) return;
    construirImpresion();
    const t = document.title; document.title = (reportes[0]?.titulo || 'Informe_SARLAFT').replace(/[^\w]+/g, '_').slice(0, 60);
    document.body.classList.add('imprimiendo-rep');
    window.onafterprint = () => { document.body.classList.remove('imprimiendo-rep'); document.title = t; };
    setTimeout(() => window.print(), 80);
};
