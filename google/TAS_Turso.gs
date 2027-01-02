/**
 * GESTIONALE TAS - dal modulo Google al database Turso
 *
 * Proprieta' dello script da impostare (Impostazioni progetto > Proprieta' script):
 *   TURSO_URL     es. libsql://nome-database-utente.turso.io
 *   TURSO_TOKEN   token con permesso di lettura e scrittura
 *
 * Funzioni da eseguire, nell'ordine:
 *   TAS_1_preparaDatabase   crea le tabelle (ripeterla non cancella nulla)
 *   TAS_2_sincronizza       invia a Turso le risposte che mancano
 *   TAS_3_verifica          mostra nel registro cosa e' arrivato
 *   TAS_4_attivaAutomatico  da qui in poi ogni invio del modulo parte da solo
 *
 * Lo script legge il foglio e non lo modifica mai.
 */

var TAS_FOGLIO = 'Risposte del modulo 1';

// Posizione delle colonne nel foglio (A = 0). Si usa la posizione e non il
// titolo perche' "COGNOME e Nome" compare due volte.
var TAS_COL = {
  registrata: 0, tipo: 1, nome: 2, ente: 3, spec: 4, provenienza: 5,
  telefono: 6, grado: 7, arrivo: 8, consenso: 9, nomePartenza: 10, partenza: 11
};

var TAS_TABELLE = [
  "CREATE TABLE IF NOT EXISTS ricerche (" +
  " id INTEGER PRIMARY KEY," +
  " comune TEXT NOT NULL, provincia TEXT, localita TEXT," +
  " numero_relazione TEXT, anno_relazione INTEGER," +
  " stato TEXT NOT NULL DEFAULT 'aperta' CHECK (stato IN ('aperta','chiusa'))," +
  " creata_il TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, chiusa_il TEXT," +
  " CHECK (stato = 'aperta' OR numero_relazione IS NOT NULL))",

  "CREATE TABLE IF NOT EXISTS turni (" +
  " id INTEGER PRIMARY KEY," +
  " ricerca_id INTEGER NOT NULL REFERENCES ricerche(id)," +
  " turno_tas TEXT, inizio TEXT NOT NULL, fine TEXT," +
  " telefono_pca TEXT, canale_uhf TEXT, canale_vhf TEXT," +
  " turno_servizio TEXT, funzionario TEXT, capo_turno TEXT, operatori_tas2 TEXT)",

  // Copia fedele di ogni risposta: non si corregge mai.
  "CREATE TABLE IF NOT EXISTS risposte_modulo (" +
  " id TEXT PRIMARY KEY, registrata_il TEXT, tipo TEXT NOT NULL," +
  " nominativo TEXT, originale TEXT NOT NULL," +
  " stato TEXT NOT NULL CHECK (stato IN ('ok','da_controllare','risolta'))," +
  " motivi TEXT, ricevuta_il TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP)",

  // Elenco soccorritori. ricerca_id vuoto = in attesa di assegnazione.
  "CREATE TABLE IF NOT EXISTS presenze (" +
  " id TEXT PRIMARY KEY," +
  " ricerca_id INTEGER REFERENCES ricerche(id)," +
  " nominativo TEXT NOT NULL, grado TEXT, ente TEXT, specializzazione TEXT," +
  " provenienza TEXT, cellulare TEXT, arrivo TEXT, partenza TEXT," +
  " origine TEXT NOT NULL DEFAULT 'modulo'," +
  " risposta_arrivo TEXT UNIQUE, risposta_partenza TEXT UNIQUE," +
  " da_controllare INTEGER NOT NULL DEFAULT 0, motivi TEXT)",

  "CREATE INDEX IF NOT EXISTS idx_presenze_ricerca ON presenze (ricerca_id)",

  // Traduzione dalle voci del modulo a quelle del gestionale.
  "CREATE TABLE IF NOT EXISTS voci_modulo (" +
  " tipo TEXT NOT NULL CHECK (tipo IN ('ente','spec'))," +
  " testo TEXT NOT NULL, voce TEXT NOT NULL, PRIMARY KEY (tipo, testo))"
];

var TAS_ENTI = ['ALTRI', 'Civili', 'Capitaneria di Porto', 'Comunità Montana', 'Esercito',
  'Guardia di Finanza', '118', 'Polizia Provinciale', 'Vigili Urbani', 'SMOM', 'Croce Rossa',
  'Soccorso Alpino', 'Volontari', 'Protezione Civile', 'Polizia di Stato', 'CC Forestali',
  'Carabinieri', 'Vigili del Fuoco'];

