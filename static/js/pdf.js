// CPC Preventivi - PDF Generation Module
window.CPC = window.CPC || {};

CPC.pdf = (function() {
    'use strict';

    function generaPDFBase64() {
        if (!window.jspdf || !window.jspdf.jsPDF) {
            CPC.app.showToast('Errore: libreria PDF non caricata. Verifica la connessione internet.', true);
            return null;
        }

        var ragSoc = document.getElementById('ragioneSociale').value.trim();
        if (!ragSoc) {
            CPC.app.showToast('Inserire almeno la Ragione Sociale del cliente.', true);
            document.getElementById('ragioneSociale').focus();
            return null;
        }

        var totals = CPC.app.computeTotals();
        if (totals.lavRows.length === 0 && totals.ricRows.length === 0) {
            CPC.app.showToast('Inserire almeno una lavorazione o un ricambio.', true);
            return null;
        }

        var fmtNum = CPC.app.fmtNum;
        var fmtDateIT = CPC.app.fmtDateIT;
        var logoBase64 = CPC.app.getLogoBase64();

        var jsPDF = window.jspdf.jsPDF;
        var doc = new jsPDF('p', 'mm', 'a4');
        var pw = 210, ph = 297, ml = 15, mr = 15;
        var uw = pw - ml - mr;
        var cpcBlue = [26, 58, 107];

        function addFooter(d) {
            d.setFontSize(7);
            d.setFont('helvetica', 'normal');
            d.setTextColor(100);
            d.text('CPC S.R.L. - VIA DELLA CHIMICA, SNC - 01100 - VITERBO (VT)', ml, ph - 12);
            d.text('P.I. e C.F. 02133880563', ml, ph - 8);
            d.setTextColor(0, 0, 0);
        }

        var y = 15;

        function ensureSpace(needed) {
            if (y + needed > ph - 20) {
                doc.addPage();
                y = 20;
            }
        }

        // LOGO
        try {
            if (logoBase64 && logoBase64.length > 100) {
                doc.addImage(logoBase64, 'PNG', ml, y, 70, 26);
            }
        } catch(e) {}

        // Dati aziendali
        doc.setFontSize(6.5);
        doc.setFont('helvetica', 'normal');
        doc.setTextColor(80, 80, 80);
        doc.text('CPC S.R.L. - C.F. e P.IVA 02133880563 - C.U. T04ZHR3', ml, y + 28);
        doc.text('Sede legale: Via della Chimica, snc - 01100 Viterbo - Tel. 0761 27 57 76', ml, y + 31);
        doc.text('Sede operativa: Str. Teverina, Loc. Pantanese - 01100 Viterbo - Tel. 0761 25 08 66', ml, y + 34);
        doc.text('cpc.carrozzeria@gmail.com', ml, y + 37);
        doc.setTextColor(0, 0, 0);

        // Preventivo N. + Data
        var numPrev = document.getElementById('numPreventivo').value;
        var dataPrev = fmtDateIT(document.getElementById('dataPreventivo').value);
        var headerY = y + 6;
        var cx = 115;

        doc.setFontSize(10);
        doc.setFont('helvetica', 'normal');
        doc.text('Preventivo n.', cx, headerY);
        cx += doc.getTextWidth('Preventivo n.') + 3;

        doc.setFont('helvetica', 'bold');
        doc.setFontSize(14);
        doc.text(numPrev, cx, headerY);
        cx += doc.getTextWidth(numPrev) + 4;

        doc.setFont('helvetica', 'normal');
        doc.setFontSize(10);
        doc.text('del', cx, headerY);
        cx += doc.getTextWidth('del') + 3;

        doc.setFont('helvetica', 'bold');
        doc.text(dataPrev, cx, headerY);

        // Dati cliente box
        var indirizzo = document.getElementById('indirizzo').value;
        var cap = document.getElementById('cap').value;
        var citta = document.getElementById('citta').value;
        var piva = document.getElementById('piva').value;
        var cf = document.getElementById('cf').value;
        var tel = document.getElementById('telefono').value;
        var email = document.getElementById('emailCliente').value;

        var bx = 108, bw = 87;
        y += 14;

        doc.setDrawColor(120);
        doc.setLineWidth(0.3);
        doc.rect(bx, y, bw, 36);

        var cy = y + 4;
        doc.setFontSize(8);
        doc.setFont('helvetica', 'italic');
        doc.text('Spett.le', bx + 3, cy);
        cy += 4;

        doc.setFont('helvetica', 'bold');
        doc.setFontSize(10);
        doc.text(ragSoc, bx + 3, cy);
        cy += 5;
        doc.setFont('helvetica', 'normal');
        doc.setFontSize(9);
        if (indirizzo) { doc.text(indirizzo, bx + 3, cy); cy += 4; }
        if (cap || citta) { doc.text((cap + ' ' + citta).trim(), bx + 3, cy); cy += 4; }

        doc.setFont('helvetica', 'bold');
        doc.setFontSize(8);
        doc.text('P.I.', bx + 3, cy);
        doc.setFont('helvetica', 'normal');
        doc.text(piva, bx + 14, cy);
        doc.setFont('helvetica', 'bold');
        doc.text('C.F.', bx + 48, cy);
        doc.setFont('helvetica', 'normal');
        doc.text(cf, bx + 58, cy);
        cy += 5;

        doc.setFont('helvetica', 'bold');
        doc.text('Tel.', bx + 3, cy);
        doc.setFont('helvetica', 'normal');
        doc.text(tel, bx + 14, cy);
        doc.setFont('helvetica', 'bold');
        doc.text('mail:', bx + 45, cy);
        doc.setFont('helvetica', 'normal');
        doc.setTextColor(0, 0, 180);
        doc.text(email, bx + 55, cy);
        doc.setTextColor(0, 0, 0);

        y += 38;

        // Mezzo
        var tipoMezzo = document.getElementById('tipoMezzo').value;
        var targaTelaio = document.getElementById('targaTelaio').value;

        doc.setDrawColor(150);
        doc.setFillColor(235, 235, 235);
        doc.rect(ml, y, uw, 9, 'FD');
        doc.setFontSize(9);
        doc.setFont('helvetica', 'bold');
        doc.text('Mezzo', ml + 4, y + 6);
        doc.setFont('helvetica', 'normal');
        doc.setFontSize(10);
        doc.text(tipoMezzo, ml + 30, y + 6);
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(9);
        doc.text('Targa / Telaio', ml + 90, y + 6);
        doc.setFont('helvetica', 'normal');
        doc.setFontSize(10);
        doc.text(targaTelaio, ml + 130, y + 6);

        y += 14;

        // Lavorazioni
        if (totals.lavRows.length > 0) {
            var lavData = [];
            totals.lavRows.forEach(function(r) {
                r.operazioni.forEach(function(op, i) {
                    lavData.push([i === 0 ? r.desc : '', op.tipoLabel, op.ore, op.min, fmtNum(op.importo)]);
                });
            });

            ensureSpace(25);

            doc.setFillColor.apply(doc, cpcBlue);
            doc.rect(ml, y, uw, 8, 'F');
            doc.setTextColor(255, 255, 255);
            doc.setFontSize(13);
            doc.setFont('helvetica', 'bold');
            doc.text('L A V O R A Z I O N I', pw / 2, y + 6, { align: 'center' });
            doc.setTextColor(0, 0, 0);
            y += 8;

            doc.autoTable({
                startY: y,
                head: [['Descrizione', 'Tipo', 'h', 'm', 'Importo \u20AC']],
                body: lavData,
                theme: 'grid',
                headStyles: {
                    fillColor: cpcBlue,
                    textColor: [255,255,255],
                    fontSize: 8,
                    fontStyle: 'bold',
                    halign: 'left',
                },
                bodyStyles: { fontSize: 9 },
                columnStyles: {
                    0: { cellWidth: 80 },
                    1: { cellWidth: 35 },
                    2: { cellWidth: 20, halign: 'center' },
                    3: { cellWidth: 20, halign: 'center' },
                    4: { cellWidth: 25, halign: 'right', fontStyle: 'bold' },
                },
                margin: { left: ml, right: mr, bottom: 18 },
            });

            y = doc.lastAutoTable.finalY + 5;
        }

        // Ricambi e Materiali
        if (totals.ricRows.length > 0) {
            var ricData = totals.ricRows.map(function(r) {
                return [
                    r.qta, r.desc, r.tipoLabel, r.nuovoUsato,
                    fmtNum(r.costo), r.sconto.toFixed(1).replace('.', ',') + '%',
                    fmtNum(r.importo)
                ];
            });

            ensureSpace(25);

            doc.setFillColor.apply(doc, cpcBlue);
            doc.rect(ml, y, uw, 8, 'F');
            doc.setTextColor(255, 255, 255);
            doc.setFontSize(13);
            doc.setFont('helvetica', 'bold');
            doc.text('R I C A M B I   E   M A T E R I A L I', pw / 2, y + 6, { align: 'center' });
            doc.setTextColor(0, 0, 0);
            y += 8;

            doc.autoTable({
                startY: y,
                head: [['Q.t\u00E0', 'Descrizione', 'Tipo', 'N/U', 'Costo', 'Sc.%', 'Importo \u20AC']],
                body: ricData,
                theme: 'grid',
                headStyles: {
                    fillColor: cpcBlue,
                    textColor: [255,255,255],
                    fontSize: 8,
                    fontStyle: 'bold',
                },
                bodyStyles: { fontSize: 9 },
                columnStyles: {
                    0: { cellWidth: 14, halign: 'center' },
                    1: { cellWidth: 52 },
                    2: { cellWidth: 30 },
                    3: { cellWidth: 16, halign: 'center' },
                    4: { cellWidth: 24, halign: 'right' },
                    5: { cellWidth: 18, halign: 'center' },
                    6: { cellWidth: 26, halign: 'right', fontStyle: 'bold' },
                },
                margin: { left: ml, right: mr, bottom: 18 },
            });

            y = doc.lastAutoTable.finalY + 5;
        }

        // Check page space
        if (y > ph - 85) {
            doc.addPage();
            y = 20;
        }

        // Firma (left)
        doc.setFontSize(9);
        doc.setFont('helvetica', 'normal');
        doc.text('Per la carrozzeria (timbro e firma)', ml, y + 3);
        doc.setDrawColor(150);
        doc.rect(ml, y + 5, 70, 25);

        doc.text('Per accettazione (timbro e firma)', ml, y + 40);
        doc.rect(ml, y + 42, 70, 25);

        // Totali (right)
        var tx = pw - mr - 75;
        var tw = 75;
        var rh = 7;

        var righe = [
            ['Lavorazioni', fmtNum(totals.lavorazioni)],
            ['Ricambi', fmtNum(totals.ricambi)],
            ['Materiali', fmtNum(totals.materiali)],
            ['Imponibile', fmtNum(totals.imponibile)],
            ['Smaltimento', fmtNum(totals.smaltimento)],
            ['IVA', fmtNum(totals.iva)],
        ];

        doc.setFontSize(9);
        righe.forEach(function(r, i) {
            var ry = y + i * rh;
            doc.setDrawColor(200);
            doc.setLineWidth(0.2);
            doc.line(tx, ry + rh, tx + tw, ry + rh);
            if (r[0] === 'Imponibile') {
                doc.setDrawColor(26, 58, 107);
                doc.setLineWidth(0.5);
                doc.line(tx, ry, tx + tw, ry);
                doc.setLineWidth(0.2);
            }
            doc.setFont('helvetica', 'bold');
            doc.text(r[0], tx + 3, ry + 5);
            doc.setFont('helvetica', 'normal');
            doc.text(r[1], tx + tw - 3, ry + 5, { align: 'right' });
        });

        // TOTALE bar
        var totalY = y + righe.length * rh + 2;
        doc.setFillColor.apply(doc, cpcBlue);
        doc.rect(tx, totalY, tw, 10, 'F');
        doc.setTextColor(255, 255, 255);
        doc.setFontSize(13);
        doc.setFont('helvetica', 'bold');
        doc.text('TOTALE', tx + 4, totalY + 7);
        doc.text(fmtNum(totals.totale) + ' \u20AC', tx + tw - 3, totalY + 7, { align: 'right' });
        doc.setTextColor(0, 0, 0);

        // Footer on ALL pages
        var totalPages = doc.getNumberOfPages();
        for (var i = 1; i <= totalPages; i++) {
            doc.setPage(i);
            addFooter(doc);
        }

        // Return base64
        return doc.output('datauristring').split(',')[1];
    }

    function getFilename() {
        var num = document.getElementById('numPreventivo').value;
        var dataISO = document.getElementById('dataPreventivo').value.replace(/-/g, '');
        return 'Preventivo_CPC_' + num + '_' + dataISO + '.pdf';
    }

    function scaricaPDF() {
        var base64 = generaPDFBase64();
        if (!base64) return;

        var byteChars = atob(base64);
        var byteNumbers = new Array(byteChars.length);
        for (var i = 0; i < byteChars.length; i++) {
            byteNumbers[i] = byteChars.charCodeAt(i);
        }
        var byteArray = new Uint8Array(byteNumbers);
        var blob = new Blob([byteArray], { type: 'application/pdf' });
        var url = URL.createObjectURL(blob);
        var a = document.createElement('a');
        a.href = url;
        a.download = getFilename();
        a.click();
        URL.revokeObjectURL(url);
    }

    return {
        generaPDFBase64: generaPDFBase64,
        getFilename: getFilename,
        scaricaPDF: scaricaPDF,
    };
})();
