# CLAUDE.md

## Progetto

Applicazione Flask per gestione preventivi carrozzeria (CPC S.R.L.). Single-user, no autenticazione.

## Comandi

```bash
# Avvio server sviluppo
python app.py                  # Porta 5050, debug mode

# Seed dati di test
python seed_preventivi.py      # Aggiunge 20 preventivi storici

# Installazione dipendenze
pip install -r requirements.txt
```

## Architettura

- **Backend**: Flask 3.1, SQLite3 (WAL mode, foreign keys ON)
- **Frontend**: JavaScript vanilla, no framework, no build step
- **Database**: `instance/cpc.db` (gitignored), creato automaticamente al primo avvio
- **PDF**: generati client-side con jsPDF, salvati in `instance/pdf/`

## Schema database

3 tabelle: `clienti`, `preventivi`, `impostazioni`.

- `preventivi.lavorazioni` e `preventivi.ricambi` sono JSON stringificati
- `preventivi.stato`: `'bozza'` -> `'inviato'` -> `'da_fatturare'`
- Solo i preventivi in stato `'bozza'` possono essere modificati o eliminati
- `preventivi.tariffe_json`: snapshot delle tariffe al momento della creazione

## Formato JSON lavorazioni

```json
[{
  "desc": "Raddrizzatura parafango",
  "operazioni": [
    { "tipo": "riparazione", "tipoLabel": "Riparazione", "ore": "2", "min": "0", "importo": 60.0 }
  ],
  "totale": 60.0
}]
```

## Formato JSON ricambi

```json
[{
  "qta": "1", "desc": "Paraurti anteriore", "tipoLabel": "Ricambio",
  "nuovoUsato": "Nuovo", "costo": 280, "sconto": 0, "importo": 280.0
}]
```

## Calcolo totali

```
imponibile = tot_lavorazioni + tot_ricambi + tot_materiali
smaltimento = min(imponibile * perc_smaltimento / 100, max_smaltimento)
iva = (imponibile + smaltimento) * aliquota_iva / 100
totale = imponibile + smaltimento + iva
```

## Convenzioni

- API REST sotto `/api/` (JSON)
- Pagine HTML servite da `routes/pages.py`
- Nessun ORM: query SQL dirette con `sqlite3`
- Tutti i valori monetari sono `REAL` arrotondati a 2 decimali
- Date in formato ISO `YYYY-MM-DD`
- Lingua interfaccia: italiano
