"""
Seed script per popolare il DB con preventivi storici di test.
Crea preventivi distribuiti tra i clienti esistenti, con date
distribuite negli ultimi 12 mesi, negli stati 'inviato' e 'da_fatturare'.

Uso: python seed_preventivi.py
"""
import sqlite3
import json
import os
import random
from datetime import datetime, timedelta

DB_PATH = os.path.join(os.path.dirname(__file__), 'instance', 'cpc.db')

TARIFFE = {
    'sostituzione': 20,
    'riparazione': 30,
    'verniciatura': 25,
    'sabbiatura': 15,
}
PERC_SMALTIMENTO = 4
MAX_SMALTIMENTO = 60
ALIQUOTA_IVA = 22

# Veicoli realistici per una carrozzeria
VEICOLI = [
    ('Fiat Panda 1.2', 'FT 123 AB'),
    ('Fiat 500 1.0 Hybrid', 'FT 456 CD'),
    ('Volkswagen Golf 8', 'VW 789 EF'),
    ('Renault Clio 5', 'RN 012 GH'),
    ('Ford Fiesta 1.5', 'FD 345 IJ'),
    ('Toyota Yaris Cross', 'TY 678 KL'),
    ('Peugeot 208', 'PG 901 MN'),
    ('Audi A3 Sportback', 'AU 234 OP'),
    ('BMW Serie 1', 'BM 567 QR'),
    ('Mercedes Classe A', 'MB 890 ST'),
    ('Opel Corsa-e', 'OP 111 UV'),
    ('Citroen C3', 'CT 222 WX'),
    ('Dacia Sandero', 'DC 333 YZ'),
    ('Hyundai i20', 'HY 444 AB'),
    ('Skoda Fabia', 'SK 555 CD'),
    ('Jeep Renegade', 'JP 666 EF'),
    ('Fiat Tipo SW', 'FT 777 GH'),
    ('Nissan Qashqai', 'NS 888 IJ'),
    ('Alfa Romeo Giulietta', 'AR 999 KL'),
    ('IVECO Daily 35S14', 'IV 100 MN'),
    ('Fiat Ducato', 'FT 200 OP'),
    ('Ford Transit', 'FD 300 QR'),
]

# Lavorazioni tipiche di carrozzeria
LAVORAZIONI_TEMPLATES = [
    {
        'desc': 'Raddrizzatura parafango anteriore sx',
        'ops': [('riparazione', 2, 0), ('verniciatura', 1, 30)],
    },
    {
        'desc': 'Riparazione portiera posteriore dx',
        'ops': [('riparazione', 1, 30), ('verniciatura', 2, 0)],
    },
    {
        'desc': 'Sostituzione paraurti anteriore',
        'ops': [('sostituzione', 1, 0)],
    },
    {
        'desc': 'Verniciatura cofano motore',
        'ops': [('verniciatura', 3, 0)],
    },
    {
        'desc': 'Riparazione fiancata laterale dx',
        'ops': [('riparazione', 3, 0), ('verniciatura', 2, 30)],
    },
    {
        'desc': 'Sabbiatura e verniciatura sottoscocca',
        'ops': [('sabbiatura', 2, 0), ('verniciatura', 1, 30)],
    },
    {
        'desc': 'Raddrizzatura portellone posteriore',
        'ops': [('riparazione', 1, 30)],
    },
    {
        'desc': 'Sostituzione parafango posteriore dx',
        'ops': [('sostituzione', 0, 45), ('verniciatura', 1, 30)],
    },
    {
        'desc': 'Lucidatura e ripristino carrozzeria',
        'ops': [('verniciatura', 4, 0)],
    },
    {
        'desc': 'Riparazione ammaccatura tetto',
        'ops': [('riparazione', 2, 30), ('verniciatura', 1, 0)],
    },
    {
        'desc': 'Sostituzione specchietto retrovisore sx',
        'ops': [('sostituzione', 0, 30)],
    },
    {
        'desc': 'Verniciatura portiera anteriore sx',
        'ops': [('verniciatura', 2, 0)],
    },
    {
        'desc': 'Riparazione graffi profondi fiancata sx',
        'ops': [('riparazione', 1, 0), ('verniciatura', 1, 30)],
    },
    {
        'desc': 'Sostituzione paraurti posteriore',
        'ops': [('sostituzione', 1, 15)],
    },
    {
        'desc': 'Sabbiatura ruggine passaruota',
        'ops': [('sabbiatura', 1, 30), ('verniciatura', 1, 0)],
    },
    {
        'desc': 'Ripristino verniciatura integrale',
        'ops': [('sabbiatura', 3, 0), ('verniciatura', 8, 0)],
    },
    {
        'desc': 'Riparazione danno grandine',
        'ops': [('riparazione', 4, 0)],
    },
    {
        'desc': 'Sostituzione e verniciatura cofano',
        'ops': [('sostituzione', 0, 45), ('verniciatura', 2, 30)],
    },
]

