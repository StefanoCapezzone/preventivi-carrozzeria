// CPC Preventivi - Preventivi Module
window.CPC = window.CPC || {};

CPC.preventivi = (function() {
    'use strict';

    async function salva() {
        var ragSoc = document.getElementById('ragioneSociale').value.trim();
        if (!ragSoc) {
            CPC.app.showToast('Inserire almeno la Ragione Sociale.', true);
            return null;
        }

        // Salva/aggiorna cliente
        var clienteId = await CPC.clienti.salvaOAggiorna();
        if (!clienteId) return null;

        var formData = CPC.app.getFormData();
        formData.cliente_id = clienteId;

        try {
            var currentId = CPC.app.getCurrentId();
            var resp;

            if (currentId) {
                resp = await fetch('/api/preventivi/' + currentId, {
                    method: 'PUT',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify(formData)
                });
            } else {
                resp = await fetch('/api/preventivi', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify(formData)
                });
            }

            var result = await resp.json();
            if (!resp.ok) throw new Error(result.error || 'Errore');

            CPC.app.setCurrentId(result.id);
            CPC.app.setCurrentStato(result.stato || 'bozza');
            // Se il server ha assegnato un numero diverso (creazione), aggiorna il campo
            if (result.numero) {
                document.getElementById('numPreventivo').value = result.numero;
            }
            CPC.app.showToast('Preventivo n.' + (result.numero || formData.numero) + ' salvato');

            // Update URL without reload
            var newUrl = '/?id=' + result.id;
            window.history.replaceState({}, '', newUrl);

            return result.id;
        } catch(e) {
            CPC.app.showToast('Errore salvataggio: ' + e.message, true);
            return null;
        }
    }

    async function inviaEmail() {
        // Prima salva
        var prevId = await salva();
        if (!prevId) return;

        // Genera PDF
        var base64 = CPC.pdf.generaPDFBase64();
        if (!base64) return;

        var filename = CPC.pdf.getFilename();

        try {
            // Upload PDF
            CPC.app.showToast('Caricamento PDF...');
            var respPdf = await fetch('/api/preventivi/' + prevId + '/pdf', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ pdf_base64: base64, filename: filename })
            });
            if (!respPdf.ok) {
                var errPdf = await respPdf.json();
                throw new Error(errPdf.error || 'Errore upload PDF');
            }

            // Invia email
            CPC.app.showToast('Invio email al cliente...');
            var respInvia = await fetch('/api/preventivi/' + prevId + '/invia', {
                method: 'POST'
            });
            var data = await respInvia.json();

            if (respInvia.ok) {
                CPC.app.setCurrentStato('inviato');
                CPC.app.showToast('Preventivo inviato al cliente!');
            } else {
                // PDF salvato ma email non inviata
                CPC.app.showToast(data.error || 'Errore invio email. PDF salvato.', true);
            }
        } catch(e) {
            CPC.app.showToast('Errore: ' + e.message, true);
        }
    }

    async function approva() {
        var prevId = CPC.app.getCurrentId();
        if (!prevId) return;

        if (!confirm('Confermi di voler approvare il preventivo e inviare la notifica all\'amministrazione?')) return;

        try {
            CPC.app.showToast('Approvazione in corso...');
            var resp = await fetch('/api/preventivi/' + prevId + '/approva', {
                method: 'POST'
            });
            var data = await resp.json();

            if (resp.ok) {
                CPC.app.setCurrentStato('da_fatturare');
                CPC.app.showToast('Preventivo approvato!');
            } else {
                CPC.app.showToast(data.error || 'Errore approvazione', true);
            }
        } catch(e) {
            CPC.app.showToast('Errore: ' + e.message, true);
        }
    }

    async function carica(id) {
        try {
            var resp = await fetch('/api/preventivi/' + id);
            if (!resp.ok) throw new Error('Preventivo non trovato');
            var prev = await resp.json();

            CPC.app.setCurrentId(prev.id);
            CPC.app.populateForm(prev);
            CPC.app.setCurrentStato(prev.stato);
        } catch(e) {
            CPC.app.showToast('Errore caricamento: ' + e.message, true);
            // Fallback: nuovo preventivo
            await CPC.app.loadNextNumero();
            document.getElementById('dataPreventivo').value = CPC.app.todayISO();
            CPC.app.addLavorazione();
            CPC.app.addRicambio();
        }
    }

    async function elimina(id) {
        if (!confirm('Eliminare il preventivo?')) return;
        try {
            var resp = await fetch('/api/preventivi/' + id, { method: 'DELETE' });
            if (!resp.ok) {
                var data = await resp.json();
                throw new Error(data.error || 'Errore');
            }
            CPC.app.showToast('Preventivo eliminato');
            return true;
        } catch(e) {
            CPC.app.showToast('Errore: ' + e.message, true);
            return false;
        }
    }

    function nuovo() {
        if (!confirm('Vuoi creare un nuovo preventivo?')) return;
        window.location.href = '/';
    }

    async function scaricaPDFSalvato(id) {
        window.open('/api/preventivi/' + id + '/pdf', '_blank');
    }

    return {
        salva: salva,
        inviaEmail: inviaEmail,
        approva: approva,
        carica: carica,
        elimina: elimina,
        nuovo: nuovo,
        scaricaPDFSalvato: scaricaPDFSalvato,
    };
})();
