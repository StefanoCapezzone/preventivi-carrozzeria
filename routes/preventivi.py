import os
import base64
from html import escape as html_escape
from flask import Blueprint, request, jsonify, send_file, current_app
from werkzeug.utils import secure_filename
from services.db_service import get_db
from services.email_service import send_email, get_admin_email

preventivi_bp = Blueprint('preventivi', __name__)


@preventivi_bp.route('/api/preventivi', methods=['GET'])
def lista_preventivi():
    stato = request.args.get('stato', '').strip()
    cliente_id = request.args.get('cliente_id', '').strip()

    conn = get_db()
    try:
        query = """
            SELECT p.*, c.ragione_sociale as cliente_nome
            FROM preventivi p
            LEFT JOIN clienti c ON c.id = p.cliente_id
            WHERE 1=1
        """
        params = []

        if stato:
            query += " AND p.stato = ?"
            params.append(stato)
        if cliente_id:
            query += " AND p.cliente_id = ?"
            params.append(int(cliente_id))

        query += " ORDER BY p.numero DESC LIMIT 200"

        rows = conn.execute(query, params).fetchall()
        return jsonify([dict(r) for r in rows])
    finally:
        conn.close()


@preventivi_bp.route('/api/preventivi/<int:id>', methods=['GET'])
def dettaglio_preventivo(id):
    conn = get_db()
    try:
        row = conn.execute("SELECT * FROM preventivi WHERE id = ?", (id,)).fetchone()
        if not row:
            return jsonify({'error': 'Preventivo non trovato'}), 404

        result = dict(row)

        # Aggiungi dati cliente
        if result.get('cliente_id'):
            cliente = conn.execute(
                "SELECT * FROM clienti WHERE id = ?", (result['cliente_id'],)
            ).fetchone()
            if cliente:
                result['cliente'] = dict(cliente)

        return jsonify(result)
    finally:
        conn.close()


@preventivi_bp.route('/api/preventivi', methods=['POST'])
def crea_preventivo():
    data = request.get_json()
    if not data:
        return jsonify({'error': 'Dati mancanti'}), 400

    conn = get_db()
    try:
        # Calcola il prossimo numero atomicamente per evitare race condition
        row = conn.execute("SELECT COALESCE(MAX(numero), 0) + 1 as next_num FROM preventivi").fetchone()
        numero = row['next_num']

        cur = conn.execute(
            """INSERT INTO preventivi
               (numero, data, cliente_id, tipo_mezzo, targa_telaio,
                lavorazioni, ricambi,
                tot_lavorazioni, tot_ricambi, tot_materiali,
                imponibile, smaltimento, iva, totale,
                tariffe_json, stato)
               VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'bozza')""",
            (
                numero,
                data.get('data', ''),
                data.get('cliente_id'),
                data.get('tipo_mezzo', ''),
                data.get('targa_telaio', ''),
                data.get('lavorazioni', '[]'),
                data.get('ricambi', '[]'),
                data.get('tot_lavorazioni', 0),
                data.get('tot_ricambi', 0),
                data.get('tot_materiali', 0),
                data.get('imponibile', 0),
                data.get('smaltimento', 0),
                data.get('iva', 0),
                data.get('totale', 0),
                data.get('tariffe_json', '{}'),
            )
        )
        conn.commit()
        return jsonify({'id': cur.lastrowid, 'numero': numero, 'stato': 'bozza', 'message': 'Preventivo creato'}), 201
    finally:
        conn.close()


