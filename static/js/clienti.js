// CPC Preventivi - Clienti Module
window.CPC = window.CPC || {};

CPC.clienti = (function() {
    'use strict';

    var debounceTimer = null;

    function initAutocomplete() {
        var input = document.getElementById('ragioneSociale');
        var dropdown = document.getElementById('autocompleteDropdown');
        if (!input || !dropdown) return;

        input.addEventListener('input', function() {
            clearTimeout(debounceTimer);
            var q = input.value.trim();
            if (q.length < 2) {
                dropdown.innerHTML = '';
                dropdown.style.display = 'none';
                return;
            }
            debounceTimer = setTimeout(function() { cercaClienti(q); }, 300);
        });

        input.addEventListener('blur', function() {
            setTimeout(function() {
                dropdown.style.display = 'none';
            }, 200);
        });

        input.addEventListener('focus', function() {
            if (dropdown.children.length > 0) dropdown.style.display = 'block';
        });
    }

    async function cercaClienti(q) {
        var dropdown = document.getElementById('autocompleteDropdown');
        try {
            var resp = await fetch('/api/clienti?q=' + encodeURIComponent(q));
            var clienti = await resp.json();
            dropdown.innerHTML = '';
            if (clienti.length === 0) {
                dropdown.style.display = 'none';
                return;
            }
            clienti.forEach(function(c) {
                var item = document.createElement('div');
                item.className = 'autocomplete-item';
                item.innerHTML = '<div class="item-name">' + escHtml(c.ragione_sociale) + '</div>' +
                    '<div class="item-detail">' +
                    (c.piva ? 'P.I. ' + escHtml(c.piva) : '') +
                    (c.citta ? ' - ' + escHtml(c.citta) : '') +
                    '</div>';
                item.addEventListener('mousedown', function(e) {
                    e.preventDefault();
                    selezionaCliente(c);
                });
                dropdown.appendChild(item);
            });
            dropdown.style.display = 'block';
        } catch(e) {
            dropdown.style.display = 'none';
        }
    }

    function selezionaCliente(c) {
        document.getElementById('clienteId').value = c.id;
        document.getElementById('ragioneSociale').value = c.ragione_sociale || '';
        document.getElementById('indirizzo').value = c.indirizzo || '';
        document.getElementById('cap').value = c.cap || '';
        document.getElementById('citta').value = c.citta || '';
        document.getElementById('piva').value = c.piva || '';
        document.getElementById('cf').value = c.cf || '';
        document.getElementById('telefono').value = c.telefono || '';
        document.getElementById('emailCliente').value = c.email || '';
        document.getElementById('autocompleteDropdown').style.display = 'none';
        CPC.app.showToast('Cliente selezionato: ' + c.ragione_sociale);
    }

    function nuovo() {
        document.getElementById('clienteId').value = '';
        document.getElementById('ragioneSociale').value = '';
        document.getElementById('indirizzo').value = '';
        document.getElementById('cap').value = '';
        document.getElementById('citta').value = '';
        document.getElementById('piva').value = '';
        document.getElementById('cf').value = '';
        document.getElementById('telefono').value = '';
        document.getElementById('emailCliente').value = '';
        document.getElementById('ragioneSociale').focus();
    }

    async function salvaOAggiorna() {
        var clienteId = document.getElementById('clienteId').value;
        var data = {
            ragione_sociale: document.getElementById('ragioneSociale').value.trim(),
            indirizzo: document.getElementById('indirizzo').value.trim(),
            cap: document.getElementById('cap').value.trim(),
            citta: document.getElementById('citta').value.trim(),
            piva: document.getElementById('piva').value.trim(),
            cf: document.getElementById('cf').value.trim(),
            telefono: document.getElementById('telefono').value.trim(),
            email: document.getElementById('emailCliente').value.trim(),
        };

        if (!data.ragione_sociale) return null;

        try {
            var resp;
            if (clienteId) {
                resp = await fetch('/api/clienti/' + clienteId, {
                    method: 'PUT',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify(data)
                });
            } else {
                resp = await fetch('/api/clienti', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify(data)
                });
            }
            var result = await resp.json();
            if (!resp.ok) throw new Error(result.error || 'Errore');
            document.getElementById('clienteId').value = result.id;
            return result.id;
        } catch(e) {
            CPC.app.showToast('Errore salvataggio cliente: ' + e.message, true);
            return null;
        }
    }

    var escHtml = CPC.app.escHtml;

    return {
        initAutocomplete: initAutocomplete,
        selezionaCliente: selezionaCliente,
        nuovo: nuovo,
        salvaOAggiorna: salvaOAggiorna,
    };
})();
