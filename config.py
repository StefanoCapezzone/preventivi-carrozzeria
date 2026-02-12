import os
from dotenv import load_dotenv

load_dotenv()


class Config:
    SECRET_KEY = os.getenv('SECRET_KEY', 'dev-secret-key')
    DATABASE = os.path.join(os.path.dirname(__file__), 'instance', 'cpc.db')
    PDF_DIR = os.path.join(os.path.dirname(__file__), 'instance', 'pdf')
    SMTP_HOST = os.getenv('SMTP_HOST', '')
    SMTP_PORT = int(os.getenv('SMTP_PORT', '587'))
    SMTP_USER = os.getenv('SMTP_USER', '')
    SMTP_PASSWORD = os.getenv('SMTP_PASSWORD', '')
    SMTP_FROM = os.getenv('SMTP_FROM', '')
    ADMIN_EMAIL = os.getenv('ADMIN_EMAIL', '')
