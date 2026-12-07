# Build recipe – after `tools/new_product.py`

Work inside `products/<WORD>/app/`. Keep a task list. Send drafts early.

## 1. Check the start
- The script printed **OK**. `go test ./...` passes. `gofmt -l .` prints nothing.
- `grep -rn "OBM\|SXOBM" .` finds nothing (images aside).

## 2. Logo and colours
- Make the owner's chosen logo by changing `tools/mkicon.py` (or a new drawing script). Keep: rounded app-icon shape, bold mark with rounded ends, two-tone gradient, word in white Poppins Bold, a no-word version.
- Run `python3 tools/mkicon.py web <preview.png>` and `python3 tools/mksyso.py web/icon.ico rsrc_windows_amd64.syso <version>`.
- The script already moved the purple theme to the new accent. Look at real screenshots and fine-tune the CSS variables in `web/css/app.css` (`--side`, `--side2`, `--acc`, `--acc2`, `--accbg`), the sign-in gradient and `tools/guides/lib.js`.
- Write the HEX colour list into `PRODUCT.md`.

## 3. Business screens
The base is an online-seller program (orders, couriers, COD). Keep the **platform** parts and replace the **business** parts:

| Keep as they are | Replace / adapt for the trade |
|---|---|
| `main.go`, `store.go`, `lan.go`, `gumroad.go`, `sheets.go`, `platform_*.go`, `edition_*.go`, `lic/` | `web/js/orders.js`, `orderimport.js`, `couriers.js`, `cod.js` |
| `web/js/core.js` (helpers, indexes), `sync.js`, `ui.js`, `print.js`, `docs.js`, `charts.js` | `dashboard.js`, `reports.js` (same report frame, trade's own reports) |
| `auth.js` (users, permissions), `multi.js`, `settings.js` (tabs), `about.js`, `legal.js`, `app.js` | `products.js`, `customers.js`, `suppliers.js`, `expenses.js` (adapt fields) |

- Update `KEYS` in `core.js`, the growing lists in `sync.js`, and `additive()` in **both** `store.go` and `sync.js` (keep them identical) for any new counted quantities.
- Rewrite the About description, the subtitle under the name, legal text that mentions online selling, and the demo data for the trade.
- Use the extra-computer name from the plan everywhere on screen, and a number prefix per extra computer (`<PREFIX>2-1001`).
- Follow the speed rules (PLAYBOOK 9.3) from day one.

## 4. Tests
- Rename/adapt `tests/t_<word>.js` (every page, tab, report, window, zero page errors) and `t_flow.js` (the trade's real workflow).
- Keep `t_multi.js`, `t_gumroad.js`, `t_legal.js` passing.
- Builds: `go build -o tests/sx<word> .`, `go build -o tests/testkey/tk ./tests/testkey`, `go build -tags store -o tests/sx<word>-store .`
- Check: an OBM key is refused, a new key from `PRIVATE/<WORD>-LicenceGenerator` is accepted.

## 5. Release
- Owner's Gumroad product ID into `gumroad.go` → `gumroadMainProductID`; link into `web/js/about.js` → `DEV.buyUrl`.
- `GOOS=windows GOARCH=amd64 go build -ldflags "-H windowsgui -s -w" -o dist/StudioX<WORD>-Setup.exe .` → record SHA-256.
- Ask for the stress-test time → `tests/genbig.js` + `tests/t_big.js` adapted to the trade → fix → rebuild → rerun.
- Private generator: `cd PRIVATE/<WORD>-LicenceGenerator && GOOS=windows GOARCH=amd64 go build -o "STUDIO X <WORD> Licence Generator.exe" .` → zip as `StudioX-<WORD>-LicenceGenerator-PRIVATE.zip` (exe + source + seed). Never into git.
- Source zip for the owner: `products/<WORD>/app` without test binaries; search it for the seed first.

## 6. Marketing and guides
PLAYBOOK section 10, from the final release build: covers, thumbnail, Gumroad text, YouTube pack, video script + 4K UI images, both PDF guides. Look at every image yourself.

## 7. Save back
`PRODUCT.md` (full handover), `kit/products.json` (status, colours), new standard answers into `kit/STANDARD.md`, commit without `PRIVATE/`.
