# TAS-TO

Gestionale dei soccorritori per la ricerca persona, nucleo TAS Torino.

QR > Google Moduli > script `google/TAS_Turso.gs` > Turso > TAS-TO (Vercel)

## Variabili d'ambiente (Vercel > Settings > Environment Variables)

| Nome | Contenuto |
|---|---|
| `TURSO_URL` | indirizzo `libsql://...` del database |
| `TURSO_TOKEN` | token di lettura e scrittura |
| `SESSION_SECRET` | frase lunga a caso (almeno 16 caratteri) |
| `ADMIN_PASSWORD` | password del primo accesso, con utente `admin` |

`ADMIN_PASSWORD` serve solo finche' non esiste nessun utente.
Lo schema del database e' in `schema.sql`.
