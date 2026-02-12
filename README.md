# Preventivi Carrozzeria - CPC S.R.L.

Applicazione web per la gestione dei preventivi di una carrozzeria. Permette di creare, inviare via email e gestire il ciclo di vita dei preventivi per riparazioni auto.

## Funzionalita

- **Gestione clienti**: anagrafica completa (ragione sociale, P.IVA, CF, contatti)
- **Creazione preventivi**: lavorazioni (sostituzione, riparazione, verniciatura, sabbiatura) e ricambi/materiali con calcolo automatico
- **Generazione PDF**: preventivo in formato PDF generato lato client
- **Invio email**: invio automatico del preventivo al cliente via SMTP
- **Workflow stati**: bozza -> inviato -> da_fatturare
- **Storico**: consultazione e filtro preventivi per stato e cliente
- **Impostazioni**: tariffe orarie, aliquota IVA, percentuale smaltimento configurabili

## Stack tecnologico

- **Backend**: Python / Flask 3.1
- **Database**: SQLite 3 (WAL mode)
- **Frontend**: HTML, CSS, JavaScript vanilla
- **PDF**: jsPDF (generazione client-side)
- **Email**: SMTP (compatibile Gmail, Outlook, ecc.)

## Installazione

```bash
# Clona il repository
git clone https://github.com/stefanopistillo70/preventivi-carrozzeria.git
cd preventivi-carrozzeria

# Crea virtual environment
python -m venv venv
source venv/bin/activate  # macOS/Linux
# oppure: venv\Scripts\activate  # Windows

# Installa dipendenze
pip install -r requirements.txt

# Configura variabili d'ambiente
cp .env.example .env
# Modifica .env con le tue credenziali SMTP

# Avvia il server
python app.py
```

L'applicazione sara disponibile su **http://localhost:5050**.

## Configurazione email

Modifica il file `.env` con le credenziali del tuo server SMTP:

```
SECRET_KEY=una-chiave-segreta-sicura
SMTP_HOST=smtp.gmail.com
SMTP_PORT=587
SMTP_USER=tuo@email.com
SMTP_PASSWORD=app-password
SMTP_FROM=tuo@email.com
ADMIN_EMAIL=admin@email.com
```

Per Gmail, usa una [App Password](https://support.google.com/accounts/answer/185833).

## Struttura progetto

```
preventivi-carrozzeria/
├── app.py                  # Entry point Flask
├── config.py               # Configurazione app
├── requirements.txt
├── seed_preventivi.py      # Script per dati di test
├── routes/
│   ├── pages.py            # Route pagine HTML
│   ├── clienti.py          # API clienti CRUD
│   ├── preventivi.py       # API preventivi + invio/approvazione
│   ├── settings.py         # API impostazioni
│   └── email_routes.py     # Test email
├── services/
│   ├── db_service.py       # Database SQLite, schema, seed
│   └── email_service.py    # Invio email SMTP
├── templates/
│   ├── base.html
│   ├── preventivo.html     # Form preventivo
│   ├── storico.html        # Lista storico
│   └── email/              # Template email HTML
├── static/
│   └── js/
│       ├── app.js          # Logica principale
│       ├── preventivi.js   # Operazioni preventivi
│       ├── clienti.js      # Operazioni clienti
│       └── pdf.js          # Generazione PDF
└── instance/               # (gitignored) DB e PDF generati
```

## Dati di test

Per popolare il database con dati di test:

```bash
python seed_preventivi.py
```

Crea 20 preventivi storici distribuiti tra 8 clienti di test, con lavorazioni e ricambi realistici.

## Workflow preventivo

1. **Bozza** - Creazione e modifica libera
2. **Inviato** - Preventivo inviato via email al cliente (non modificabile)
3. **Da fatturare** - Preventivo approvato dal cliente, pronto per fatturazione

## Licenza

Uso interno - CPC S.R.L., Viterbo
