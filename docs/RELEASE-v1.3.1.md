# e-Invoice Viewer 1.3.1

## Italiano

In alternativa puoi scegliere **Cartella personalizzata (VFS)** e premere **Sfoglia**. Il permesso facoltativo di gestione dei componenti serve a individuare i provider. Per una cartella del PC servono Local Home Folder Access e il relativo programma di supporto. OPFS usa lo spazio privato dell'estensione. Un provider remoto riceve gli originali. Il confronto nella cartella scelta avviene a ogni scansione. Se cambi destinazione, riattiva il download automatico se lo desideri.

Scarica PDF genera una copia grafica A4 dalla fattura visualizzata e apre Salva con nome. I bordi seguono i lati delle celle definiti nel foglio AssoSoftware, anche per i riferimenti al contratto. Il PDF non sostituisce l'originale e il testo non è selezionabile.

Nelle preferenze seleziona una cartella di posta e premi **Scarica tutte le fatture della casella**. Gli originali XML e P7M dei mittenti SdI riconosciuti finiscono in Fatture nella cartella dei download di Thunderbird. Il programma li divide per codice fiscale, in alternativa partita IVA o Da_verificare. Sono esclusi i metadati e le sottocartelle di posta. Per il recupero manuale seleziona Fatture nella destinazione predefinita di Thunderbird per confrontare i file presenti, oppure conferma che sia vuota. La selezione non cambia la destinazione. Non vengono rimosse copie preesistenti. Puoi attivare nelle preferenze il download automatico delle nuove fatture SdI per tutti gli account. I vecchi archivi restano separati.

## English

Optionally select **Custom folder (VFS)** and **Browse**. The optional management permission discovers providers. Local PC folders require Local Home Folder Access and its helper. OPFS is private to this extension. A remote provider receives the originals. Each scan compares files in the selected folder. Changing the destination disables automatic downloads until you enable them again.

Save the displayed invoice as an image-based A4 PDF, preserving each cell's borders. Download original XML/P7M invoices from one selected SdI mail folder into the Thunderbird downloads directory, grouped by recipient. For manual recovery select Fatture in the default download location to compare local originals, or confirm that it is empty. Automatic downloads for new SdI invoices are opt-in and share the same local index.

## Review notes

The privileged filesystem Experiment from 1.3.0 has been removed. The packaged script-free viewer frame imports the XSL output via importNode. There is no srcdoc assignment. The AssoSoftware stylesheet is unchanged. No provider or native executable is bundled.

- management is optional and requested only for VFS. The MPL 2.0 client is included with its source and license in vfs-client. No filesystem Experiment or native executable is bundled.
- messagesRead reads message attachments and nested postacert.eml.
- accountsRead lists folders for a user-initiated scan and supports new-mail handling.
- storage saves settings, last archive error time, plus local hashes and paths for duplicate detection.
- downloads saves generated PDFs with a file picker, exports originals on request or after explicit opt-in for new mail, checks download history restricted to invoice paths under Fatture for prior exports, checks each returned download ID and reveals the last file on request.

Automatic saving defaults to off. No telemetry or remote executable code.

Import demo-invoice.eml into a local test folder. Open the message, view the invoice, save the PDF, then cancel a second save. In Preferences select the test folder and download the originals. Select the destination Fatture folder when prompted or confirm it is empty before the first scan. Verify the last file action and repeat the scan to check that no new copy appears. Enable automatic downloads, receive a synthetic SdI invoice and repeat the manual scan.

Test the optional destination by selecting OPFS, running recovery twice, then removing one test invoice in the picker and running it again. The missing original should be restored. Switching destinations turns automatic downloads off.

Run node --test tests/*.test.cjs and python scripts/build.py from the supplied source archive. No npm dependencies are required.