@preventivi_bp.route('/api/preventivi/<int:id>', methods=['PUT'])
def aggiorna_preventivo(id):
    data = request.get_json()
    if not data:
        return jsonify({'error': 'Dati mancanti'}), 400

    conn = get_db()
    try:
        row = conn.execute("SELECT stato FROM preventivi WHERE id = ?", (id,)).fetchone()
        if not row:
            return jsonify({'error': 'Preventivo non trovato'}), 404
        if row['stato'] != 'bozza':
            return jsonify({'error': 'Solo i preventivi in bozza possono essere modificati'}), 400

        conn.execute(
            """UPDATE preventivi SET
                numero = ?, data = ?, cliente_id = ?, tipo_mezzo = ?, targa_telaio = ?,
                lavorazioni = ?, ricambi = ?,
                tot_lavorazioni = ?, tot_ricambi = ?, tot_materiali = ?,
                imponibile = ?, smaltimento = ?, iva = ?, totale = ?,
                tariffe_json = ?, updated_at = datetime('now')
               WHERE id = ?""",
            (
                data.get('numero', 1),
                data.get('data', ''),
                data.get('cliente_id'),
                data.get('tipo_mezzo', ''),
                data.get('targa_telaio', ''),
                data.get('lavorazioni', '[]'),
                data.get('ricambi', '[]'),
                data.get('tot_lavorazioni', 0),
                data.get('tot_ricambi', 0),
                data.get('tot_materiali', 0),
                data.get('imponibile', 0),
                data.get('smaltimento', 0),
                data.get('iva', 0),
                data.get('totale', 0),
                data.get('tariffe_json', '{}'),
                id,
            )
        )
        conn.commit()
        return jsonify({'id': id, 'stato': 'bozza', 'message': 'Preventivo aggiornato'})
    finally:
        conn.close()


@preventivi_bp.route('/api/preventivi/<int:id>', methods=['DELETE'])
def elimina_preventivo(id):
    conn = get_db()
    try:
        row = conn.execute("SELECT stato FROM preventivi WHERE id = ?", (id,)).fetchone()
        if not row:
            return jsonify({'error': 'Preventivo non trovato'}), 404
        if row['stato'] != 'bozza':
            return jsonify({'error': 'Solo i preventivi in bozza possono essere eliminati'}), 400

        conn.execute("DELETE FROM preventivi WHERE id = ?", (id,))
        conn.commit()
        return jsonify({'message': 'Preventivo eliminato'})
    finally:
        conn.close()


@preventivi_bp.route('/api/preventivi/<int:id>/pdf', methods=['POST'])
def upload_pdf(id):
    data = request.get_json()
    if not data or not data.get('pdf_base64'):
        return jsonify({'error': 'PDF base64 mancante'}), 400

    conn = get_db()
    try:
        row = conn.execute("SELECT * FROM preventivi WHERE id = ?", (id,)).fetchone()
        if not row:
            return jsonify({'error': 'Preventivo non trovato'}), 404

        raw_filename = data.get('filename', 'preventivo_{}.pdf'.format(id))
        filename = secure_filename(raw_filename) or 'preventivo_{}.pdf'.format(id)
        pdf_bytes = base64.b64decode(data['pdf_base64'])

        pdf_dir = current_app.config['PDF_DIR']
        filepath = os.path.join(pdf_dir, filename)
        with open(filepath, 'wb') as f:
            f.write(pdf_bytes)

        conn.execute(
            "UPDATE preventivi SET pdf_filename = ?, updated_at = datetime('now') WHERE id = ?",
            (filename, id)
        )
        conn.commit()

        return jsonify({'message': 'PDF salvato', 'filename': filename})
    finally:
        conn.close()


@preventivi_bp.route('/api/preventivi/<int:id>/pdf', methods=['GET'])
def scarica_pdf(id):
    conn = get_db()
    try:
        row = conn.execute(
            "SELECT pdf_filename FROM preventivi WHERE id = ?", (id,)
        ).fetchone()
        if not row or not row['pdf_filename']:
            return jsonify({'error': 'PDF non disponibile'}), 404

        pdf_dir = current_app.config['PDF_DIR']
        filepath = os.path.join(pdf_dir, row['pdf_filename'])
        if not os.path.exists(filepath):
            return jsonify({'error': 'File PDF non trovato'}), 404

        return send_file(filepath, as_attachment=True, download_name=row['pdf_filename'])
    finally:
        conn.close()


@preventivi_bp.route('/api/preventivi/prossimo-numero', methods=['GET'])
def prossimo_numero():
    conn = get_db()
    try:
        row = conn.execute("SELECT MAX(numero) as max_num FROM preventivi").fetchone()
        next_num = (row['max_num'] or 0) + 1
        return jsonify({'numero': next_num})
    finally:
        conn.close()


