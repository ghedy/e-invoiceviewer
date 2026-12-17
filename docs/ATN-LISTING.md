# Scheda Add-ons for Thunderbird - e-Invoice Viewer 1.3.1

## Italiano

Sommario

Apri e stampa le fatture elettroniche italiane XML e P7M in Thunderbird, genera PDF e salva gli originali ricevuti via PEC, anche in automatico.

Descrizione

e-Invoice Viewer mostra le fatture elettroniche italiane direttamente in Thunderbird con il foglio di stile AssoSoftware. Puoi leggere anche le fatture contenute nel messaggio PEC allegato postacert.eml.

Aprire, stampare e salvare in PDF

Apri il messaggio e premi «Visualizza fatture» nella barra sopra il messaggio. Se il messaggio contiene più fatture, scegli quella che vuoi consultare. Premi il nome di un PDF incorporato per aprirlo, «Stampa fattura» per stampare il solo documento oppure «Scarica PDF» per generarne una copia anche quando il fornitore non ha allegato un PDF. La copia generata è un’immagine in formato A4 con testo non selezionabile. Conserva l’originale XML o P7M.

Salvare gli originali e recuperare le vecchie PEC

Apri Componenti aggiuntivi e temi → Estensioni → e-Invoice Viewer → Preferenze. Scegli la casella e premi «Scarica tutte le fatture della casella». Il recupero esamina solo la cartella di posta selezionata, escluse le sottocartelle. Puoi anche attivare il salvataggio automatico delle nuove fatture SdI per tutti gli account. Questa funzione è disattivata all’installazione.

Gli originali vengono raggruppati per codice fiscale del destinatario, in alternativa per partita IVA. Se mancano entrambi, li trovi in «Da_verificare».

• Destinazione predefinita. Gli originali vengono salvati nella sottocartella Fatture della posizione impostata in Thunderbird per file e allegati. Anche con «Chiedi ogni volta» attivo, gli originali vengono salvati senza ulteriori richieste. Durante il recupero manuale, seleziona Fatture per confrontare i file presenti e scaricare solo quelli mancanti. La selezione serve solo per il confronto. Saltalo solo se la cartella è vuota o non esiste.
• Cartella personalizzata (VFS). Premi «Sfoglia» per scegliere una destinazione. L’estensione confronta direttamente gli originali presenti a ogni scansione. OPFS è lo spazio privato dell’estensione. Per accedere a una cartella del PC tramite VFS servono Local Home Folder Access e il relativo programma di supporto.

Mittenti e riservatezza

Per impostazione predefinita il messaggio che contiene la fattura deve dichiarare un mittente del dominio pec.fatturapa.it. Per visualizzare anche fatture inoltrate, attiva «Consenti fatture da qualsiasi mittente». Il recupero e il salvataggio automatico restano limitati ai mittenti SdI riconosciuti.

Il filtro non autentica la PEC. L’estensione non verifica le firme digitali e non esegue scansioni antivirus. La visualizzazione e la generazione del PDF avvengono sul dispositivo, senza telemetria. Se scegli un provider VFS remoto, gli originali da archiviare vengono trasmessi a quel provider.

Sono supportati file XML e P7M fino a 20 MiB e allegati incorporati fino a 10 MiB ciascuno. Per riprodurre i colori in stampa, attiva «Stampa sfondi» se necessario. Il foglio di stile è di proprietà di AssoSoftware, che lo distribuisce gratuitamente alle proprie condizioni. È incluso senza modifiche.

Didascalie

01-fattura-it.png
Fattura elettronica con PDF incorporato e comandi per stampare o scaricare una copia in PDF.

02-preferenze-it.png
Scelta della destinazione, download automatico e recupero delle fatture dalle vecchie PEC.

## English

Summary

Open and print Italian XML and P7M e-invoices in Thunderbird, create PDFs and save originals from certified email (PEC), even automatically.

Description

e-Invoice Viewer displays Italian electronic invoices in Thunderbird using the AssoSoftware stylesheet. It also reads invoices inside an attached certified email message (postacert.eml).

View, print and download a PDF

Open a message and click “View invoices” in the message toolbar. If the message contains several invoices, select one. Click the name of an embedded PDF to open it. “Print invoice” prints just the invoice. “Download PDF” creates a copy even if the supplier did not include a PDF. The generated PDF contains A4 page images without selectable text. Keep the original XML or P7M file.

Save originals and retrieve invoices from older messages

Go to Add-ons and Themes → Extensions → e-Invoice Viewer → Preferences. Select a mailbox folder and click “Download all invoices in this folder”. Only the selected folder is scanned. Subfolders are excluded. You can also enable automatic downloads for new invoices received from Italy’s Exchange System (SdI) via PEC. This option applies to all accounts and is off by default.

Originals are grouped by the recipient’s tax code or, if unavailable, VAT number. Files with neither identifier go into “Da_verificare”.

• Thunderbird default folder. Originals are saved under Fatture in Thunderbird’s default location for files and attachments, even if you normally choose where to save each file. For manual retrieval, select Fatture to compare existing files and download only missing ones. This selection is for comparison only. Skip the comparison only if the folder is empty or does not exist.
• Custom folder (VFS). Click “Browse” to choose a destination. Each scan compares files directly at that destination. OPFS is private storage for the extension. Accessing a folder on your computer through VFS requires Local Home Folder Access and its companion application.

Senders and privacy

By default, the message containing the invoice must list a sender in the pec.fatturapa.it domain. Enable “Allow invoices from any sender” to view forwarded invoices. Manual retrieval and automatic downloads still require a declared SdI sender.

The filter does not authenticate certified email. The extension does not verify digital signatures or scan attachments for malware. Invoice viewing and PDF generation take place on your device without telemetry. If you choose a remote VFS provider, it receives the originals you save there.

The size limit is 20 MiB per XML or P7M file and 10 MiB per embedded attachment. Enable “Print backgrounds” if needed to reproduce colours. The stylesheet belongs to AssoSoftware, which distributes it free of charge under its own terms. It is included unchanged.

Captions

01-fattura-en.png
Electronic invoice with an embedded PDF and options to print or download a PDF copy.

02-preferenze-en.png
Choose a destination, enable automatic downloads and retrieve invoices from older PEC messages.

## Campi comuni

- Supporto: https://github.com/ghedy/e-invoiceviewer/issues
- Sito autore: https://quadra.acortina.it
- Licenza: ISC per il codice originale, MPL 2.0 per il client VFS. Il foglio AssoSoftware ha condizioni separate.
- Informativa in PRIVACY.md. Un provider VFS remoto riceve gli originali salvati presso di esso.

## Screenshot e file di prova

Le immagini mostrano le pagine della versione 1.3.1 in Edge con dati di prova e API di Thunderbird simulate. Il download automatico appare attivo a titolo di esempio. Per la scheda italiana usare i due PNG con suffisso -it. Per quella inglese usare i due PNG con suffisso -en.

Il messaggio demo-invoice.eml contiene la fattura fittizia e il PDF dimostrativo.

## Note per la pubblicazione

[Note di versione in italiano e inglese e istruzioni per il revisore](RELEASE-v1.3.1.md).