# Ricambi tipici
RICAMBI_TEMPLATES = [
    {'desc': 'Paraurti anteriore originale', 'tipo': 'ricambio', 'costo': 280, 'nuovo': True},
    {'desc': 'Paraurti posteriore originale', 'tipo': 'ricambio', 'costo': 320, 'nuovo': True},
    {'desc': 'Parafango anteriore sx', 'tipo': 'ricambio', 'costo': 180, 'nuovo': True},
    {'desc': 'Parafango posteriore dx', 'tipo': 'ricambio', 'costo': 195, 'nuovo': True},
    {'desc': 'Specchietto retrovisore sx', 'tipo': 'ricambio', 'costo': 120, 'nuovo': True},
    {'desc': 'Specchietto retrovisore dx', 'tipo': 'ricambio', 'costo': 120, 'nuovo': True},
    {'desc': 'Faro anteriore sx', 'tipo': 'ricambio', 'costo': 250, 'nuovo': True},
    {'desc': 'Fanale posteriore dx', 'tipo': 'ricambio', 'costo': 150, 'nuovo': True},
    {'desc': 'Cofano motore', 'tipo': 'ricambio', 'costo': 450, 'nuovo': False},
    {'desc': 'Portiera anteriore sx', 'tipo': 'ricambio', 'costo': 380, 'nuovo': False},
    {'desc': 'Portellone posteriore', 'tipo': 'ricambio', 'costo': 520, 'nuovo': False},
    {'desc': 'Griglia radiatore', 'tipo': 'ricambio', 'costo': 85, 'nuovo': True},
    {'desc': 'Modanatura laterale', 'tipo': 'ricambio', 'costo': 65, 'nuovo': True},
    {'desc': 'Vernice metallizzata 2K', 'tipo': 'materiale', 'costo': 45, 'nuovo': True},
    {'desc': 'Fondo antiruggine epossidico', 'tipo': 'materiale', 'costo': 28, 'nuovo': True},
    {'desc': 'Stucco poliestere bicomponente', 'tipo': 'materiale', 'costo': 18, 'nuovo': True},
    {'desc': 'Trasparente lucido 2K', 'tipo': 'materiale', 'costo': 35, 'nuovo': True},
    {'desc': 'Carta abrasiva kit (varie grane)', 'tipo': 'materiale', 'costo': 12, 'nuovo': True},
    {'desc': 'Nastro mascheratura professionale', 'tipo': 'materiale', 'costo': 8, 'nuovo': True},
    {'desc': 'Diluente per verniciatura', 'tipo': 'materiale', 'costo': 15, 'nuovo': True},
    {'desc': 'Colla strutturale per plastiche', 'tipo': 'materiale', 'costo': 22, 'nuovo': True},
]

TIPO_LABELS = {
    'sostituzione': 'Sostituzione',
    'riparazione': 'Riparazione',
    'verniciatura': 'Verniciatura',
    'sabbiatura': 'Sabbiatura',
}


def r2(n):
    return round(n * 100) / 100


