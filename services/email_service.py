import smtplib
from email.mime.multipart import MIMEMultipart
from email.mime.text import MIMEText
from email.mime.application import MIMEApplication
from services.db_service import get_db
from config import Config


def _get_smtp_config():
    """Legge la configurazione SMTP dal database (impostazioni).
    Fallback sulle variabili d'ambiente se non presenti nel DB."""
    conn = get_db()
    try:
        rows = conn.execute(
            "SELECT chiave, valore FROM impostazioni WHERE chiave IN "
            "('smtp_host', 'smtp_port', 'smtp_user', 'smtp_password', 'smtp_from', 'admin_email')"
        ).fetchall()
        db_cfg = {r['chiave']: r['valore'] for r in rows}
    finally:
        conn.close()

    env_cfg = Config
    return {
        'host': db_cfg.get('smtp_host') or env_cfg.SMTP_HOST,
        'port': int(db_cfg.get('smtp_port') or env_cfg.SMTP_PORT or 587),
        'user': db_cfg.get('smtp_user') or env_cfg.SMTP_USER,
        'password': db_cfg.get('smtp_password') or env_cfg.SMTP_PASSWORD,
        'from': db_cfg.get('smtp_from') or env_cfg.SMTP_FROM,
        'admin_email': db_cfg.get('admin_email') or env_cfg.ADMIN_EMAIL,
    }


def send_email(to, subject, html_body, pdf_bytes=None, pdf_filename=None):
    cfg = _get_smtp_config()
    if not cfg['host'] or not cfg['user']:
        raise ValueError("Configurazione SMTP non impostata. Configura dalle Impostazioni o dal file .env")

    msg = MIMEMultipart()
    msg['From'] = cfg['from'] or cfg['user']
    msg['To'] = to
    msg['Subject'] = subject

    msg.attach(MIMEText(html_body, 'html'))

    if pdf_bytes and pdf_filename:
        attachment = MIMEApplication(pdf_bytes, _subtype='pdf')
        attachment.add_header('Content-Disposition', 'attachment', filename=pdf_filename)
        msg.attach(attachment)

    with smtplib.SMTP(cfg['host'], cfg['port']) as server:
        server.starttls()
        server.login(cfg['user'], cfg['password'])
        server.send_message(msg)


def test_smtp():
    cfg = _get_smtp_config()
    if not cfg['host'] or not cfg['user']:
        raise ValueError("Configurazione SMTP non impostata")

    with smtplib.SMTP(cfg['host'], cfg['port']) as server:
        server.starttls()
        server.login(cfg['user'], cfg['password'])

    return True


def get_admin_email():
    """Restituisce l'email admin dalla configurazione."""
    cfg = _get_smtp_config()
    return cfg['admin_email']
