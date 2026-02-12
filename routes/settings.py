from flask import Blueprint, request, jsonify
from services.db_service import get_db

settings_bp = Blueprint('settings', __name__)


@settings_bp.route('/api/impostazioni', methods=['GET'])
def get_impostazioni():
    conn = get_db()
    try:
        rows = conn.execute("SELECT chiave, valore FROM impostazioni").fetchall()
        result = {}
        for row in rows:
            result[row['chiave']] = row['valore']
        return jsonify(result)
    finally:
        conn.close()


@settings_bp.route('/api/impostazioni', methods=['PUT'])
def update_impostazioni():
    data = request.get_json()
    if not data:
        return jsonify({'error': 'Dati mancanti'}), 400

    conn = get_db()
    try:
        for chiave, valore in data.items():
            conn.execute(
                "INSERT OR REPLACE INTO impostazioni (chiave, valore) VALUES (?, ?)",
                (chiave, str(valore))
            )
        conn.commit()
        return jsonify({'message': 'Impostazioni aggiornate'})
    finally:
        conn.close()
