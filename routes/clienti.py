from flask import Blueprint, request, jsonify
from services.db_service import get_db

clienti_bp = Blueprint('clienti', __name__)


@clienti_bp.route('/api/clienti', methods=['GET'])
def lista_clienti():
    q = request.args.get('q', '').strip()
    conn = get_db()
    try:
        if q:
            like = '%' + q + '%'
            rows = conn.execute(
                """SELECT * FROM clienti
                   WHERE ragione_sociale LIKE ? OR piva LIKE ? OR cf LIKE ?
                   ORDER BY ragione_sociale LIMIT 20""",
                (like, like, like)
            ).fetchall()
        else:
            rows = conn.execute(
                "SELECT * FROM clienti ORDER BY ragione_sociale LIMIT 50"
            ).fetchall()
        return jsonify([dict(r) for r in rows])
    finally:
        conn.close()


@clienti_bp.route('/api/clienti/<int:id>', methods=['GET'])
def dettaglio_cliente(id):
    conn = get_db()
    try:
        row = conn.execute("SELECT * FROM clienti WHERE id = ?", (id,)).fetchone()
        if not row:
            return jsonify({'error': 'Cliente non trovato'}), 404
        return jsonify(dict(row))
    finally:
        conn.close()


@clienti_bp.route('/api/clienti', methods=['POST'])
def crea_cliente():
    data = request.get_json()
    if not data or not data.get('ragione_sociale', '').strip():
        return jsonify({'error': 'Ragione sociale obbligatoria'}), 400

    conn = get_db()
    try:
        cur = conn.execute(
            """INSERT INTO clienti (ragione_sociale, indirizzo, cap, citta, piva, cf, telefono, email)
               VALUES (?, ?, ?, ?, ?, ?, ?, ?)""",
            (
                data['ragione_sociale'].strip(),
                data.get('indirizzo', ''),
                data.get('cap', ''),
                data.get('citta', ''),
                data.get('piva', ''),
                data.get('cf', ''),
                data.get('telefono', ''),
                data.get('email', ''),
            )
        )
        conn.commit()
        return jsonify({'id': cur.lastrowid, 'message': 'Cliente creato'}), 201
    finally:
        conn.close()


@clienti_bp.route('/api/clienti/<int:id>', methods=['PUT'])
def aggiorna_cliente(id):
    data = request.get_json()
    if not data:
        return jsonify({'error': 'Dati mancanti'}), 400
    if not data.get('ragione_sociale', '').strip():
        return jsonify({'error': 'Ragione sociale obbligatoria'}), 400

    conn = get_db()
    try:
        conn.execute(
            """UPDATE clienti SET
                ragione_sociale = ?, indirizzo = ?, cap = ?, citta = ?,
                piva = ?, cf = ?, telefono = ?, email = ?,
                updated_at = datetime('now')
               WHERE id = ?""",
            (
                data.get('ragione_sociale', ''),
                data.get('indirizzo', ''),
                data.get('cap', ''),
                data.get('citta', ''),
                data.get('piva', ''),
                data.get('cf', ''),
                data.get('telefono', ''),
                data.get('email', ''),
                id,
            )
        )
        conn.commit()
        return jsonify({'id': id, 'message': 'Cliente aggiornato'})
    finally:
        conn.close()
