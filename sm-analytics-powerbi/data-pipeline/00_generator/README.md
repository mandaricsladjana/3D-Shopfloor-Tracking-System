# 00 · Generator (provenance)

The dataset is synthetic. It is produced by the seeded generator of the SM Analytics
shopfloor web app (seed 20261204), so every number is reproducible.

* `export-raw-sources.mjs` writes the source-system extracts in `01_source_extracts`,
  adding typical source-data problems (re-transmissions, code and casing drift, local
  date formats, test records) that the SQL staging layer cleans up.
* `export-powerbi.mjs` writes the model-ready tables directly and the reference KPI values
  (`04_validation/reference-values.json`) used to validate SQL and DAX.

Both scripts run inside the web-app repository (`node scripts/<name>.mjs`).