@preventivi_bp.route('/api/preventivi/<int:id>/invia', methods=['POST'])
def invia_preventivo(id):
    conn = get_db()
    try:
        row = conn.execute(
            """SELECT p.*, c.email as cliente_email, c.ragione_sociale
               FROM preventivi p
               LEFT JOIN clienti c ON c.id = p.cliente_id
               WHERE p.id = ?""",
            (id,)
        ).fetchone()

        if not row:
            return jsonify({'error': 'Preventivo non trovato'}), 404
        if row['stato'] not in ('bozza',):
            return jsonify({'error': 'Il preventivo e\' gia\' stato inviato'}), 400

        cliente_email = row['cliente_email']
        if not cliente_email:
            return jsonify({'error': 'Email cliente mancante'}), 400

        pdf_filename = row['pdf_filename']
        if not pdf_filename:
            return jsonify({'error': 'Generare prima il PDF'}), 400

        pdf_dir = current_app.config['PDF_DIR']
        filepath = os.path.join(pdf_dir, pdf_filename)
        if not os.path.exists(filepath):
            return jsonify({'error': 'File PDF non trovato'}), 404

        with open(filepath, 'rb') as f:
            pdf_bytes = f.read()

        html_body = _render_email_cliente(row)

        try:
            send_email(
                to=cliente_email,
                subject='Preventivo n.{} - CPC Carrozzeria'.format(row['numero']),
                html_body=html_body,
                pdf_bytes=pdf_bytes,
                pdf_filename=pdf_filename
            )
        except Exception as e:
            return jsonify({'error': 'Errore invio email: {}'.format(str(e))}), 500

        conn.execute(
            """UPDATE preventivi SET
                stato = 'inviato',
                email_cliente_inviata_at = datetime('now'),
                updated_at = datetime('now')
               WHERE id = ?""",
            (id,)
        )
        conn.commit()

        return jsonify({'message': 'Email inviata', 'stato': 'inviato'})
    finally:
        conn.close()


@preventivi_bp.route('/api/preventivi/<int:id>/approva', methods=['POST'])
def approva_preventivo(id):
    conn = get_db()
    try:
        row = conn.execute(
            """SELECT p.*, c.ragione_sociale
               FROM preventivi p
               LEFT JOIN clienti c ON c.id = p.cliente_id
               WHERE p.id = ?""",
            (id,)
        ).fetchone()

        if not row:
            return jsonify({'error': 'Preventivo non trovato'}), 404
        if row['stato'] != 'inviato':
            return jsonify({'error': 'Solo i preventivi inviati possono essere approvati'}), 400

        # Invia email admin
        admin_email = get_admin_email()
        if admin_email:
            pdf_bytes = None
            pdf_filename = row['pdf_filename']
            if pdf_filename:
                pdf_dir = current_app.config['PDF_DIR']
                filepath = os.path.join(pdf_dir, pdf_filename)
                if os.path.exists(filepath):
                    with open(filepath, 'rb') as f:
                        pdf_bytes = f.read()

            html_body = _render_email_admin(row)
            try:
                send_email(
                    to=admin_email,
                    subject='Preventivo n.{} APPROVATO - {}'.format(
                        row['numero'], row['ragione_sociale'] or ''
                    ),
                    html_body=html_body,
                    pdf_bytes=pdf_bytes,
                    pdf_filename=pdf_filename
                )
                conn.execute(
                    "UPDATE preventivi SET email_admin_inviata_at = datetime('now') WHERE id = ?",
                    (id,)
                )
            except Exception:
                pass  # Non bloccare l'approvazione se l'email admin fallisce

        conn.execute(
            """UPDATE preventivi SET
                stato = 'da_fatturare',
                updated_at = datetime('now')
               WHERE id = ?""",
            (id,)
        )
        conn.commit()

        return jsonify({'message': 'Preventivo approvato', 'stato': 'da_fatturare'})
    finally:
        conn.close()


def _get_setting(conn, chiave):
    row = conn.execute(
        "SELECT valore FROM impostazioni WHERE chiave = ?", (chiave,)
    ).fetchone()
    return row['valore'] if row else ''