def build_lavorazione(template):
    """Costruisce un record lavorazione dal template."""
    operazioni = []
    totale = 0
    for tipo, ore, minuti in template['ops']:
        tariffa = TARIFFE[tipo]
        importo = r2((ore * 60 + minuti) * (tariffa / 60))
        totale += importo
        operazioni.append({
            'tipo': tipo,
            'tipoLabel': TIPO_LABELS[tipo],
            'ore': str(ore),
            'min': str(minuti),
            'importo': importo,
        })
    totale = r2(totale)
    return {'desc': template['desc'], 'operazioni': operazioni, 'totale': totale}


def build_ricambio(template, sconto=0):
    """Costruisce un record ricambio dal template."""
    qta = random.choice([1, 1, 1, 2])
    importo = r2(qta * template['costo'] * (1 - sconto / 100))
    return {
        'qta': str(qta),
        'desc': template['desc'],
        'tipoLabel': 'Ricambio' if template['tipo'] == 'ricambio' else 'Materiale di consumo',
        'nuovoUsato': 'Nuovo' if template['nuovo'] else 'Usato',
        'costo': template['costo'],
        'sconto': sconto,
        'importo': importo,
    }


def calc_totals(lavorazioni, ricambi):
    """Calcola tutti i totali come fa l'applicazione."""
    tot_lav = r2(sum(l['totale'] for l in lavorazioni))
    tot_ric = r2(sum(r['importo'] for r in ricambi if r['tipoLabel'] == 'Ricambio'))
    tot_mat = r2(sum(r['importo'] for r in ricambi if r['tipoLabel'] == 'Materiale di consumo'))

    imponibile = r2(tot_lav + tot_ric + tot_mat)
    smaltimento = r2(imponibile * PERC_SMALTIMENTO / 100)
    smaltimento = min(smaltimento, MAX_SMALTIMENTO)
    iva = r2((imponibile + smaltimento) * ALIQUOTA_IVA / 100)
    totale = r2(imponibile + smaltimento + iva)

    return {
        'tot_lavorazioni': tot_lav,
        'tot_ricambi': tot_ric,
        'tot_materiali': tot_mat,
        'imponibile': imponibile,
        'smaltimento': smaltimento,
        'iva': iva,
        'totale': totale,
    }


def generate_preventivi(clienti_ids, count=20):
    """Genera una lista di preventivi storici."""
    preventivi = []
    now = datetime.now()

    for i in range(count):
        # Data distribuita negli ultimi 12 mesi
        days_ago = random.randint(5, 365)
        data_prev = now - timedelta(days=days_ago)
        data_str = data_prev.strftime('%Y-%m-%d')
        created_at = data_prev.strftime('%Y-%m-%d %H:%M:%S')

        # Email inviata qualche ora/giorno dopo la creazione
        delta_invio = timedelta(hours=random.randint(1, 72))
        email_inviata_at = (data_prev + delta_invio).strftime('%Y-%m-%d %H:%M:%S')

        # Cliente casuale
        cliente_id = random.choice(clienti_ids)

        # Veicolo casuale
        tipo_mezzo, targa = random.choice(VEICOLI)

        # 1-3 lavorazioni
        num_lav = random.randint(1, 3)
        lav_templates = random.sample(LAVORAZIONI_TEMPLATES, min(num_lav, len(LAVORAZIONI_TEMPLATES)))
        lavorazioni = [build_lavorazione(t) for t in lav_templates]

        # 0-4 ricambi/materiali
        num_ric = random.randint(0, 4)
        ric_templates = random.sample(RICAMBI_TEMPLATES, min(num_ric, len(RICAMBI_TEMPLATES)))
        sconto = random.choice([0, 0, 0, 5, 10])
        ricambi = [build_ricambio(t, sconto) for t in ric_templates]

        totals = calc_totals(lavorazioni, ricambi)

        # Stato: ~60% da_fatturare, ~40% inviato
        if random.random() < 0.6:
            stato = 'da_fatturare'
            delta_approvazione = timedelta(days=random.randint(1, 14))
            email_admin_at = (data_prev + delta_invio + delta_approvazione).strftime('%Y-%m-%d %H:%M:%S')
        else:
            stato = 'inviato'
            email_admin_at = None

        preventivi.append({
            'data': data_str,
            'cliente_id': cliente_id,
            'tipo_mezzo': tipo_mezzo,
            'targa_telaio': targa,
            'lavorazioni': json.dumps(lavorazioni),
            'ricambi': json.dumps(ricambi),
            'tariffe_json': json.dumps(TARIFFE),
            'stato': stato,
            'email_cliente_inviata_at': email_inviata_at,
            'email_admin_inviata_at': email_admin_at,
            'created_at': created_at,
            'updated_at': email_admin_at or email_inviata_at,
            **totals,
        })

    # Ordina per data crescente
    preventivi.sort(key=lambda p: p['data'])
    return preventivi


