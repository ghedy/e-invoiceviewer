# Materiali di terzi

## Foglio di stile AssoSoftware

Il file `shared/assets/assofattura.xsl` è di proprietà di **AssoSoftware**, che lo mette a disposizione gratuitamente secondo le proprie condizioni d’uso. Non è coperto dalla licenza ISC del codice originale dell’estensione.

La copia inclusa è stata confrontata il 16 ottobre 2026 con `FoglioStileAssoSoftware.xsl` contenuto nello ZIP ufficiale ed è identica byte per byte. Il file viene distribuito senza modifiche. Gli stili aggiuntivi di stampa sono applicati dall’estensione al documento risultante, senza riscrivere il foglio XSL.

- [Pagina ufficiale](https://www.assosoftware.it/servizi-offerti/assoinvoice/)
- [Archivio ufficiale, pubblicato nella sezione aggiornata al 10/03/2025](https://www.assosoftware.it/wp-content/uploads/2025/03/FoglioStileAssoSoftware.zip)
- [Condizioni ufficiali](https://www.assosoftware.it/wp-content/uploads/2022/09/licenza_AssoInvoice_1.0.0.pdf)
- Copia integrale delle condizioni nel [repository](https://github.com/ghedy/e-invoiceviewer/blob/main/licenses/AssoInvoice-LICENSE.pdf)
- Provenienza e impronte SHA256 nel [repository](https://github.com/ghedy/e-invoiceviewer/blob/main/licenses/assosoftware-provenance.json)

La clausola 2.2 delle condizioni prevede la distribuzione anche insieme ad applicazioni proprie, richiedendo che il software resti invariato, che siano chiaramente indicate proprietà e gratuità secondo le condizioni del titolare, e che la distribuzione non ne pregiudichi il nome o la reputazione.

Questa distribuzione mantiene il file originale e include attribuzione e riferimenti alle condizioni. Il titolare conserva i propri diritti: chi modifica o ridistribuisce il progetto deve rispettare separatamente queste condizioni. La pubblicazione del repository non concede il diritto di modificare liberamente il materiale AssoSoftware. Non viene dichiarata alcuna approvazione o affiliazione da parte di AssoSoftware.

## Codice e icone originali

Il codice originale del progetto e le icone in `icons/` sono distribuiti con licenza ISC: [LICENSE](LICENSE).

Il client VFS indicato di seguito è incluso nel pacchetto. La cartella locale `node_modules/` è esclusa.


## Thunderbird VFS Toolkit

Client from thunderbird/webext-support, revision 666831d1458cb6af0fe8f4cd66cb02f46e8b61eb, modules/vfs-toolkit/vfs-client. MPL 2.0, included in vfs-client/LICENSE. In picker.mjs empty lists are cleared with replaceChildren() and Save As uses a download link. In vfs-client.mjs the directory picker reports its window ID to the caller for focus handling.
