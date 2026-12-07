STUDIO X licence generator – TEMPLATE (no secret inside)
Taken from the STUDIO X OBM generator. For a new product the new chat must:
1. Make a new key pair (new random seed) – never reuse the POS or OBM seed.
2. Change the product name, CSV file name, module name and the signed-message prefix
   (OBM uses "SXOBM1|", POS uses its own) in main.go and lic/lic.go – the prefix must match the app's lic/lic.go.
3. Put the new public key into the app (main.go → licPubHex) and keep seed.go only in the PRIVATE zip.
