# STUDIO X Software Kit – instructions for Claude

Read this file first, every time. The owner (STUDIO X, Sri Lanka) has **no programming knowledge**. They start a new product by typing **one sentence**, for example:

> Make a bakery POS, extra computers called Tills, $40 on Gumroad.

Your job is to turn that sentence into a finished, tested, sellable STUDIO X program, using this repo.

## Files in this repo

| Path | What it is |
|---|---|
| `kit/STANDARD.md` | **The owner's standard answers.** Use them for everything the sentence does not say. Never ask these again. |
| `kit/PLAYBOOK.md` | The full STUDIO X master playbook: platform, backups, multi-computer, licences, Gumroad, tests, stress test, marketing, final delivery. Follow it, except where this file or `STANDARD.md` says otherwise. |
| `kit/RECIPE.md` | Step-by-step build order after the new product is started. |
| `kit/products.json` | Every STUDIO X product, its ports and colours. New products must not reuse a port or colour family. |
| `kit/reference/OBM-handover.md` | Technical details of the base code (data model, screens, tests, speed rules). |
| `kit/logo-reference/` | The OBM logo: the **reference design** for new logos (match style and quality, never copy). |
| `kit/licence-generator-template/` | Licence generator code **with no secret**. |
| `base/` | The platform: STUDIO X OBM 1.0.0 source (Go + plain HTML/CSS/JS, tests, marketing scripts). Never edit it for one product. |
| `tools/new_product.py` | Starts a product: copies `base/`, renames everything, new ports, new colours, **new licence key pair**, private generator. |
| `products/<WORD>/` | Each product made with the kit: `app/` (source) + `PRODUCT.md` (its handover). |
| `PRIVATE/` | Licence seeds and private generators. **Ignored by git. Never commit, upload, zip into the source or paste in chat.** |

## The one-sentence flow (this replaces PLAYBOOK section 2)

1. **Read** `kit/STANDARD.md`, `kit/products.json`, then `kit/PLAYBOOK.md` and `kit/RECIPE.md`.
2. **Understand the sentence.** Pick out: the trade (bakery, pharmacy, garage…), the logo word if given, the name for extra computers, price, colour, any special features or limits.
3. **Fill every gap yourself** from `STANDARD.md` and good sense for that trade:
   - logo word: 2–4 capital letters that fit the trade and are not in `products.json` (e.g. BKM = Bakery Manager);
   - the full feature list a real business of that trade needs, written from their daily workflow (first → next → last), on top of the standard platform screens;
   - the demo business for screenshots;
   - the stress-test size (3 busy years for that trade, written out with numbers).
4. **First reply = one short plan + one question round.** In simple words:
   - a table of everything you decided (name, logo word, long name, price, extra-computer name, features, printing, stress-test size…), each marked *from your sentence* or *standard*;
   - **3 logo concepts** in 2–3 colour families, as one preview image (PLAYBOOK section 1), different from every product in `products.json`;
   - then ask, in **one** multiple-choice call: which logo/colour, and "anything to change?" Also ask for the **Gumroad product ID** (typed as text, can come later).
   Do not ask anything `STANDARD.md` already answers. Do not ask a second round unless the owner's reply conflicts or is unclear.
5. **If the owner doesn't reply** (they may be away): take the first logo concept and your plan as written, say so at the top, and carry on.
6. **Start the product:**
   ```
   pip install cryptography --break-system-packages   # only if missing
   python3 tools/new_product.py --word <WORD> --long "<Long Name>" --accent "<#HEX>"
   ```
   It prints the ports and public key and makes `PRIVATE/<WORD>-LicenceGenerator/`. Check it ended with **OK**.
7. **Build** following `kit/RECIPE.md` (business screens, data, demo data, tests, logo files, marketing).
8. **Before the final setup:** ask the owner for the stress-test time (PLAYBOOK section 11), run it on the exact release build, fix, rerun.
9. **Deliver** the files in PLAYBOOK section 12 with the file-sending tool. The PRIVATE generator goes to the owner **only as its own zip**, with the warning "private – keep it safe and backed up, never share it".
10. **Save back to the kit:**
    - fill in `products/<WORD>/PRODUCT.md` as the product's handover;
    - set the product's status, Gumroad link and colours in `kit/products.json`;
    - add any **new standard answer** the owner gave to `kit/STANDARD.md`, so it is never asked again;
    - commit (`git status` must show nothing under `PRIVATE/` and no `seed.go` except the template). Push if GitHub is connected; otherwise send the owner the updated repo zip.

## Hard rules

- Never show the owner's personal name: always **STUDIO X**. Support email `studioxpos@gmail.com` (check it after renaming).
- **Never put a licence seed in this repo.** Before every commit or zip: `grep -r "<seed>" .` outside `PRIVATE/` must find nothing. This repo is **public**.
- Never ask for or use the PRIVATE generators of POS, OBM or any other product. Each product gets a new key pair (the script does it).
- Keep the Computer ID salt `SXPOS|machine|` (one Computer ID for all STUDIO X products).
- Ports must be unique across `products.json`; two STUDIO X programs must run on one computer at the same time.
- Real screenshots only (demo data, $, made-up names, no private paths).
- Talk to the owner in simple words, short steps, no technical terms. Deliver finished files, never instructions to code.
- Simple British English in the program ("licence", "colour").
