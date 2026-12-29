/** Tutto cio' che scrive un operatore si salva in maiuscolo (restano fuori utenti, password e messaggi Telegram). */
export const maiuscolo = <T extends string | null | undefined>(s: T) => (typeof s === 'string' ? s.toLocaleUpperCase('it') : s) as T;
