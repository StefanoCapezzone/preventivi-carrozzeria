from flask import Blueprint, jsonify
from services.email_service import test_smtp

email_bp = Blueprint('email', __name__)


@email_bp.route('/api/email/test', methods=['POST'])
def test_email():
    try:
        test_smtp()
        return jsonify({'message': 'Connessione SMTP riuscita'})
    except Exception as e:
        return jsonify({'error': str(e)}), 500
