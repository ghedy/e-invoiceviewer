# Riservatezza

e-Invoice Viewer elabora le fatture e i loro allegati sul dispositivo dell’utente, usando le API di Thunderbird.

## Dati utilizzati

L’estensione legge il mittente dichiarato e l’elenco degli allegati del messaggio visualizzato per individuare le fatture. Quando si apre una fattura, legge il relativo allegato XML o P7M. I PDF incorporati vengono decodificati quando richiesti.

## Archiviazione e trasmissione

La visualizzazione e la generazione del PDF avvengono localmente, senza telemetria. Il salvataggio su provider esterno avviene solo dopo la scelta della destinazione. Il provider riceve i percorsi e i file e potrebbe trasmetterli a un servizio remoto.

Il pulsante di stampa usa la normale funzione di stampa. Destinazione e salvataggio in PDF dipendono dalle scelte dell’utente e dalla configurazione del sistema.

I collegamenti al sito dell’autore e a GitHub si aprono soltanto su richiesta. Visitandoli si applicano le condizioni dei rispettivi siti; il loro caricamento non è necessario per leggere o stampare le fatture.

## Permessi

- **management** (facoltativo) permette al client VFS di individuare i provider installati quando scegli la cartella personalizzata. Le informazioni di connessione e la destinazione rimangono nel profilo.

- **downloads:** salvare il PDF nella posizione scelta o gli originali su richiesta o con il salvataggio automatico attivato in Fatture nella destinazione predefinita di Thunderbird per destinatario. Il componente consulta la cronologia dei download XML e P7M sotto Fatture per identificare gli originali precedenti e controlla i propri download, mostra il percorso e permette di individuare l'ultimo file. I percorsi possono apparire nella cronologia di Thunderbird.
- **messagesRead:** individuare e leggere gli allegati delle fatture.
- **storage** conserva le preferenze, la data dell'ultimo errore e un registro locale con impronte SHA-256 e percorsi degli originali per evitare duplicati. Il registro non contiene le fatture.
- **accountsRead:** elencare le cartelle di posta per il recupero manuale e ricevere gli eventi di nuova posta.

Il filtro mittenti non autentica la PEC. L’estensione non verifica firme digitali e non esegue scansioni antivirus.

Il download automatico delle nuove fatture SdI riguarda tutti gli account ed è disattivato per impostazione iniziale. Il recupero manuale riguarda solo la cartella di posta selezionata. In modalità predefinita entrambi usano la sottocartella Fatture dei download di Thunderbird e dividono gli originali per codice fiscale, partita IVA o Da_verificare. I vecchi archivi non vengono letti, trasferiti o cancellati.

Autore: [Edoardo Ghedina](https://github.com/ghedy). Altri programmi: [quadra.acortina.it](https://quadra.acortina.it).

Il profilo ricorda la casella selezionata e il percorso dell'ultimo originale scaricato. Per il recupero manuale la cartella Fatture selezionata viene letta localmente. Il confronto usa le impronte dei file nelle sottocartelle dei destinatari per la sola scansione corrente. Il download automatico predefinito usa il registro locale. In modalità personalizzata le due funzioni confrontano direttamente gli originali nella destinazione VFS, senza registro di download. Nessun file viene cancellato.
