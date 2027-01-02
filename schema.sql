CREATE TABLE IF NOT EXISTS ricerche (id INTEGER PRIMARY KEY, comune TEXT NOT NULL, provincia TEXT, localita TEXT, numero_relazione TEXT, anno_relazione INTEGER, stato TEXT NOT NULL DEFAULT 'aperta' CHECK (stato IN ('aperta','chiusa')), creata_il TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, chiusa_il TEXT, CHECK (stato = 'aperta' OR numero_relazione IS NOT NULL));
CREATE TABLE IF NOT EXISTS turni (id INTEGER PRIMARY KEY, ricerca_id INTEGER NOT NULL REFERENCES ricerche(id), turno_tas TEXT, inizio TEXT NOT NULL, fine TEXT, telefono_pca TEXT, canale_uhf TEXT, canale_vhf TEXT, turno_servizio TEXT, funzionario TEXT, capo_turno TEXT, operatori_tas2 TEXT);
CREATE TABLE IF NOT EXISTS risposte_modulo (id TEXT PRIMARY KEY, registrata_il TEXT, tipo TEXT NOT NULL, nominativo TEXT, originale TEXT NOT NULL, stato TEXT NOT NULL CHECK (stato IN ('ok','da_controllare','risolta')), motivi TEXT, ricevuta_il TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP);
CREATE TABLE IF NOT EXISTS voci_modulo (tipo TEXT NOT NULL CHECK (tipo IN ('ente','spec')), testo TEXT NOT NULL, voce TEXT NOT NULL, PRIMARY KEY (tipo, testo));
CREATE TABLE IF NOT EXISTS presenze (id TEXT PRIMARY KEY, ricerca_id INTEGER REFERENCES ricerche(id), nominativo TEXT NOT NULL, grado TEXT, ente TEXT, specializzazione TEXT, provenienza TEXT, cellulare TEXT, arrivo TEXT, partenza TEXT, origine TEXT NOT NULL DEFAULT 'modulo', risposta_arrivo TEXT UNIQUE, risposta_partenza TEXT UNIQUE, da_controllare INTEGER NOT NULL DEFAULT 0, motivi TEXT);
CREATE INDEX IF NOT EXISTS idx_presenze_ricerca ON presenze (ricerca_id);
ALTER TABLE presenze ADD COLUMN scartata INTEGER NOT NULL DEFAULT 0;
CREATE TABLE IF NOT EXISTS utenti (id INTEGER PRIMARY KEY, nome TEXT NOT NULL UNIQUE, hash TEXT NOT NULL, ruolo TEXT NOT NULL CHECK (ruolo IN ('operatore','admin')), attivo INTEGER NOT NULL DEFAULT 1, falliti INTEGER NOT NULL DEFAULT 0, bloccato_fino INTEGER NOT NULL DEFAULT 0);
CREATE TABLE IF NOT EXISTS modifiche (id INTEGER PRIMARY KEY, quando TEXT NOT NULL, utente TEXT NOT NULL, azione TEXT NOT NULL, riferimento TEXT, dettagli TEXT);
CREATE TABLE IF NOT EXISTS squadre (id INTEGER PRIMARY KEY, ricerca_id INTEGER NOT NULL REFERENCES ricerche(id), turno_id INTEGER NOT NULL REFERENCES turni(id), progressivo INTEGER NOT NULL, tipo TEXT NOT NULL, numero TEXT, missione TEXT, uscita TEXT, inizio_battuta TEXT, termine_battuta TEXT, rientro TEXT, esito TEXT CHECK (esito IN ('battuta','non battuta')), note TEXT, UNIQUE (ricerca_id, progressivo));
CREATE TABLE IF NOT EXISTS squadra_componenti (squadra_id INTEGER NOT NULL REFERENCES squadre(id), presenza_id TEXT NOT NULL REFERENCES presenze(id), posizione INTEGER NOT NULL, gps TEXT, radio TEXT, PRIMARY KEY (squadra_id, presenza_id));
CREATE INDEX IF NOT EXISTS idx_componenti_presenza ON squadra_componenti (presenza_id);
CREATE TABLE IF NOT EXISTS missioni (id INTEGER PRIMARY KEY, ricerca_id INTEGER NOT NULL REFERENCES ricerche(id), tipo TEXT NOT NULL CHECK (tipo IN ('Z','L','P')), numero INTEGER NOT NULL, UNIQUE (ricerca_id, tipo, numero));
ALTER TABLE squadre ADD COLUMN missione_id INTEGER REFERENCES missioni(id);
CREATE UNIQUE INDEX IF NOT EXISTS idx_squadra_unica ON squadre (ricerca_id, tipo, numero);
ALTER TABLE ricerche ADD COLUMN coordinate TEXT;
-- prova: 0 per le ricerche vere, altrimenti il numero della simulazione
ALTER TABLE ricerche ADD COLUMN prova INTEGER NOT NULL DEFAULT 0;
CREATE TABLE IF NOT EXISTS simulazioni (id INTEGER PRIMARY KEY AUTOINCREMENT, creata_il TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS arrivi_prova (id INTEGER PRIMARY KEY, simulazione_id INTEGER NOT NULL REFERENCES simulazioni(id), quando TEXT NOT NULL, nominativo TEXT NOT NULL, grado TEXT, ente TEXT, specializzazione TEXT, provenienza TEXT, cellulare TEXT, motivi TEXT);
ALTER TABLE presenze ADD COLUMN simulazione_id INTEGER REFERENCES simulazioni(id);
ALTER TABLE ricerche ADD COLUMN motivo TEXT;
ALTER TABLE ricerche ADD COLUMN codice INTEGER;
ALTER TABLE ricerche ADD COLUMN ritrovata_il TEXT;
ALTER TABLE ricerche ADD COLUMN ritrovata_dove TEXT;
ALTER TABLE ricerche ADD COLUMN ritrovata_squadra INTEGER REFERENCES squadre(id);
ALTER TABLE ricerche ADD COLUMN ritrovata_altri TEXT;
ALTER TABLE ricerche ADD COLUMN note_chiusura TEXT;
CREATE TABLE IF NOT EXISTS cronologico (id INTEGER PRIMARY KEY, ricerca_id INTEGER NOT NULL REFERENCES ricerche(id), quando TEXT NOT NULL, chi TEXT NOT NULL, come TEXT CHECK (come IN ('P','T','R')), evento TEXT NOT NULL, coordinate1 TEXT, coordinate2 TEXT, annullata INTEGER NOT NULL DEFAULT 0, inserita_da TEXT NOT NULL, inserita_il TEXT NOT NULL);
CREATE INDEX IF NOT EXISTS idx_cronologico ON cronologico (ricerca_id, quando);
-- Storico: una riga per ogni chiusura. I campi in "ricerche" sono quelli dell'ultima.
CREATE TABLE IF NOT EXISTS chiusure (id INTEGER PRIMARY KEY, ricerca_id INTEGER NOT NULL REFERENCES ricerche(id), chiusa_il TEXT NOT NULL, chiusa_da TEXT, motivo TEXT, codice INTEGER, ritrovata_il TEXT, ritrovata_dove TEXT, squadra TEXT, ritrovata_altri TEXT, note_chiusura TEXT, riaperta_il TEXT, riaperta_da TEXT, motivo_riapertura TEXT);
CREATE INDEX IF NOT EXISTS idx_chiusure ON chiusure (ricerca_id);
CREATE TABLE IF NOT EXISTS operatori_tas (id INTEGER PRIMARY KEY, nome TEXT NOT NULL UNIQUE);
-- origine: vuota per gli eventi scritti a mano, altrimenti da dove nasce la riga (es. squadra:12:uscita)
ALTER TABLE cronologico ADD COLUMN origine TEXT;
CREATE UNIQUE INDEX IF NOT EXISTS idx_cronologico_origine ON cronologico (ricerca_id, origine);
CREATE TABLE IF NOT EXISTS telefoni_pca (id INTEGER PRIMARY KEY, nome TEXT NOT NULL UNIQUE, numero TEXT NOT NULL);
CREATE UNIQUE INDEX IF NOT EXISTS idx_missione_numero ON missioni (ricerca_id, numero);
CREATE TABLE IF NOT EXISTS impostazioni (chiave TEXT PRIMARY KEY, valore TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS telegram_invii (id INTEGER PRIMARY KEY, ricerca_id INTEGER NOT NULL REFERENCES ricerche(id), quando TEXT NOT NULL, utente TEXT NOT NULL, operatore TEXT NOT NULL, testo TEXT NOT NULL, consegna TEXT NOT NULL CHECK (consegna IN ('inviato','a mano')), mappa TEXT);
ALTER TABLE cronologico ADD COLUMN importante INTEGER NOT NULL DEFAULT 0;
CREATE TABLE IF NOT EXISTS localizzazioni (chat_id INTEGER PRIMARY KEY, telefono TEXT NOT NULL, abbinato TEXT, lat REAL, lon REAL, precisione REAL, aggiornata TEXT, in_diretta INTEGER NOT NULL DEFAULT 0, avvisato INTEGER NOT NULL DEFAULT 0);
ALTER TABLE localizzazioni ADD COLUMN stato TEXT;
-- Un punto al minuto per persona (minuto = secondi Unix / 60).
CREATE TABLE IF NOT EXISTS tracce (ricerca_id INTEGER NOT NULL, presenza_id TEXT NOT NULL, minuto INTEGER NOT NULL, lat REAL NOT NULL, lon REAL NOT NULL, PRIMARY KEY (ricerca_id, presenza_id, minuto));
CREATE TABLE IF NOT EXISTS segnalazioni (id INTEGER PRIMARY KEY, ricerca_id INTEGER NOT NULL, presenza_id TEXT NOT NULL, nominativo TEXT NOT NULL, squadra TEXT, tipo TEXT NOT NULL CHECK (tipo IN ('SOS','Reperto','Punto di interesse')), quando TEXT NOT NULL, lat REAL, lon REAL, testo TEXT, foto TEXT, presa_da TEXT, presa_il TEXT);
-- Diario tecnico del bot delle posizioni.
CREATE TABLE IF NOT EXISTS bot_eventi (id INTEGER PRIMARY KEY, quando TEXT NOT NULL, chat_id INTEGER NOT NULL, cosa TEXT NOT NULL, stato TEXT, errore TEXT);

-- Nominativi sempre in maiuscolo, anche quando arrivano dal modulo Google.
CREATE TRIGGER IF NOT EXISTS presenze_maiuscole AFTER INSERT ON presenze BEGIN
  UPDATE presenze SET nominativo = upper(nominativo), grado = upper(grado), provenienza = upper(provenienza) WHERE id = NEW.id;
END;

-- Chi arriva dal modulo come Vigile del Fuoco senza una specialita' precisa conta come Unita' SAR.
-- Gli inserimenti a mano e le correzioni degli operatori restano come sono.
CREATE TRIGGER IF NOT EXISTS presenze_vvf_generico AFTER INSERT ON presenze
  WHEN NEW.origine = 'modulo' AND NEW.ente = 'Vigili del Fuoco' AND NEW.specializzazione IN ('ALTRI', 'Non indicata') BEGIN
  UPDATE presenze SET specializzazione = 'Unità SAR' WHERE id = NEW.id;
END;

-- Ultimo punto noto e punto di ultimo avvistamento della persona cercata.
ALTER TABLE ricerche ADD COLUMN upn TEXT;
ALTER TABLE ricerche ADD COLUMN pua TEXT;

-- Ultimo messaggio ricevuto dalla chat: serve a nascondere i numeri non piu' attivi.
ALTER TABLE localizzazioni ADD COLUMN vista TEXT;

-- Posizione dell'Unita' di Comando Locale.
ALTER TABLE ricerche ADD COLUMN ucl TEXT;

-- Utente visualizzatore: vede solo il quadro della situazione, qualunque sia il ruolo.
ALTER TABLE utenti ADD COLUMN sola_lettura INTEGER NOT NULL DEFAULT 0;

-- Operatori TAS 2 del turno che stanno al gestionale e a Global Mapper: uno per postazione, puo' essere lo stesso.
ALTER TABLE turni ADD COLUMN op_gestionale TEXT;
ALTER TABLE turni ADD COLUMN op_global TEXT;
-- PC che possono scrivere in una ricerca vera: uno al gestionale e uno a Global. Il nuovo turno parte con i posti liberi.
CREATE TABLE IF NOT EXISTS postazioni (turno_id INTEGER NOT NULL REFERENCES turni(id), posto TEXT NOT NULL CHECK (posto IN ('op_gestionale','op_global')), pc TEXT NOT NULL, dal TEXT NOT NULL, PRIMARY KEY (turno_id, posto), UNIQUE (turno_id, pc));
