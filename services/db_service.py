import sqlite3
import os

_db_path = None


def init_app(app):
    global _db_path
    _db_path = app.config['DATABASE']
    os.makedirs(os.path.dirname(_db_path), exist_ok=True)
    _create_tables()
    _seed_defaults()


def get_db():
    conn = sqlite3.connect(_db_path)
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA journal_mode=WAL")
    conn.execute("PRAGMA foreign_keys=ON")
    return conn


def _create_tables():
    conn = get_db()
    try:
        conn.executescript("""
            CREATE TABLE IF NOT EXISTS clienti (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                ragione_sociale TEXT NOT NULL,
                indirizzo TEXT DEFAULT '',
                cap TEXT DEFAULT '',
                citta TEXT DEFAULT '',
                piva TEXT DEFAULT '',
                cf TEXT DEFAULT '',
                telefono TEXT DEFAULT '',
                email TEXT DEFAULT '',
                created_at TEXT DEFAULT (datetime('now')),
                updated_at TEXT DEFAULT (datetime('now'))
            );

            CREATE TABLE IF NOT EXISTS preventivi (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                numero INTEGER NOT NULL UNIQUE,
                data TEXT NOT NULL,
                cliente_id INTEGER REFERENCES clienti(id),
                tipo_mezzo TEXT DEFAULT '',
                targa_telaio TEXT DEFAULT '',
                lavorazioni TEXT DEFAULT '[]',
                ricambi TEXT DEFAULT '[]',
                tot_lavorazioni REAL DEFAULT 0,
                tot_ricambi REAL DEFAULT 0,
                tot_materiali REAL DEFAULT 0,
                imponibile REAL DEFAULT 0,
                smaltimento REAL DEFAULT 0,
                iva REAL DEFAULT 0,
                totale REAL DEFAULT 0,
                tariffe_json TEXT DEFAULT '{}',
                stato TEXT DEFAULT 'bozza',
                email_cliente_inviata_at TEXT,
                email_admin_inviata_at TEXT,
                pdf_filename TEXT,
                created_at TEXT DEFAULT (datetime('now')),
                updated_at TEXT DEFAULT (datetime('now'))
            );

            CREATE TABLE IF NOT EXISTS impostazioni (
                chiave TEXT PRIMARY KEY,
                valore TEXT NOT NULL
            );

            CREATE INDEX IF NOT EXISTS idx_preventivi_stato ON preventivi(stato);
            CREATE INDEX IF NOT EXISTS idx_preventivi_cliente_id ON preventivi(cliente_id);
            CREATE INDEX IF NOT EXISTS idx_clienti_ragione_sociale ON clienti(ragione_sociale);
        """)
        conn.commit()
    finally:
        conn.close()


def _seed_defaults():
    defaults = {
        'tariffa_sostituzione': '20',
        'tariffa_riparazione': '30',
        'tariffa_verniciatura': '25',
        'tariffa_sabbiatura': '15',
        'perc_smaltimento': '4',
        'max_smaltimento': '60',
        'aliquota_iva': '22',
    }
    conn = get_db()
    try:
        for chiave, valore in defaults.items():
            conn.execute(
                "INSERT OR IGNORE INTO impostazioni (chiave, valore) VALUES (?, ?)",
                (chiave, valore)
            )
        conn.commit()
    finally:
        conn.close()