var TAS_SPEC = ['ALTRI', 'DTS / ROS', 'TLC', 'SA', 'SAF', 'Portuali', 'SAPR', 'TAS 2', 'TAS 1',
  'Fluviali', 'Fluviali VVF', 'Elicottero', 'Elicottero VVF', 'Sommozzatori', 'Sommozzatori VVF',
  'Cinofili', 'Cinofili VVF', 'Unità SAR', 'GOS', 'RECS', 'AIB', 'Soccorso Neve',
  'Mobile SAR'];

var TAS_TRADUZIONI = [
  ['ente', 'Altro', 'ALTRI'],
  ['ente', 'Associazione di PC', 'Protezione Civile'],
  ['ente', 'Soccorritore Volontario', 'Volontari'],
  ['ente', 'C.N.S.A.S.', 'Soccorso Alpino'],
  ['spec', 'Altro', 'ALTRI'],
  // Campo lasciato vuoto: non e' un'anomalia.
  ['spec', '', 'Non indicata'],
  ['spec', 'S.A.P.R. VV.F.', 'SAPR'],
  ['spec', 'SAPR/UAS Altro ente', 'SAPR'],
  ['spec', 'SAF VV.F.', 'SAF'],
  ['spec', 'Cinofilo altro ente', 'Cinofili'],
  ['spec', 'Unità SAR (soccorritore generico)', 'Unità SAR'],
  ['spec', 'Unità VV.F. (generico)', 'Unità SAR'],
  ['spec', 'Cinofilo VV.F.', 'Cinofili VVF'],
  ['spec', 'Fluviale VV.F.', 'Fluviali VVF'],
  ['spec', 'SA VV.F.', 'SA'],
  ['spec', 'TAS 2 VV.F.', 'TAS 2'],
  ['spec', 'DTS/DOS VV.F.', 'DTS / ROS'],
  ['spec', 'Drago VV.F.', 'Elicottero VVF'],
  ['spec', 'Sommozzatore VV.F.', 'Sommozzatori VVF'],
  ['spec', 'Elicottero altro ente', 'Elicottero'],
  ['spec', 'Fluviale altra organizzazione', 'Fluviali'],
  ['spec', 'Sommozzatore Altra organizzazione', 'Sommozzatori'],
  ['spec', 'TLC VV.F.', 'TLC'],
  ['spec', 'RECS VV.F.', 'RECS'],
  ['spec', 'AIB VV.F.', 'AIB'],
  ['spec', 'GOS VV.F.', 'GOS'],
  ['spec', 'Soccorso Neve VV.F.', 'Soccorso Neve'],
  ['spec', 'Mobile SAR VV.F.', 'Mobile SAR']
];

/* ---------- Funzioni da eseguire ---------- */

function TAS_1_preparaDatabase() {
  var comandi = TAS_TABELLE.map(function (sql) { return { sql: sql, args: [] }; });
  var voci = TAS_ENTI.map(function (v) { return ['ente', v, v]; })
    .concat(TAS_SPEC.map(function (v) { return ['spec', v, v]; }))
    .concat(TAS_TRADUZIONI);
  voci.forEach(function (v) {
    comandi.push({
      sql: 'INSERT OR IGNORE INTO voci_modulo (tipo, testo, voce) VALUES (?, ?, ?)',
      args: [v[0], TAS_chiaveVoce(v[1]), v[2]]
    });
  });
  TAS_scrivi(comandi);
  Logger.log('Database pronto.');
}

function TAS_2_sincronizza() {
  var lock = LockService.getScriptLock();
  lock.waitLock(30000);
  try {
    var righe = TAS_leggiFoglio();
    var gia = {};
    TAS_leggi('SELECT id FROM risposte_modulo').forEach(function (r) { gia[r.id] = true; });
    var nuove = righe.filter(function (r) { return !gia[r.id]; });
    if (!nuove.length) { Logger.log('Nessuna risposta nuova.'); return; }

    var voci = { ente: {}, spec: {} };
    TAS_leggi('SELECT tipo, testo, voce FROM voci_modulo').forEach(function (v) {
      voci[v.tipo][v.testo] = v.voce;
    });
    // Solo presenze ancora aperte, non appartenenti a ricerche chiuse.
    var aperte = TAS_leggi(
      "SELECT p.id, p.nominativo, p.cellulare, p.arrivo FROM presenze p " +
      "LEFT JOIN ricerche r ON r.id = p.ricerca_id " +
      "WHERE p.partenza IS NULL AND (r.id IS NULL OR r.stato = 'aperta')");
    var sospese = TAS_leggi(
      "SELECT nominativo FROM risposte_modulo WHERE tipo = 'partenza' AND stato = 'da_controllare'");

    nuove.forEach(function (r) {
      if (r.tipo === 'arrivo') TAS_salvaArrivo(r, voci, aperte, sospese);
      else if (r.tipo === 'partenza') TAS_salvaPartenza(r, aperte, sospese);
      else TAS_scrivi([TAS_comandoRisposta(r, ['tipo di registrazione non riconosciuto'])]);
    });
    Logger.log('Risposte inviate a Turso: ' + nuove.length);
  } finally {
    lock.releaseLock();
  }
}

