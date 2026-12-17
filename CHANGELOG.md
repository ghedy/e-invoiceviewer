# Novità

## 1.3.1 - 17 dicembre 2026

- Approvata e pubblicata nel [catalogo Thunderbird Add-ons](https://addons.thunderbird.net/addon/e-invoice-viewer/).
- Generazione e salvataggio del PDF A4 dalla fattura visualizzata, con correzione dei bordi delle celle.
- Recupero delle fatture originali XML/P7M da una cartella di posta e download automatico facoltativo dei nuovi messaggi SdI.
- Organizzazione per destinatario, controllo dei duplicati e memorizzazione dell'ultima casella selezionata.
- Destinazione predefinita di Thunderbird oppure cartella personalizzata tramite VFS.
- Rimossa la precedente API sperimentale di accesso al filesystem.

[Note di rilascio](docs/RELEASE-v1.3.1.md).

## 1.2.2 — 11 novembre 2026

- Corretta l’apertura delle fatture XML con istruzioni di elaborazione prima dell’elemento principale, come la dichiarazione del foglio di stile.

## 1.2.1 — revisione Thunderbird

- Interfaccia localizzata in italiano e inglese, con inglese predefinito.
- Il listener dei messaggi risponde soltanto alle richieste del visualizzatore.
- Rimosso il permesso `tabs`: apertura e gestione delle schede usano le operazioni di base.
- Rimosso `licenses/` dal pacchetto Thunderbird; attribuzione e link ufficiale AssoSoftware sono nelle preferenze.

## 1.2.0 — 16 ottobre 2026

- Apertura di fatture elettroniche italiane XML e P7M, anche da postacert.eml.
- Selezione tra più fatture nello stesso messaggio.
- Accesso ai PDF incorporati su richiesta; download degli altri allegati.
- Stampa della sola fattura selezionata con conservazione degli stili e dei riempimenti.
- Opzione per consentire fatture da qualsiasi mittente; filtro SdI attivo per impostazione predefinita.
- Isolamento dei visualizzatori e limiti sui contenuti.
- Icone, attribuzione e condizioni del foglio AssoSoftware, informativa sulla riservatezza.
- Collegamento al sito dell’autore per scoprire gli altri programmi.

La firma digitale e la certificazione PEC non vengono verificate; l’estensione non è un antivirus.

L’identificatore interno resta quello delle versioni di prova, per mantenere la continuità delle installazioni.