def seed():
    if not os.path.exists(DB_PATH):
        print(f'Database non trovato: {DB_PATH}')
        return

    conn = sqlite3.connect(DB_PATH)
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA foreign_keys=ON")

    try:
        # Prendi gli ID dei clienti esistenti
        clienti = conn.execute("SELECT id FROM clienti").fetchall()
        if not clienti:
            print('Nessun cliente trovato nel DB. Crea prima i clienti.')
            return

        clienti_ids = [c['id'] for c in clienti]
        print(f'Trovati {len(clienti_ids)} clienti: {clienti_ids}')

        # Controlla il numero massimo corrente
        row = conn.execute("SELECT COALESCE(MAX(numero), 0) as max_num FROM preventivi").fetchone()
        next_num = row['max_num'] + 1
        print(f'Prossimo numero preventivo: {next_num}')

        # Genera preventivi
        preventivi = generate_preventivi(clienti_ids, count=20)

        # Inserisci nel DB
        for i, p in enumerate(preventivi):
            numero = next_num + i
            conn.execute(
                """INSERT INTO preventivi
                   (numero, data, cliente_id, tipo_mezzo, targa_telaio,
                    lavorazioni, ricambi,
                    tot_lavorazioni, tot_ricambi, tot_materiali,
                    imponibile, smaltimento, iva, totale,
                    tariffe_json, stato,
                    email_cliente_inviata_at, email_admin_inviata_at,
                    created_at, updated_at)
                   VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)""",
                (
                    numero,
                    p['data'],
                    p['cliente_id'],
                    p['tipo_mezzo'],
                    p['targa_telaio'],
                    p['lavorazioni'],
                    p['ricambi'],
                    p['tot_lavorazioni'],
                    p['tot_ricambi'],
                    p['tot_materiali'],
                    p['imponibile'],
                    p['smaltimento'],
                    p['iva'],
                    p['totale'],
                    p['tariffe_json'],
                    p['stato'],
                    p['email_cliente_inviata_at'],
                    p['email_admin_inviata_at'],
                    p['created_at'],
                    p['updated_at'],
                )
            )

        conn.commit()

        # Report
        count_inviato = sum(1 for p in preventivi if p['stato'] == 'inviato')
        count_fatturare = sum(1 for p in preventivi if p['stato'] == 'da_fatturare')
        print(f'\nInseriti {len(preventivi)} preventivi storici:')
        print(f'  - {count_inviato} in stato "inviato"')
        print(f'  - {count_fatturare} in stato "da_fatturare"')
        print(f'  - Numeri da {next_num} a {next_num + len(preventivi) - 1}')

        # Mostra riepilogo
        rows = conn.execute(
            """SELECT p.numero, p.data, p.stato, p.totale, c.ragione_sociale
               FROM preventivi p
               LEFT JOIN clienti c ON c.id = p.cliente_id
               ORDER BY p.numero"""
        ).fetchall()
        print(f'\nRiepilogo tutti i preventivi ({len(rows)} totali):')
        print(f'{"N.":<6} {"Data":<12} {"Stato":<15} {"Totale":>10}  {"Cliente"}')
        print('-' * 75)
        for r in rows:
            print(f'{r["numero"]:<6} {r["data"]:<12} {r["stato"]:<15} {r["totale"]:>10.2f}  {r["ragione_sociale"] or "-"}')

    finally:
        conn.close()


if __name__ == '__main__':
    seed()