function TAS_3_verifica() {
  var n = TAS_leggi(
    "SELECT (SELECT COUNT(*) FROM risposte_modulo) AS risposte," +
    " (SELECT COUNT(*) FROM presenze) AS arrivi," +
    " (SELECT COUNT(*) FROM presenze WHERE partenza IS NOT NULL) AS partiti," +
    " (SELECT COUNT(*) FROM presenze WHERE partenza IS NULL) AS presenti")[0];
  Logger.log('Risposte: ' + n.risposte + ' | Arrivi: ' + n.arrivi +
    ' | Partiti: ' + n.partiti + ' | Risultano presenti: ' + n.presenti);
  var c = TAS_leggi("SELECT tipo, nominativo, motivi FROM risposte_modulo " +
    "WHERE stato = 'da_controllare' ORDER BY registrata_il, id");
  Logger.log('Da controllare: ' + c.length);
  c.forEach(function (r) { Logger.log('- ' + r.tipo + ' ' + r.nominativo + ': ' + r.motivi); });
}

function TAS_4_attivaAutomatico() {
  ScriptApp.getProjectTriggers().forEach(function (t) {
    if (t.getHandlerFunction() === 'TAS_2_sincronizza') ScriptApp.deleteTrigger(t);
  });
  ScriptApp.newTrigger('TAS_2_sincronizza')
    .forSpreadsheet(SpreadsheetApp.getActiveSpreadsheet()).onFormSubmit().create();
  // Recupera le risposte non inviate, per esempio se Turso non rispondeva.
  ScriptApp.newTrigger('TAS_2_sincronizza').timeBased().everyMinutes(10).create();
  Logger.log('Invio automatico attivo.');
}

/* ---------- Arrivi e partenze ---------- */

function TAS_salvaArrivo(r, voci, aperte, sospese) {
  var motivi = [];
  var tel = TAS_telefono(r.dati.telefono);
  var ente = voci.ente[TAS_chiaveVoce(r.dati.ente)] || null;
  var spec = voci.spec[TAS_chiaveVoce(r.dati.spec)] || null;
  var arrivo = TAS_data(r.dati.arrivo);

  if (r.nominativo.split(' ').length < 2) motivi.push('nominativo incompleto');
  if (!tel) motivi.push(r.dati.telefono ? 'cellulare non valido: ' + r.dati.telefono : 'cellulare mancante');
  if (!ente) motivi.push('ente non riconosciuto: ' + r.dati.ente);
  if (!spec) motivi.push('specializzazione non riconosciuta: ' + r.dati.spec);
  if (!arrivo) motivi.push('ora di arrivo non leggibile');
  else if (TAS_oreTra(arrivo, r.registrata) > 12) motivi.push('arrivo lontano dal momento della registrazione');

  var chiave = TAS_chiaveNome(r.nominativo);
  aperte.forEach(function (p) {
    if (TAS_chiaveNome(p.nominativo) === chiave) motivi.push('possibile doppione di ' + p.nominativo);
    else if (tel && p.cellulare === tel) motivi.push('stesso cellulare di ' + p.nominativo);
  });
  if (sospese.some(function (s) { return TAS_chiaveNome(s.nominativo) === chiave; })) {
    motivi.push('esiste una partenza registrata prima di questo arrivo');
  }

  var p = { id: 'p-' + r.id, nominativo: r.nominativo, cellulare: tel, arrivo: arrivo };
  TAS_scrivi([{
    sql: 'INSERT OR IGNORE INTO presenze (id, nominativo, grado, ente, specializzazione, provenienza,' +
      ' cellulare, arrivo, risposta_arrivo, da_controllare, motivi) VALUES (?,?,?,?,?,?,?,?,?,?,?)',
    args: [p.id, p.nominativo, r.dati.grado || null, ente, spec, r.dati.provenienza || null,
      tel, arrivo, r.id, motivi.length ? 1 : 0, motivi.join('; ') || null]
  }, TAS_comandoRisposta(r, motivi)]);
  aperte.push(p);
}

