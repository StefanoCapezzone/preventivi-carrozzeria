// CPC Preventivi - Main Application Module
window.CPC = window.CPC || {};

CPC.app = (function() {
    'use strict';

    let settings = {};
    let logoBase64 = '';
    let currentPreventivoId = null;
    let currentStato = null;

    const DEFAULTS = {
        tariffe: { sostituzione: 20, riparazione: 30, verniciatura: 25, sabbiatura: 15 },
        percSmaltimento: 4,
        maxSmaltimento: 60,
        aliquotaIva: 22
    };

    // ============================================================
    // INIT
    // ============================================================
    async function init() {
        await loadSettings();
        applySettings();

        // Load logo as base64 for PDF
        try {
            const resp = await fetch('/static/logo_cpc.png');
            const blob = await resp.blob();
            const reader = new FileReader();
            reader.onload = function() { logoBase64 = reader.result; };
            reader.readAsDataURL(blob);
        } catch(e) { /* logo non disponibile */ }

        // Check URL params for editing existing preventivo
        const params = new URLSearchParams(window.location.search);
        const editId = params.get('id');
        if (editId) {
            await CPC.preventivi.carica(editId);
        } else {
            await loadNextNumero();
            document.getElementById('dataPreventivo').value = todayISO();
            addLavorazione();
            addRicambio();
        }

        ricalcola();

        // Init autocomplete
        CPC.clienti.initAutocomplete();
    }

    async function loadNextNumero() {
        try {
            const resp = await fetch('/api/preventivi/prossimo-numero');
            const data = await resp.json();
            document.getElementById('numPreventivo').value = data.numero;
        } catch(e) {
            document.getElementById('numPreventivo').value = 1;
        }
    }

    function todayISO() {
        const d = new Date();
        return d.getFullYear() + '-' + String(d.getMonth()+1).padStart(2,'0') + '-' + String(d.getDate()).padStart(2,'0');
    }

    // ============================================================
    // SETTINGS
    // ============================================================
    async function loadSettings() {
        try {
            const resp = await fetch('/api/impostazioni');
            const data = await resp.json();
            settings = {
                tariffe: {
                    sostituzione: parseFloat(data.tariffa_sostituzione) || DEFAULTS.tariffe.sostituzione,
                    riparazione: parseFloat(data.tariffa_riparazione) || DEFAULTS.tariffe.riparazione,
                    verniciatura: parseFloat(data.tariffa_verniciatura) || DEFAULTS.tariffe.verniciatura,
                    sabbiatura: parseFloat(data.tariffa_sabbiatura) || DEFAULTS.tariffe.sabbiatura,
                },
                percSmaltimento: parseFloat(data.perc_smaltimento) || DEFAULTS.percSmaltimento,
                maxSmaltimento: parseFloat(data.max_smaltimento) || DEFAULTS.maxSmaltimento,
                aliquotaIva: parseFloat(data.aliquota_iva) || DEFAULTS.aliquotaIva,
                smtpHost: data.smtp_host || '',
                smtpPort: data.smtp_port || '587',
                smtpUser: data.smtp_user || '',
                smtpPassword: data.smtp_password || '',
                smtpFrom: data.smtp_from || '',
                adminEmail: data.admin_email || '',
            };
        } catch(e) {
            settings = {
                tariffe: { ...DEFAULTS.tariffe },
                percSmaltimento: DEFAULTS.percSmaltimento,
                maxSmaltimento: DEFAULTS.maxSmaltimento,
                aliquotaIva: DEFAULTS.aliquotaIva,
                smtpHost: '', smtpPort: '587', smtpUser: '', smtpPassword: '', smtpFrom: '', adminEmail: '',
            };
        }
    }

    function applySettings() {
        const el1 = document.getElementById('lblSmaltPerc');
        const el2 = document.getElementById('lblIvaPerc');
        if (el1) el1.textContent = settings.percSmaltimento;
        if (el2) el2.textContent = settings.aliquotaIva;
    }

    function getSettings() { return settings; }
    function getLogoBase64() { return logoBase64; }
    function getCurrentId() { return currentPreventivoId; }
    function setCurrentId(id) { currentPreventivoId = id; }
    function getCurrentStato() { return currentStato; }
    function setCurrentStato(stato) {
        currentStato = stato;
        updateBadge();
        updateButtons();
        updateFormDisabled();
    }

    function updateBadge() {
        const badge = document.getElementById('badgeStato');
        if (!badge) return;
        if (!currentStato) { badge.innerHTML = ''; return; }
        const labels = { bozza: 'Bozza', inviato: 'Inviato', da_fatturare: 'Da Fatturare' };
        badge.innerHTML = '<span class="badge badge-' + currentStato + '">' + (labels[currentStato] || currentStato) + '</span>';
    }

    function updateButtons() {
        const btnSalva = document.getElementById('btnSalvaBozza');
        const btnInvia = document.getElementById('btnInvia');
        const btnApprova = document.getElementById('btnApprova');
        if (!btnSalva) return;

        if (currentStato === 'inviato') {
            btnSalva.style.display = 'none';
            btnInvia.style.display = 'none';
            btnApprova.style.display = '';
        } else if (currentStato === 'da_fatturare') {
            btnSalva.style.display = 'none';
            btnInvia.style.display = 'none';
            btnApprova.style.display = 'none';
        } else {
            btnSalva.style.display = '';
            btnInvia.style.display = '';
            btnApprova.style.display = 'none';
        }
    }

    function updateFormDisabled() {
        const fs = document.getElementById('formFieldset');
        if (!fs) return;
        fs.disabled = (currentStato === 'inviato' || currentStato === 'da_fatturare');
    }

    // ============================================================
    // DYNAMIC ROWS
    // ============================================================
    function makeLavTypeCell(tipo) {
        return '<td class="lav-type-cell">' +
            '<label>' +
            '<input type="checkbox" data-tipo="' + tipo + '" onchange="CPC.app.toggleLavType(this)">' +
            '<span class="lav-time-inputs" data-tipo="' + tipo + '">' +
            '<input type="number" min="0" max="99" value="0" onchange="CPC.app.ricalcola()" oninput="CPC.app.ricalcola()"><span>h</span>' +
            '<input type="number" min="0" max="59" value="0" onchange="CPC.app.ricalcola()" oninput="CPC.app.ricalcola()"><span>m</span>' +
            '</span>' +
            '</label>' +
            '</td>';
    }

    function toggleLavType(cb) {
        var timeInputs = cb.closest('label').querySelector('.lav-time-inputs');
        if (cb.checked) {
            timeInputs.classList.add('visible');
        } else {
            timeInputs.classList.remove('visible');
            var inputs = timeInputs.querySelectorAll('input');
            inputs[0].value = 0;
            inputs[1].value = 0;
        }
        ricalcola();
    }

    function addLavorazione() {
        var tbody = document.getElementById('bodyLavorazioni');
        var tr = document.createElement('tr');
        tr.innerHTML =
            '<td><input type="text" placeholder="Descrizione lavorazione"></td>' +
            makeLavTypeCell('sostituzione') +
            makeLavTypeCell('riparazione') +
            makeLavTypeCell('verniciatura') +
            makeLavTypeCell('sabbiatura') +
            '<td class="importo-cell">0,00</td>' +
            '<td style="text-align:center"><button class="btn btn-danger" onclick="CPC.app.removeRow(this)">&#215;</button></td>';
        tbody.appendChild(tr);
    }

    function addRicambio() {
        var tbody = document.getElementById('bodyRicambi');
        var tr = document.createElement('tr');
        tr.innerHTML =
            '<td><input type="number" min="0" value="1" style="width:55px;text-align:center" onchange="CPC.app.ricalcola()" oninput="CPC.app.ricalcola()"></td>' +
            '<td><input type="text" placeholder="Descrizione"></td>' +
            '<td><select onchange="CPC.app.ricalcola()"><option value="ricambio">Ricambio</option><option value="materiale">Materiale di consumo</option></select></td>' +
            '<td><select><option value="nuovo">Nuovo</option><option value="usato">Usato</option></select></td>' +
            '<td><input type="number" min="0" step="0.01" value="0" style="width:100px" onchange="CPC.app.ricalcola()" oninput="CPC.app.ricalcola()"></td>' +
            '<td><input type="number" min="0" max="100" step="0.1" value="0" style="width:65px" onchange="CPC.app.ricalcola()" oninput="CPC.app.ricalcola()"></td>' +
            '<td class="importo-cell">0,00</td>' +
            '<td style="text-align:center"><button class="btn btn-danger" onclick="CPC.app.removeRow(this)">&#215;</button></td>';
        tbody.appendChild(tr);
    }

    function removeRow(btn) {
        var tbody = btn.closest('tbody');
        if (tbody.querySelectorAll('tr').length <= 1) return;
        btn.closest('tr').remove();
        ricalcola();
    }

    // ============================================================
    // CALCOLI
    // ============================================================
    function computeTotals() {
        var totLav = 0, totRic = 0, totMat = 0;
        var lavRows = [];
        var ricRows = [];
        var tipoLabels = { sostituzione: 'Sostituzione', riparazione: 'Riparazione', verniciatura: 'Verniciatura', sabbiatura: 'Sabbiatura' };

        document.querySelectorAll('#bodyLavorazioni tr').forEach(function(tr) {
            var desc = tr.querySelector('td:first-child input').value.trim();
            var importoRiga = 0;
            var operazioni = [];

            tr.querySelectorAll('.lav-type-cell').forEach(function(cell) {
                var cb = cell.querySelector('input[type="checkbox"]');
                if (!cb.checked) return;
                var tipo = cb.dataset.tipo;
                var timeInputs = cell.querySelectorAll('.lav-time-inputs input');
                var ore = parseInt(timeInputs[0].value) || 0;
                var min = parseInt(timeInputs[1].value) || 0;
                var tariffa = settings.tariffe[tipo] || 0;
                var importo = r2((ore * 60 + min) * (tariffa / 60));
                importoRiga += importo;
                operazioni.push({ tipo: tipo, tipoLabel: tipoLabels[tipo], ore: String(ore), min: String(min), importo: importo });
            });

            importoRiga = r2(importoRiga);
            tr.querySelector('.importo-cell').textContent = fmtNum(importoRiga);
            totLav += importoRiga;
            if (desc && operazioni.length > 0) {
                lavRows.push({ desc: desc, operazioni: operazioni, totale: importoRiga });
            }
        });

        document.querySelectorAll('#bodyRicambi tr').forEach(function(tr) {
            var inputs = tr.querySelectorAll('input');
            var selects = tr.querySelectorAll('select');
            var qta = parseFloat(inputs[0].value) || 0;
            var desc = inputs[1].value.trim();
            var tipo = selects[0].value;
            var tipoLabel = selects[0].options[selects[0].selectedIndex].text;
            var nuovoUsato = selects[1].options[selects[1].selectedIndex].text;
            var costo = parseFloat(inputs[2].value) || 0;
            var sconto = parseFloat(inputs[3].value) || 0;
            var importo = r2(qta * costo * (1 - sconto / 100));
            tr.querySelector('.importo-cell').textContent = fmtNum(importo);
            if (tipo === 'ricambio') totRic += importo;
            else totMat += importo;
            if (desc) {
                ricRows.push({ qta: String(qta), desc: desc, tipoLabel: tipoLabel, nuovoUsato: nuovoUsato, costo: costo, sconto: sconto, importo: importo });
            }
        });

        totLav = r2(totLav);
        totRic = r2(totRic);
        totMat = r2(totMat);

        var imponibile = r2(totLav + totRic + totMat);
        var smaltimento = r2(imponibile * settings.percSmaltimento / 100);
        smaltimento = Math.min(smaltimento, settings.maxSmaltimento);
        var iva = r2((imponibile + smaltimento) * settings.aliquotaIva / 100);
        var totale = r2(imponibile + smaltimento + iva);

        return {
            lavorazioni: totLav, ricambi: totRic, materiali: totMat,
            imponibile: imponibile, smaltimento: smaltimento, iva: iva, totale: totale,
            lavRows: lavRows, ricRows: ricRows
        };
    }

    function ricalcola() {
        var t = computeTotals();
        document.getElementById('totLavorazioni').textContent = '\u20AC ' + fmtNum(t.lavorazioni);
        document.getElementById('totRicambi').textContent = '\u20AC ' + fmtNum(t.ricambi);
        document.getElementById('totMateriali').textContent = '\u20AC ' + fmtNum(t.materiali);
        document.getElementById('totImponibile').textContent = '\u20AC ' + fmtNum(t.imponibile);
        document.getElementById('totSmaltimento').textContent = '\u20AC ' + fmtNum(t.smaltimento);
        document.getElementById('totIva').textContent = '\u20AC ' + fmtNum(t.iva);
        document.getElementById('totTotale').textContent = '\u20AC ' + fmtNum(t.totale);
    }

    function r2(n) { return Math.round(n * 100) / 100; }

    function fmtNum(n) {
        var parts = n.toFixed(2).split('.');
        parts[0] = parts[0].replace(/\B(?=(\d{3})+(?!\d))/g, '.');
        return parts.join(',');
    }

    function fmtDateIT(iso) {
        if (!iso) return '';
        var p = iso.split('-');
        return p[2] + '/' + p[1] + '/' + p[0];
    }

    // ============================================================
    // SETTINGS MODAL
    // ============================================================
    async function testEmail() {
        try {
            showToast('Test connessione SMTP...');
            var resp = await fetch('/api/email/test', { method: 'POST' });
            var data = await resp.json();
            if (resp.ok) showToast('Connessione SMTP riuscita!');
            else showToast(data.error || 'Errore test SMTP', true);
        } catch(e) {
            showToast('Errore connessione: ' + e.message, true);
        }
    }

    // ============================================================
    // FORM DATA HELPERS
    // ============================================================
    function getFormData() {
        var totals = computeTotals();
        return {
            numero: parseInt(document.getElementById('numPreventivo').value) || 1,
            data: document.getElementById('dataPreventivo').value,
            cliente_id: parseInt(document.getElementById('clienteId').value) || null,
            tipo_mezzo: document.getElementById('tipoMezzo').value,
            targa_telaio: document.getElementById('targaTelaio').value,
            lavorazioni: JSON.stringify(totals.lavRows),
            ricambi: JSON.stringify(totals.ricRows),
            tot_lavorazioni: totals.lavorazioni,
            tot_ricambi: totals.ricambi,
            tot_materiali: totals.materiali,
            imponibile: totals.imponibile,
            smaltimento: totals.smaltimento,
            iva: totals.iva,
            totale: totals.totale,
            tariffe_json: JSON.stringify(settings.tariffe),
            // Cliente data (per salvataggio/aggiornamento cliente)
            ragione_sociale: document.getElementById('ragioneSociale').value.trim(),
            indirizzo: document.getElementById('indirizzo').value.trim(),
            cap: document.getElementById('cap').value.trim(),
            citta: document.getElementById('citta').value.trim(),
            piva: document.getElementById('piva').value.trim(),
            cf: document.getElementById('cf').value.trim(),
            telefono: document.getElementById('telefono').value.trim(),
            email: document.getElementById('emailCliente').value.trim(),
        };
    }

    function populateForm(prev) {
        document.getElementById('numPreventivo').value = prev.numero;
        document.getElementById('dataPreventivo').value = prev.data;
        document.getElementById('tipoMezzo').value = prev.tipo_mezzo || '';
        document.getElementById('targaTelaio').value = prev.targa_telaio || '';

        // Cliente
        if (prev.cliente) {
            document.getElementById('clienteId').value = prev.cliente.id;
            document.getElementById('ragioneSociale').value = prev.cliente.ragione_sociale || '';
            document.getElementById('indirizzo').value = prev.cliente.indirizzo || '';
            document.getElementById('cap').value = prev.cliente.cap || '';
            document.getElementById('citta').value = prev.cliente.citta || '';
            document.getElementById('piva').value = prev.cliente.piva || '';
            document.getElementById('cf').value = prev.cliente.cf || '';
            document.getElementById('telefono').value = prev.cliente.telefono || '';
            document.getElementById('emailCliente').value = prev.cliente.email || '';
        }

        // Lavorazioni
        var bodyLav = document.getElementById('bodyLavorazioni');
        bodyLav.innerHTML = '';
        var lavs = [];
        try { lavs = JSON.parse(prev.lavorazioni || '[]'); } catch(e) {}

        if (lavs.length === 0) {
            addLavorazione();
        } else {
            lavs.forEach(function(lav) {
                addLavorazione();
                var tr = bodyLav.lastElementChild;
                tr.querySelector('td:first-child input').value = lav.desc || '';
                (lav.operazioni || []).forEach(function(op) {
                    var cell = tr.querySelector('.lav-type-cell input[data-tipo="' + op.tipo + '"]');
                    if (cell) {
                        cell.checked = true;
                        var timeInputs = cell.closest('label').querySelectorAll('.lav-time-inputs input');
                        timeInputs[0].value = op.ore || 0;
                        timeInputs[1].value = op.min || 0;
                        cell.closest('label').querySelector('.lav-time-inputs').classList.add('visible');
                    }
                });
            });
        }

        // Ricambi
        var bodyRic = document.getElementById('bodyRicambi');
        bodyRic.innerHTML = '';
        var rics = [];
        try { rics = JSON.parse(prev.ricambi || '[]'); } catch(e) {}

        if (rics.length === 0) {
            addRicambio();
        } else {
            rics.forEach(function(ric) {
                addRicambio();
                var tr = bodyRic.lastElementChild;
                var inputs = tr.querySelectorAll('input');
                var selects = tr.querySelectorAll('select');
                inputs[0].value = ric.qta || 1;
                inputs[1].value = ric.desc || '';
                // tipo: ricambio or materiale
                if (ric.tipoLabel === 'Materiale di consumo') selects[0].value = 'materiale';
                else selects[0].value = 'ricambio';
                // nuovo/usato
                if (ric.nuovoUsato === 'Usato') selects[1].value = 'usato';
                else selects[1].value = 'nuovo';
                inputs[2].value = ric.costo || 0;
                inputs[3].value = ric.sconto || 0;
            });
        }

        // Tariffe snapshot (opzionale: se serve ripristinare tariffe del momento)
        if (prev.tariffe_json) {
            try {
                var tariffe = JSON.parse(prev.tariffe_json);
                if (tariffe.sostituzione != null) settings.tariffe = tariffe;
            } catch(e) {}
        }

        ricalcola();
    }

    // ============================================================
    // TOAST
    // ============================================================
    function escHtml(str) {
        var div = document.createElement('div');
        div.textContent = str || '';
        return div.innerHTML;
    }

    function showToast(msg, isError) {
        var t = document.getElementById('toast');
        t.textContent = msg;
        t.className = 'toast show' + (isError ? ' error' : '');
        setTimeout(function() { t.className = 'toast'; }, 3000);
    }

    // ============================================================
    // SETTINGS MODAL OPEN/CLOSE/SAVE
    // ============================================================
    function openSettings() {
        document.getElementById('tariffaSostituzione').value = settings.tariffe.sostituzione;
        document.getElementById('tariffaRiparazione').value = settings.tariffe.riparazione;
        document.getElementById('tariffaVerniciatura').value = settings.tariffe.verniciatura;
        document.getElementById('tariffaSabbiatura').value = settings.tariffe.sabbiatura;
        document.getElementById('percSmaltimento').value = settings.percSmaltimento;
        document.getElementById('maxSmaltimento').value = settings.maxSmaltimento;
        document.getElementById('aliquotaIva').value = settings.aliquotaIva;
        document.getElementById('smtpHost').value = settings.smtpHost || '';
        document.getElementById('smtpPort').value = settings.smtpPort || '587';
        document.getElementById('smtpUser').value = settings.smtpUser || '';
        document.getElementById('smtpPassword').value = settings.smtpPassword || '';
        document.getElementById('smtpFrom').value = settings.smtpFrom || '';
        document.getElementById('adminEmail').value = settings.adminEmail || '';
        document.getElementById('modalSettings').classList.add('active');
    }

    function closeSettings() {
        document.getElementById('modalSettings').classList.remove('active');
    }

    async function saveSettings() {
        var payload = {
            tariffa_sostituzione: String(parseFloat(document.getElementById('tariffaSostituzione').value) || 0),
            tariffa_riparazione: String(parseFloat(document.getElementById('tariffaRiparazione').value) || 0),
            tariffa_verniciatura: String(parseFloat(document.getElementById('tariffaVerniciatura').value) || 0),
            tariffa_sabbiatura: String(parseFloat(document.getElementById('tariffaSabbiatura').value) || 0),
            perc_smaltimento: String(parseFloat(document.getElementById('percSmaltimento').value) || 0),
            max_smaltimento: String(parseFloat(document.getElementById('maxSmaltimento').value) || 0),
            aliquota_iva: String(parseFloat(document.getElementById('aliquotaIva').value) || 0),
            smtp_host: document.getElementById('smtpHost').value,
            smtp_port: document.getElementById('smtpPort').value,
            smtp_user: document.getElementById('smtpUser').value,
            smtp_password: document.getElementById('smtpPassword').value,
            smtp_from: document.getElementById('smtpFrom').value,
            admin_email: document.getElementById('adminEmail').value,
        };

        try {
            var resp = await fetch('/api/impostazioni', {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(payload)
            });
            if (!resp.ok) throw new Error('Errore salvataggio');
            // Ricarica le settings dal server
            await loadSettings();
            applySettings();
            ricalcola();
            closeSettings();
            showToast('Impostazioni salvate');
        } catch(e) {
            showToast('Errore: ' + e.message, true);
        }
    }

    // Public API
    return {
        init: init,
        getSettings: getSettings,
        getLogoBase64: getLogoBase64,
        getCurrentId: getCurrentId,
        setCurrentId: setCurrentId,
        getCurrentStato: getCurrentStato,
        setCurrentStato: setCurrentStato,
        computeTotals: computeTotals,
        ricalcola: ricalcola,
        r2: r2,
        fmtNum: fmtNum,
        fmtDateIT: fmtDateIT,
        getFormData: getFormData,
        populateForm: populateForm,
        showToast: showToast,
        addLavorazione: addLavorazione,
        addRicambio: addRicambio,
        removeRow: removeRow,
        toggleLavType: toggleLavType,
        testEmail: testEmail,
        todayISO: todayISO,
        loadNextNumero: loadNextNumero,
        escHtml: escHtml,
        openSettings: openSettings,
        closeSettings: closeSettings,
        saveSettings: saveSettings,
    };
})();
