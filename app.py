import os
from flask import Flask
from config import Config
from services import db_service


def create_app():
    app = Flask(__name__)
    app.config.from_object(Config)

    os.makedirs(app.config['PDF_DIR'], exist_ok=True)

    db_service.init_app(app)

    from routes.pages import pages_bp
    from routes.clienti import clienti_bp
    from routes.preventivi import preventivi_bp
    from routes.settings import settings_bp
    from routes.email_routes import email_bp

    app.register_blueprint(pages_bp)
    app.register_blueprint(clienti_bp)
    app.register_blueprint(preventivi_bp)
    app.register_blueprint(settings_bp)
    app.register_blueprint(email_bp)

    return app


if __name__ == '__main__':
    app = create_app()
    app.run(debug=True, port=5050)