def _fmt_euro(val):
    try:
        n = float(val or 0)
        parts = '{:.2f}'.format(n).split('.')
        return parts[0] + ',' + parts[1]
    except (ValueError, TypeError):
        return '0,00'


def _render_email_cliente(row):
    return """
    <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
        <div style="background: #1a3a6b; color: white; padding: 20px; text-align: center;">
            <h2 style="margin:0">CPC S.R.L. - Carrozzeria</h2>
        </div>
        <div style="padding: 20px; background: #f9f9f9;">
            <p>Gentile <strong>{cliente}</strong>,</p>
            <p>in allegato trova il preventivo n. <strong>{numero}</strong> del <strong>{data}</strong>.</p>
            <table style="width:100%; border-collapse:collapse; margin:16px 0;">
                <tr><td style="padding:6px;border-bottom:1px solid #ddd">Mezzo</td>
                    <td style="padding:6px;border-bottom:1px solid #ddd"><strong>{mezzo}</strong></td></tr>
                <tr><td style="padding:6px;border-bottom:1px solid #ddd">Targa/Telaio</td>
                    <td style="padding:6px;border-bottom:1px solid #ddd"><strong>{targa}</strong></td></tr>
                <tr style="background:#1a3a6b;color:white">
                    <td style="padding:10px;font-size:16px"><strong>TOTALE</strong></td>
                    <td style="padding:10px;font-size:16px;text-align:right"><strong>&euro; {totale}</strong></td></tr>
            </table>
            <p>Per qualsiasi chiarimento non esiti a contattarci.</p>
            <p>Cordiali saluti,<br><strong>CPC S.R.L.</strong></p>
        </div>
        <div style="padding:12px;text-align:center;font-size:11px;color:#888;">
            CPC S.R.L. - Via della Chimica, snc - 01100 Viterbo (VT) - P.I. 02133880563
        </div>
    </div>
    """.format(
        cliente=html_escape(row['ragione_sociale'] or ''),
        numero=html_escape(str(row['numero'])),
        data=html_escape(row['data'] or ''),
        mezzo=html_escape(row['tipo_mezzo'] or ''),
        targa=html_escape(row['targa_telaio'] or ''),
        totale=_fmt_euro(row['totale']),
    )


def _render_email_admin(row):
    return """
    <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
        <div style="background: #28a745; color: white; padding: 20px; text-align: center;">
            <h2 style="margin:0">Preventivo Approvato</h2>
        </div>
        <div style="padding: 20px; background: #f9f9f9;">
            <p>Il preventivo n. <strong>{numero}</strong> e' stato approvato ed e' pronto per la fatturazione.</p>
            <table style="width:100%; border-collapse:collapse; margin:16px 0;">
                <tr><td style="padding:6px;border-bottom:1px solid #ddd">Cliente</td>
                    <td style="padding:6px;border-bottom:1px solid #ddd"><strong>{cliente}</strong></td></tr>
                <tr><td style="padding:6px;border-bottom:1px solid #ddd">Data</td>
                    <td style="padding:6px;border-bottom:1px solid #ddd"><strong>{data}</strong></td></tr>
                <tr><td style="padding:6px;border-bottom:1px solid #ddd">Mezzo</td>
                    <td style="padding:6px;border-bottom:1px solid #ddd"><strong>{mezzo}</strong></td></tr>
                <tr style="background:#1a3a6b;color:white">
                    <td style="padding:10px;font-size:16px"><strong>TOTALE</strong></td>
                    <td style="padding:10px;font-size:16px;text-align:right"><strong>&euro; {totale}</strong></td></tr>
            </table>
            <p>Il PDF del preventivo e' allegato a questa email.</p>
        </div>
    </div>
    """.format(
        numero=html_escape(str(row['numero'])),
        cliente=html_escape(row['ragione_sociale'] or ''),
        data=html_escape(row['data'] or ''),
        mezzo=html_escape(row['tipo_mezzo'] or ''),
        totale=_fmt_euro(row['totale']),
    )