/** Chiude una presenza solo se l'abbinamento e' certo: nel dubbio la persona resta presente. */
function TAS_salvaPartenza(r, aperte, sospese) {
  var motivi = [];
  var partenza = TAS_data(r.dati.partenza);
  var chiave = TAS_chiaveNome(r.nominativo);
  var uguali = aperte.filter(function (p) { return TAS_chiaveNome(p.nominativo) === chiave; });
  var trovata = null;

  if (!partenza) motivi.push('ora di partenza non leggibile');
  else if (uguali.length > 1) motivi.push('piu\' arrivi aperti con questo nome');
  else if (uguali.length === 1) {
    if (uguali[0].arrivo && uguali[0].arrivo <= partenza) trovata = uguali[0];
    else motivi.push('partenza (' + partenza + ') precedente all\'arrivo (' + uguali[0].arrivo + ')');
  } else {
    var simili = aperte.filter(function (p) { return TAS_nomeSimile(p.nominativo, r.nominativo); });
    motivi.push('nessun arrivo con questo nome' + (simili.length
      ? ', forse: ' + simili.map(function (p) { return p.nominativo; }).join(', ') : ''));
  }

  var comandi = [];
  if (trovata) {
    comandi.push({
      sql: 'UPDATE presenze SET partenza = ?, risposta_partenza = ? WHERE id = ? AND partenza IS NULL',
      args: [partenza, r.id, trovata.id]
    });
  }
  comandi.push(TAS_comandoRisposta(r, motivi));
  TAS_scrivi(comandi);
  if (trovata) aperte.splice(aperte.indexOf(trovata), 1);
  else sospese.push({ nominativo: r.nominativo });
}

function TAS_comandoRisposta(r, motivi) {
  return {
    sql: 'INSERT INTO risposte_modulo (id, registrata_il, tipo, nominativo, originale, stato, motivi)' +
      ' VALUES (?,?,?,?,?,?,?)',
    args: [r.id, r.registrata, r.tipo, r.nominativo, JSON.stringify(r.dati),
      motivi.length ? 'da_controllare' : 'ok', motivi.join('; ') || null]
  };
}

/* ---------- Lettura del foglio e normalizzazione ---------- */

function TAS_leggiFoglio() {
  var foglio = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(TAS_FOGLIO);
  if (!foglio) throw new Error('Foglio "' + TAS_FOGLIO + '" non trovato.');
  var contatore = {};
  var righe = [];
  // I valori visualizzati evitano errori di fuso orario sulle date.
  foglio.getDataRange().getDisplayValues().slice(1).forEach(function (v, i) {
    var dati = {};
    Object.keys(TAS_COL).forEach(function (k) { dati[k] = String(v[TAS_COL[k]] || '').trim(); });
    if (!dati.tipo && !dati.nome && !dati.nomePartenza) return;
    var registrata = TAS_data(dati.registrata, true);
    // L'identificativo dipende dall'istante di invio: correggere un nome
    // nel foglio non crea una seconda registrazione.
    var base = registrata || 'riga ' + (i + 2);
    contatore[base] = (contatore[base] || 0) + 1;
    var tipo = /^arrivo/i.test(dati.tipo) ? 'arrivo' : /^partenza/i.test(dati.tipo) ? 'partenza' : 'altro';
    righe.push({
      id: base + '#' + contatore[base],
      registrata: registrata, tipo: tipo, dati: dati,
      nominativo: TAS_nome(tipo === 'partenza' ? dati.nomePartenza : dati.nome || dati.nomePartenza)
    });
  });
  return righe;
}

function TAS_nome(s) {
  return String(s || '').replace(/\s+/g, ' ').trim().toUpperCase();
}

/** Uguale per "Mario Rossi" e "ROSSI Mario", con o senza accenti. */
function TAS_chiaveNome(s) {
  return TAS_parole(s).sort().join(' ');
}

