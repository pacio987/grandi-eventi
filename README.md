# Grandi eventi — monitoraggio della nazionale di atletica paralimpica

- `index.html`: pagina principale con gli eventi in corso, i prossimi e lo storico, letti da `eventi.json`.
- Una cartella per evento (`tashkent27/`, poi `la28/`…), con la pagina di monitoraggio collegata all'archivio unico dei risultati.
- A fine evento la cartella viene "fermata": la pagina usa solo i dati salvati al momento della chiusura e in `eventi.json` lo stato passa a `concluso`.
