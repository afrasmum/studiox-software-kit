# STUDIO X OBM – automatic tests (Linux)

Builds used by the tests (run in the project folder):

    go build -tags store -o tests/sxpos-new .      # Store edition: no licence key needed
    go build -o tests/sxpos-direct .               # direct edition (tests use their own test key)
    go build -o tests/testkey/tk ./tests/testkey   # makes TEST-ONLY licence keys

Then, in `tests/` (needs Node with Playwright):

    node gen3y.js /tmp/big1/data.json 1
    BIG1=/tmp/big1 node t_single.js ./sxpos-new   # saving, restart, journal, power cut
    node t_smoke.js                # every page, saved data = window data, erase, restore
    node t_multi.js                # main computer + till: pairing, merging, outbox, stress
    node t_store.js                # Store edition with a multi-computer key
    node gen3y.js /some/dir/data.json 3 && node bench.js ./sxpos-new /some/dir   # speed with 3 years of data

`testkey` uses a test-only key pair. The app accepts it only in Linux builds when
SXOBM_TEST_PUBKEY is set; Windows builds always use the real STUDIO X public key.
    node t_gumroad.js              # Gumroad keys (starts fakegumroad.js, a stand-in for Gumroad's server)