function TAS_parole(s) {
  return TAS_nome(s).normalize('NFD').replace(/[\u0300-\u036f'’`]/g, '')
    .split(/[^A-Z0-9]+/).filter(String);
}

/** Vero se tutte le parole del nome piu' corto sono in quello piu' lungo. */
function TAS_nomeSimile(a, b) {
  var x = TAS_parole(a), y = TAS_parole(b);
  if (x.length > y.length) { var t = x; x = y; y = t; }
  return x.length > 0 && x.every(function (p) { return y.indexOf(p) >= 0; });
}

function TAS_telefono(s) {
  var n = String(s || '').replace(/\D/g, '').replace(/^00/, '');
  if (/^393\d{8,9}$/.test(n)) n = n.slice(2);
  return /^3\d{8,9}$/.test(n) || /^0\d{5,10}$/.test(n) ? n : null;
}

function TAS_chiaveVoce(s) {
  return String(s || '').replace(/\s+/g, ' ').trim().toLowerCase();
}

/** "23/12/2026 8.47.37" oppure "23/12/2026 21:56:04" diventa "2026-12-23 08:47". */
function TAS_data(s, conSecondi) {
  var m = /^(\d{1,2})\/(\d{1,2})\/(\d{4})\s+(\d{1,2})[.:](\d{2})(?:[.:](\d{2}))?$/.exec(String(s || '').trim());
  if (!m) return null;
  function due(n) { return ('0' + n).slice(-2); }
  return m[3] + '-' + due(m[2]) + '-' + due(m[1]) + ' ' + due(m[4]) + ':' + m[5] +
    (conSecondi ? ':' + (m[6] || '00') : '');
}

function TAS_oreTra(a, b) {
  if (!a || !b) return 0;
  function ms(s) { return Date.parse(s.slice(0, 16).replace(' ', 'T') + ':00Z'); }
  return Math.abs(ms(a) - ms(b)) / 3600000;
}

/* ---------- Collegamento a Turso ---------- */

/** Esegue i comandi insieme: o vanno a buon fine tutti, o nessuno. */
function TAS_scrivi(comandi) {
  var passi = [{ stmt: { sql: 'BEGIN' } }];
  comandi.forEach(function (c, i) {
    passi.push({ condition: { type: 'ok', step: i }, stmt: TAS_stmt(c.sql, c.args) });
  });
  var ultimo = passi.length - 1;
  passi.push({ condition: { type: 'ok', step: ultimo }, stmt: { sql: 'COMMIT' } });
  passi.push({ condition: { type: 'not', cond: { type: 'ok', step: ultimo + 1 } }, stmt: { sql: 'ROLLBACK' } });
  var esito = TAS_chiama({ type: 'batch', batch: { steps: passi } });
  var errore = (esito.step_errors || []).filter(function (e) { return e; })[0];
  if (errore) throw new Error('Turso: ' + errore.message);
}

function TAS_leggi(sql) {
  var esito = TAS_chiama({ type: 'execute', stmt: TAS_stmt(sql, []) });
  return esito.rows.map(function (riga) {
    var o = {};
    esito.cols.forEach(function (c, i) { o[c.name] = riga[i].type === 'null' ? null : riga[i].value; });
    return o;
  });
}

function TAS_stmt(sql, args) {
  return {
    sql: sql,
    args: args.map(function (a) {
      if (a === null || a === undefined) return { type: 'null' };
      if (typeof a === 'number') return { type: 'integer', value: String(a) };
      return { type: 'text', value: String(a) };
    })
  };
}

function TAS_chiama(richiesta) {
  var prop = PropertiesService.getScriptProperties();
  var url = prop.getProperty('TURSO_URL'), token = prop.getProperty('TURSO_TOKEN');
  if (!url || !token) throw new Error('Mancano TURSO_URL o TURSO_TOKEN nelle proprietà dello script.');
  url = url.trim().replace(/^libsql:/, 'https:').replace(/\/+$/, '') + '/v2/pipeline';
  var risposta = UrlFetchApp.fetch(url, {
    method: 'post', contentType: 'application/json', muteHttpExceptions: true,
    headers: { Authorization: 'Bearer ' + token.trim() },
    payload: JSON.stringify({ requests: [richiesta, { type: 'close' }] })
  });
  if (risposta.getResponseCode() !== 200) {
    throw new Error('Turso ha risposto ' + risposta.getResponseCode() + ': ' + risposta.getContentText().slice(0, 300));
  }
  var r = JSON.parse(risposta.getContentText()).results[0];
  if (r.type === 'error') throw new Error('Turso: ' + r.error.message);
  return r.response.result;
}
