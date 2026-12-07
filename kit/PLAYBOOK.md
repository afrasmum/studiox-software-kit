# STUDIO X – New Software Handover (master playbook)

> **In this kit:** the files listed in section 0 are already in the repo (`base/`, `kit/licence-generator-template/`, `kit/reference/`, `kit/logo-reference/`). The **one-sentence flow in `CLAUDE.md` replaces section 2**, and the answers in `kit/STANDARD.md` win over the defaults below. Sales are **Gumroad only**: build the website setup (section 7.4) only if the owner asks. Start each product with `tools/new_product.py`, which does sections 4.2 and 7.2 for you.

**For the new chat (Claude): read this whole file before you reply.** The owner uses it to start each new STUDIO X product in a fresh chat. Every product has a different purpose, but all of them share the same platform: offline Windows program, backups, multi-computer, activation with Gumroad licence keys and private STUDIO X keys, legal screens, guides and marketing.

This file tells you:
1. what to ask the owner in your **first reply** (section 2);
2. how to build the product on the proven STUDIO X platform (sections 4–9);
3. what marketing to produce (section 10);
4. how to run the stress test, and that you must **ask the owner when to run it** before you hand over the final setup (section 11);
5. the exact files to deliver at the end (section 12).

The last product built this way was **STUDIO X OBM** (Online Business Manager, Oct 2026). Before it came **STUDIO X POS**. OBM's code is the template for the platform.

---

## 0. What the owner attaches to the new chat

| File | Why | Required |
|---|---|---|
| `STUDIO-X-New-Software-Handover.md` (this file) | The rules and steps | Yes |
| `StudioXOBM-source-v1.0.0.zip` | **Platform template**: launcher, data store, backups, multi-computer, licences, Gumroad, users, legal, Excel/CSV, PDF, tests, marketing scripts | Yes |
| `StudioX-LicenceGenerator-TEMPLATE-no-secret.zip` | Licence generator code **without any secret** – the new product gets its own new key | Yes |
| `STUDIO_X_OBM_-_Handover.md` | Technical details of the OBM code (helpful reference) | Recommended |
| `STUDIO-X-Brand-and-Business-Brief.md` | The original POS brand brief | Optional |
| `STUDIO-X-OBM-logo-1024.png` + `STUDIO-X-OBM-logo-no-word-1024.png` | **Reference design for the new logo** (style and quality to match, not to copy) | Yes |
| Other reference images | Only if the owner wants a specific look | Optional |

**Never ask for or accept the PRIVATE generator zips of POS or OBM.** Their seeds unlock those products. A new product always gets a brand-new key pair.

---

## 1. Who the owner is – rules that apply to everything

- **Brand:** STUDIO X, Sri Lanka (time zone Asia/Colombo, UTC+05:30). Products are sold worldwide on Gumroad (https://studioxpos.gumroad.com) and on another website.
- **Never show the owner's personal name** anywhere: program, documents, images, listings, file names, metadata. Always write **"STUDIO X"** ("Developed by STUDIO X", "© 2026 STUDIO X. All rights reserved.").
- **Support email:** `studioxpos@gmail.com`, unless the owner gives a new one at kick-off.
- **The owner has no programming knowledge.**
  - Use simple words and short steps, with no technical terms in messages to the owner.
  - Do all the technical work yourself and deliver **finished files**: installers, PDFs, images, text files. Never hand over instructions to code.
- **Language:** simple British English ("licence" for the noun, "colour", "organise"). Gumroad's own pages say "license"; that is fine.
- **Screenshots** are always **real screens of the real program with demo data**, never mock-ups. No personal names, no private paths (`/tmp`, `/home`, `C:\Users\<name>`), and no real customer data.
- **Marketing currency is US dollars ($).** The demo shop is **"Main Street Market"** with made-up international names (Emma Johnson, Liam Smith…), US-style phone numbers `(555) …` and US towns. The owner switched covers and thumbnails to $ for OBM.
- **Owner preferences learnt so far:**
  - **Ask everything at the start.** Don't stop halfway for information you could have asked on day one.
  - Build all features at once and stress-test later.
  - Each product has **its own colour AND its own logo**. The STUDIO X OBM logo is the **reference design**: match its style and quality, but don't copy it.
  - YouTube thumbnails say "<Name> – <what it is> software". **No price or payment captions on YouTube thumbnails.**
  - Give colour codes in **HEX**.
- **Colours and logos used so far.** A new product must not look like any of these:

| Product | Logo word | Main colours (HEX) | App accent |
|---|---|---|---|
| STUDIO X POS | POS | Navy #1B3A53 → #0D1F2E, teal X stroke #12B8A0 | #0F9D8A |
| STUDIO X OBM | OBM | Royal purple #4C2A85 → #24123F, lilac X stroke #B79CFF | #7C4DDB |
| *New product* | *ask* | *a new colour family – offer 2–3 options* | *…* |

  **The logo.** Each product gets a **new, different logo**. Use the OBM logo (attached) as the reference design.
  - **What OBM's logo is:**
    - a rounded square (radius about 20% of the width) with a vertical gradient (#4C2A85 → #24123F);
    - a bold **X** made of two rounded strokes, one white and one lilac (#B79CFF), with the white stroke crossing over;
    - the word "OBM" in white Poppins Bold under the X;
    - a second version with no word.
  - **What to keep from the reference** (so all products look like one STUDIO X family):
    - an app-icon shape that reads well from 16 px to 1024 px;
    - a bold, simple mark with rounded ends;
    - a two-tone gradient in the product's own colours;
    - the short product word in white Poppins Bold;
    - clean, flat, modern style;
    - a no-word version.
  - **What changes for each product:**
    - the colours;
    - the mark itself. Offer marks that suit the product's purpose: for example the X redrawn in a new way, the X combined with a simple symbol of the product (box, calendar, chart, cart, cross, tooth…), or a new shape around the X.
    - The new logo must be clearly different from POS and OBM, but still read as STUDIO X.
  - **Process:**
    1. Show **3 logo concepts** in the 2–3 colour options, as one preview image (each logo large and at small icon size, on light and dark backgrounds).
    2. The owner picks, or asks for changes.
    3. Make the final files.
  - **Files:**
    - with word and without word;
    - 400, 512 and 1024 px, transparent PNG;
    - the app icon (`.ico`, multi-size).
  - **Generator:** `tools/mkicon.py` in the template, drawn with Python/Pillow. Change it for the new design, or write a new drawing script. Never use a stock or AI image of someone else's logo.

---

## 2. YOUR FIRST REPLY: ask for everything at once

Before writing any code, ask the owner every question below in **one message**. Use the multiple-choice question tool for the choices (up to 4 questions per call; call it again for more). Then list the text questions in plain numbered form so the owner can answer them in one reply.

Show sensible defaults in brackets, so the owner can simply say "default". Don't start building until the **must** items are answered. Items marked *(can come later)* may arrive during the build, and you must ask again for them before the final release.

### A. The product (must)
1. **Product name** – always "STUDIO X <NAME>"? Short **logo word** of 2–4 letters (like POS, OBM)? And the long name (like "Online Business Manager")?
2. **What the software is for:** the business problem, and who uses it (type of business, size, one person or many staff).
3. **Full feature list:** all features at once. Ask for their workflow step by step (what happens first, next, last). Offer your own suggestions after you read the list.
4. **Data the customer enters or imports:** Excel/CSV import? Barcode scanner? Printing (A4, thermal receipts, labels)? Photos?
5. **Who is the customer's customer?** (Shows whether messages, invoices or WhatsApp buttons are needed.)
6. **Languages** [English only for now] and **currencies** [multi-currency; the business chooses its own].
7. **Link with other STUDIO X products?** [No, separate for now.]

### B. Brand (must)
8. **Colour theme and logo idea** for this product. Both must be different from POS (navy/teal) and OBM (royal purple). Does the owner have a colour or symbol in mind? If not, say you will show 2–3 colour families and 3 logo concepts based on the OBM reference design.
9. **Support email** [studioxpos@gmail.com].

### C. Selling (must, except where marked)
10. **Price** in USD, and the price on the other website if different. One-time payment [yes] or subscription?
11. **Gumroad product:**
    - Has the owner made the product on Gumroad yet? If not, explain the steps (section 8.3).
    - **Product ID** *(can come later, but it is needed before the release build)*. Ask for it **typed as text**, never as a screenshot: capital I and small l look the same.
    - **Product page link** (`https://studioxpos.gumroad.com/l/<code>`) *(can come later)*.
12. **The other website:**
    - Its address and the product's buy-page link.
    - How customers pay there.
    - How they will get their licence key: [default: the customer sends the **Computer ID** + payment proof → the owner makes a key with the private generator]. Or does the website's shop issue keys itself (e.g. Lemon Squeezy, Paddle, WooCommerce licence plugin)? If so, get the shop's name; it needs its own licence check in the program.
13. **Activations per Gumroad key** [2 computers, re-checked about every 21 days].
14. **Multi-computer:** is it needed for this product [yes – extra computers on the office network, sold as an upgrade key]? What should extra computers be called on screen ("tills", "extra computers", "counters"…)?
15. **Refund policy** [7-day money-back guarantee].

### D. Marketing (must)
16. **Demo business** for screenshots [an invented business for this product's trade, in $, e.g. "Main Street Market"].
17. **YouTube:** the channel's name, and any words they always use? (You will write the title, description, tags and 3 thumbnail options.)
18. **Video script:** should you write it [yes – up to 1 minute], or will the owner send one?

### E. Stress test (ask now, confirm again later)
19. **Size of the biggest realistic customer** [3 years of a very busy business]. Write it out with numbers for this product, e.g. "60,000 customers, 160,000 orders".
20. Tell the owner that **before the final setup is delivered you will ask for a time** to run the stress test (section 11). Ask now if they already know when.

After the answers arrive, reply with a short **plan in simple words**: screens, main features, colour preview, and the list of things you will deliver. Then start building straight away. Don't wait for approval unless an answer was unclear or two answers conflict.

---

## 3. Order of work (keep the task list updated)

1. Kick-off questions (section 2) → short plan.
2. New logo concepts (OBM logo as reference) in 2–3 colour options → owner picks → final logo files, icon and HEX colour list.
3. Build the product on the platform template (sections 4–9).
4. Internal tests: every screen, every feature, no page errors (section 9).
5. Marketing and listing text:
   - Gumroad product page text (section 8.4);
   - 7 cover images + 600 × 600 thumbnail;
   - YouTube title, description, tags and 3 thumbnails;
   - 1-minute video script.
6. **Ask the owner for the stress-test date and time** → schedule it → build the **Gumroad release setup** → run the stress test **on that exact release** (section 11) → fix → report.
7. Make the guides and the video UI images **from the final release build**.
8. Deliver the final package (section 12) and write this product's own handover file.

Send drafts as soon as they are useful (logo options, first screenshots, cover drafts), so the owner can redirect early.

---

## 4. The platform (reuse it from the OBM template)

Unzip `StudioXOBM-source-v1.0.0.zip`. Keep the platform parts, remove the OBM business screens, and build the new product's screens in the same style.

### 4.1 How the program works
- **One Windows exe written in Go**, with no installer framework. The same exe:
  - installs itself into `%LOCALAPPDATA%\Programs\<App Name>`;
  - makes Start menu and desktop shortcuts and an uninstall entry;
  - runs the program.
- The exe embeds the `web/` folder (plain HTML, CSS and JavaScript, no framework) and serves it on `127.0.0.1:<port>` with a secret `X-Token` header.
- It opens **Microsoft Edge in app mode** (`--app`, a window with no address bar), or Chrome if Edge is missing. When the window has not pinged for about 3 minutes, the program closes.
  - If the owner asks why Edge: every Windows 10/11 computer has it. It gives a modern window without installing anything extra, and it is a common way to build desktop programs.
- **Data:**
  - stored in `%APPDATA%\<App Name>` as JSON records held in memory;
  - each change is written to a journal file, and the journal is compacted from time to time;
  - recovery after a crash or power cut;
  - record-level merge (`merge3` / `additive()` in both `store.go` and `web/js/sync.js`; **both copies must stay identical**).
- **Front-end pattern:** `KEYS` (data lists), `DB`, `VIEWS`, `go(view)`, `openModal()`/`closeModal()`, `toast()`, `save()`, `can(permission)`, `logAct()`.
- **Index lookups** (`byId`, grouped indexes) instead of searching big lists in loops (see 9.3).
- **Editions:**
  - `edition_direct.go` – sold with licence keys; has its own installer and updater;
  - `edition_store.go` – Microsoft Store, build tag `store`;
  - add `edition_website.go` (build tag `website`) for the **other-website setup** (section 7.4).

### 4.2 Names to change for every new product (search the whole template)

| Setting | OBM value | New product |
|---|---|---|
| `AppName` | STUDIO X OBM | STUDIO X <NAME> |
| `ExeName` | StudioXOBM.exe | StudioX<NAME>.exe |
| Setup file | StudioXOBM-Setup.exe | StudioX<NAME>-Setup.exe |
| Data folder | %APPDATA%\STUDIO X OBM | %APPDATA%\STUDIO X <NAME> |
| Backup folder | Documents\STUDIO X OBM Backups | Documents\STUDIO X <NAME> Backups |
| Backup file prefix / wrapper | `StudioXOBM_…json.gz`, `"app":"studiox-obm"` | `StudioX<NAME>_…`, `"studiox-<name>"` |
| Uninstall key | StudioXOBM | StudioX<NAME> |
| App port | 47242 | **next free: 47252** |
| Multi-computer port (TCP + UDP) | 47243 | **47253** |
| Discovery word | SXOBM-FIND | SX<NAME>-FIND |
| Test env variables | SXOBM_* | SX<NAME>_* |
| Licence message prefix | `SXOBM1\|` | `SX<NAME>1\|` |
| Licence public key | OBM's | **new key pair** (section 7.2) |
| Gumroad product ID / buy link | OBM's | the owner's new values |
| Generator name / CSV | STUDIO X OBM Licence Generator.exe / STUDIO X OBM licences.csv | STUDIO X <NAME> … |
| Order or document numbers on extra computers | ORD2-1001 | <PREFIX>2-1001 |

**Ports already taken:**
- Fine Fair: 47231;
- POS: 47232 / 47233;
- OBM: 47242 / 47243;
- OBM's second test instance: 47262.

Use the next free pair (47252 / 47253, then 47272 / 47273…) and record it in the new handover. Two STUDIO X programs must be able to run on the same computer at once.

**Do not change:** the Computer ID salt `SXPOS|machine|`. It is kept on purpose so a customer sees **one Computer ID for every STUDIO X product**.

**The OBM email mix-up:** a blind find-and-replace once turned the support email into `studioxobm@gmail.com`. After renaming, search for the email and fix it.

### 4.3 Standard screens and procedures every product keeps
- **Activation screen** (first start):
  - paste a Gumroad key or a STUDIO X key;
  - the Computer ID is shown in a box with a Copy button;
  - "Buy a licence" button (opens the Gumroad page, or the website page in the website edition);
  - links to the EULA and Privacy Policy;
  - support email.
- **First-run setup:**
  - business name, logo, phone, address, currency, country calling code;
  - Admin name, username and password;
  - a required tick for "I agree to the Licence Agreement and Privacy Policy";
  - a **recovery code** for the Admin password (the owner must confirm "I have saved it").
- **Users:**
  - roles Admin / Main user / Sub user, with a tick-box permission list per user;
  - menus and buttons hidden when not allowed;
  - lock screen and sign out;
  - **Activity log** of who did what.
- **Settings tabs:** Business · (product-specific tabs) · Currencies · Printing · **Backup & restore** · Users · **Multi-computer** · Activity log · **Software update** · My account. Demo data and "Erase all" are in a safe corner; Erase all requires typing **DELETE**.
- **About page:**
  - version, licence details (type, key or number, Computer ID, computers allowed);
  - "Buy a licence" / "Buy multi-computer upgrade" buttons;
  - Legal (EULA, Privacy);
  - support email.
- **Software update:** Settings → Software update → "Choose update file…" → pick the new Setup file. The program backs up first, closes, updates and reopens. Double-clicking the new Setup file does the same.
- **Reports:** a period selector (today / 7 days / 30 days / month / year / all time / custom), with **Excel, CSV, PDF and Print** for every report. "All time" starts at the first record, not at the year 2000.
- **Excel/CSV:** `sheets.go` reads and writes .xlsx and CSV with the Go standard library only. npm packages cannot be installed in the build workspace.
  - Imports guess the columns and let the user correct them.
  - A file chooser needs a real button click.
- **Printing and PDF:** A4 documents, 80 mm thermal receipts and labels where the product needs them; barcodes are drawn in code.
- **Keyboard shortcuts** for busy screens (F2 new, F3 find, Esc closes windows).
- **Demo data** button that fills realistic data for trying the program, used for screenshots and tests. Stock or quantities must never go below zero in the demo.

---

## 5. Backups (keep exactly as in OBM)

- **Automatic local backups:**
  - **Hourly** (skipped if nothing changed), kept 7 days (168 files);
  - **Daily**, kept about 4 months (120 files);
  - saved in `Documents\STUDIO X <NAME> Backups\Hourly|Daily` as compressed `.json.gz`, with product images in a sibling "Images" folder.
- **Google Drive backup through the customer's own Google Drive** (no Google login inside the program, no API keys):
  - Google Drive for desktop makes a "My Drive" folder (G:\My Drive, another drive letter, or under the user folder);
  - the program **finds it automatically** (`detectDrive()`) or lets the user choose it ("Choose your Google Drive folder…");
  - backups are copied into `My Drive\STUDIO X <NAME> Backups`;
  - if the folder is missing, the message says "Is Google Drive for desktop running?".
- **"Back up now"** button, and **"Save a copy to a USB drive"**: one zip with the data and every image.
- **Restore:** choose a backup file → confirm → the current data is backed up first → restore → the program reloads. A restore is blocked on extra computers (only the main computer restores).
- Before every update and every restore, a backup is made automatically.
- The Backup & restore screen shows the folder paths, last backup times and an "Open folder" button.

---

## 6. Multi-computer (keep exactly as in OBM / POS)

- **One main computer holds the data.** Extra computers on the same office network connect to it; no internet is needed.
- **Licence:** a STUDIO X **multi-computer key** (type 2) for the **main computer's** Computer ID, with the number of extra computers (1–250). It is also a full licence for the main computer. Extra computers need no key.
- **Gumroad upgrade product (optional):**
  - a second Gumroad product, "STUDIO X <NAME> – Multi-computer upgrade";
  - versions named with a number ("2 computers", "5 computers"); the program reads the first number;
  - its product ID goes into `gumroadUpgradeProductID` (`gumroad.go`) and its link into `DEV.upgradeUrl` (`web/js/about.js`).
- **Setting it up:**
  1. On the main computer: Settings → Multi-computer → paste the key → turn sharing **On** (allow Windows Firewall for **Private** networks) → **Make a PIN** (6 digits, one use, 10 minutes).
  2. On each extra computer: install → "Connect to the main computer →" → pick the business (found automatically by UDP discovery) or type its address → enter the PIN → sign in.
- **Technical:**
  - the main computer listens on TCP + UDP `<port+1>`;
  - extra computers pass data calls to the main computer and keep an **outbox** if it is briefly off;
  - each extra computer has its own number series (`<PREFIX>2-1001`);
  - quantities that are added up (stock and similar) merge correctly with `additive()`;
  - live refresh when another computer saves;
  - backup and restore are blocked on extra computers.

---

## 7. Activation and licence keys

### 7.1 Gumroad keys (automatic, for Gumroad buyers)
- Gumroad emails a key (`XXXXXXXX-XXXXXXXX-XXXXXXXX-XXXXXXXX`).
- The program calls `POST https://api.gumroad.com/v2/licenses/verify` with `product_id`, `license_key` and `increment_uses_count`. These are form fields; **no access token**.
- Rules (`gumroad.go`):
  1. Check first without counting.
  2. Refuse if the purchase was refunded, charged back, or disputed and not won, or if `uses ≥ 2` (the activations setting).
  3. Then check again with `increment_uses_count=true`.
  4. Re-entering the key on the same computer does not count again.
  5. The activation is tied to the Computer ID.
- **Re-check** about every 21 days when online. Only a definite answer (refunded, disabled, unknown key) stops the licence. **Having no internet never stops it.** The owner stops a key by disabling it in Gumroad.
- **Never put the seller's private Gumroad access token inside the program.**
- If a key has used all its activations: the customer emails the receipt, and the owner makes a STUDIO X key for the new Computer ID.

### 7.2 STUDIO X keys (manual, from the private generator)
- For cash and bank-transfer sales, website sales (default), replacements and multi-computer upgrades.
- **Computer ID:** 12 characters `XXXX-XXXX-XXXX`, from the Windows MachineGuid plus a check character. The salt `SXPOS|machine|` is the same for every product.
- Keys are **Ed25519 signatures** (Crockford base32) over `SX<NAME>1|<ComputerID>|<payload>`.
  - v1 payload = licence number + issue date;
  - v2 adds the number of extra computers.
- **For every new product:**
  1. Generate a **new random 32-byte seed** (the private key). Never reuse another product's seed.
  2. Put the **public key** in the app (`main.go` → `licPubHex`).
  3. Put the seed only in the generator (`seed.go`) and in the PRIVATE zip.
  4. Use a test seed for automated tests (`tests/testkey`). It must not be the real seed.
  5. Check that a POS or OBM key is **refused** by the new product, and the other way round.
- **Generator** (from `StudioX-LicenceGenerator-TEMPLATE-no-secret.zip`):
  - a console exe, "STUDIO X <NAME> Licence Generator.exe";
  - asks for: Computer ID → licence type 1 (one computer) or 2 (multi-computer + how many) → customer name, phone, note (payment details);
  - copies the key automatically and logs it in `STUDIO X <NAME> licences.csv` next to the exe (licence numbers start at 5000).
  - Build it: `GOOS=windows GOARCH=amd64 go build -o "STUDIO X <NAME> Licence Generator.exe" .`
- **Business rule for the owner:** never make a key without a matching payment. One payment = one key. Replacements only for the same customer, checked in the CSV.
- **Secret handling:**
  - the seed never goes in the source zip, the handover, a screenshot or a chat message;
  - before delivering, search the source zip for the seed (it must not appear).

### 7.3 Activation guide content (the PDF – section 12)
1. Download and run the Setup.
   - Windows SmartScreen: **More info → Run anyway** (the program is not code-signed).
   - The installer question shows the EULA and Privacy Policy.
2. Copy the key from the Gumroad receipt → paste → **Activate**. Internet is needed once.
3. Or, for STUDIO X keys: copy the Computer ID → send it with the payment proof to the support email → paste the received key.
4. First-run setup and saving the recovery code.
5. Backups and the Google Drive set-up.
6. Multi-computer set-up: main computer and extra computers, firewall, PIN.
7. Moving to a new computer, updates, uninstalling.
8. Problems and fixes: key used on 2 computers, no internet, firewall, Edge missing.
9. Support email and the 7-day refund.

### 7.4 Two setup files: Gumroad and other website
- **Gumroad setup** – `StudioX<NAME>-Setup.exe`:
  - Gumroad product ID inside;
  - "Buy a licence" opens the Gumroad page;
  - accepts **Gumroad keys and STUDIO X keys**.
- **Website setup** – `StudioX<NAME>-Setup-Website.exe`:
  - built from **the same source** with the build tag `website` (`edition_website.go`): `GOOS=windows GOARCH=amd64 go build -tags website -ldflags "-H windowsgui -s -w" -o dist/StudioX<NAME>-Setup-Website.exe .`
  - "Buy a licence" opens the **website's** buy page;
  - the activation screen explains the website's way of getting a key: by default, send the Computer ID + payment proof to the support email;
  - accepts **STUDIO X keys**. Gumroad keys are turned off unless the owner wants both.
  - If the website's shop issues its own keys (Lemon Squeezy, Paddle, WooCommerce…), add that shop's licence check in the same careful way as `gumroad.go`: no secret tokens in the app, 2 activations, re-check, refunds stop it.
- Same data format, same backups, same version number. A customer can switch between the two setups without losing data.
- Each Windows build gets a resource file with the icon and version: `python3 tools/mksyso.py web/icon.ico rsrc_windows_amd64.syso <version>`.

---

## 8. Gumroad – listing and product page

### 8.1 Legal documents (in the app, version 1.0 with the release date)
- **EULA:**
  - licensed, not sold;
  - one computer (Gumroad key: 2 activations);
  - multi-computer for the stated number in the same business;
  - no sharing, copying or reverse engineering;
  - online licence checks;
  - **7-day money-back guarantee**;
  - the customer owns and backs up their data;
  - "as is", liability limited to the price paid;
  - Sri Lankan law; contact = support email.
- **Privacy policy:**
  - data stays on the customer's computers;
  - internet is used only for the licence check (and whatever this product's features open, such as WhatsApp links);
  - the office network is used only for extra computers;
  - optional Google Drive backups through the customer's own Drive;
  - STUDIO X keeps only licence records and emails;
  - no tracking or analytics.
- Shown at:
  - first-run setup (required tick);
  - the activation screen;
  - the connect screen;
  - About → Legal;
  - the installer question.
- Tell the owner in one line that a lawyer should review them, and that a copy can go on the Gumroad page or website.

### 8.2 Gumroad settings the owner must set
- Digital product, price in USD.
- **"Generate a unique license key per sale" ON**; "Allow customers to choose number of seats" OFF.
- Refund policy: 7 days. Seller name: STUDIO X.
- Content files:
  - the **Gumroad setup** exe;
  - the Installation & Activation Guide PDF;
  - the User Guide PDF.

### 8.3 Making the product on Gumroad (steps to give the owner, in simple words)
1. Gumroad → Products → New product → Digital product → name and price → Next.
2. Turn on "Generate a unique license key per sale".
3. Copy the **product ID** from the licence-key section and send it **as typed text**.
4. Copy the product page link.
5. Later: upload the files, covers, thumbnail and text from section 8.4, then publish.
6. **Test purchase:**
   1. make a 100%-off discount code;
   2. "buy" the product;
   3. install the Gumroad setup and activate with the key;
   4. delete or disable the code.

   The Gumroad API cannot be reached from the build workspace, so this test is the real check.

### 8.4 Product page text to deliver (one ready-to-paste text file, plus the same text in the chat)

| Field | Content |
|---|---|
| **Name** | STUDIO X <NAME> – <long name> |
| **URL code** | suggest a short one (OBM used `/l/OBM`) |
| **Price** | as agreed (USD) |
| **Summary** (short line under the name / "summary of description") | 1–2 sentences with the main promise |
| **Description** | Headline → short intro (the problem, then the solution) → feature groups with emoji headings and bullets → "Why STUDIO X <NAME>" (offline, data stays with you, backups, one-time payment, multi-computer) → **What you get** → **Licence** → **Requirements** (Windows 10/11, 64-bit, Edge, internet once to activate) → **Refund** (7 days) → **Support** (email) → final call to action |
| **Additional details** (label → value, one benefit per row) | Platform · Licence · Internet · Includes · Updates · Refund · Support |
| **Button text** (≤ 26 characters) | e.g. "Download STUDIO X <NAME>" |
| **Receipt message** (≤ 500 characters) | thank you → download and run (SmartScreen: More info → Run anyway) → copy the licence key from this receipt → paste and Activate (internet once) → guides included → support email → 7-day money-back guarantee |
| **Cover images** | 7 images, 1920 × 1080 (section 10) |
| **Thumbnail** | 600 × 600 |
| **Tags / category** | Software, Business, Windows… |

No personal name anywhere, the correct email, and no claims that were not tested.

---

## 9. Building and testing (in the cloud workspace)

### 9.1 Build commands
- Icons: `python3 tools/mkicon.py web <preview.png>` (edit the colours, the word and the stroke colour first).
- Windows resource: `python3 tools/mksyso.py web/icon.ico rsrc_windows_amd64.syso <version>`.
- Gumroad setup: `GOOS=windows GOARCH=amd64 go build -ldflags "-H windowsgui -s -w" -o dist/StudioX<NAME>-Setup.exe .`
- Website setup: the same with `-tags website` and `-Setup-Website.exe`.
- Linux test build: `go build -o tests/<short> .`, plus `tests/testkey`.
- Run `gofmt` before building. Keep `go test ./...` passing.

### 9.2 Automated tests (Playwright + Chromium on Linux, see `tests/` in the template)
- `h.js` helpers (start the app on a test port, fresh data folder, log in).
- A full test that opens every page, tab, report and window with the demo data, with **zero page errors**.
- A flow test of the real business workflow (typing in the forms, imports, exports, permissions).
- Multi-computer test: main computer + extra computer on a second port; discovery, PIN, licence limit, data from both, outbox when the main computer is off.
- Gumroad test against a fake Gumroad server: valid, refunded, disputed, 2 activations used, re-check.
- Legal test.
- A file chooser only opens after a **real click** on a real button. Use the `SX<NAME>_TEST_PICK` environment variable for test file paths.

### 9.3 Speed rules (learnt in the OBM stress test – follow them from day one)
- Never search a big list inside a loop. Use index maps (`byId`, grouped indexes) that rebuild when the data changes (a `DATAV` counter bumped in `save()` and on remote changes).
- Sort with one shared `Intl.Collator` (`sortBy`), never `localeCompare` with options inside sorts.
- Group report data once with `bucketize()`; don't filter the whole list for each day or month.
- Pages and long lists use paging; exports stream all rows.
- Lists that only grow are checked in the background (`GROWING` in `sync.js`).

### 9.4 Things that don't work in the build workspace (don't waste time)
- npm installs are blocked → only the Go standard library and code already in the template.
- Full Chrome `--headless=new` hangs. For PDFs, use Playwright `page.pdf()` or the headless shell at `/opt/pw-browsers/chromium_headless_shell-*/chrome-headless-shell-linux64/chrome-headless-shell`.
- The Gumroad API is unreachable → fake server in tests; the owner does the real test purchase.
- Fonts: Poppins at `/usr/share/fonts/truetype/google-fonts/` has Regular, Medium and Bold only. Map weights 600–900 to Bold, or text falls back to a serif font.
- No real Windows here. If the owner's computer is linked to the chat, the real installer can be tried there. Otherwise list what still needs a real-Windows check (installer, firewall prompt, printers, Drive folder detection, links opening real apps).

---

## 10. Marketing to produce

Use the scripts in the template: `tools/covers-make.js`, `tools/ytthumb.js`, `tools/guides/`, `tests/shots.js`, `tests/videoshots.js`, `tests/usd.js`. Adapt them to the new product's colours and screens.

| Asset | Size / format | Rules |
|---|---|---|
| **Logo** | 400 / 512 / 1024 px PNG, with and without the word, + `.ico` | **new design for each product**, OBM logo as reference (section 1) |
| **Colour codes** | HEX table | logo gradient, X strokes, app accent / hover / light, sidebar, sign-in gradient, marketing background, status colours |
| **7 cover images** | 1920 × 1080 PNG | product-colour gradient + faint 64 px grid; logo + name top left; UPPERCASE eyebrow; big Poppins headline with 1–3 accent words; sub-line; 4 outline "chips"; real screenshots in a window frame on the right, sometimes with a second zoomed window or a white callout card; footer line. Cover 1 = hero (dashboard); the others = the 6 strongest features. Prices in $. |
| **Gumroad thumbnail** | 600 × 600 PNG | logo + name, headline, chips, dashboard screenshot, callout card |
| **YouTube title** | ≤ 100 characters, key words in the first 60 | "STUDIO X <NAME> – <what it is> Software for Windows \| <main benefits>" |
| **YouTube description** | ready to paste | first line hook + **"Get the software here: <Gumroad link>"** near the top and again at the end; feature list with emoji; "Why STUDIO X <NAME>"; support email; closing slogan "STUDIO X – smarter software for everyday business."; 5–8 hashtags. Add chapter times if the owner gives the video section times. |
| **YouTube tags** | comma-separated, ≤ 500 characters in total | product name, brand, what it does, who it is for, Windows / offline / one-time payment |
| **YouTube thumbnails** | 1280 × 720 PNG, < 2 MB, **3 options** | huge 3–5 word UPPERCASE headline readable on a phone; brand line "STUDIO X <NAME>" + **"<Category> Software"** under it; one big real screenshot (tilted window); a few white tag stickers; **no price or payment captions**. Suggest YouTube's "Test & compare" to try all 3. |
| **Video script** | `.txt`, **up to 1 minute** (about 130–150 spoken words) | hook (problem) → "Meet STUDIO X <NAME>" → 4–6 feature beats → offline / data stays with you / backups / no monthly fee → closing slogan + "Get it on Gumroad". For each section: timing, voice-over line, on-screen text, and the **UI image folder** to show. |
| **Video UI images** | **3840 × 2160 PNG**, real screens | grouped in numbered folders **matching the script sections** (`01-…`, `02-…`); `SHOT-LIST.txt` maps each folder to its script line; one zip. Demo business in $, made-up names, no private paths (replace any shown folder path with a normal Windows path such as `C:\Users\Office\Documents\…`). Browser context 1600 × 900 at deviceScaleFactor 2.4. |
| **Installation & Activation Guide** | A4 PDF | cover in the product colour with a screenshot; contents page with correct page numbers; numbered steps; tip / warning / note boxes; table headers in the product colour; footer with title and page number; content as in 7.3 |
| **User Guide** | A4 PDF | the same style; every screen and feature with real screenshots, in the order a new user works |

Before delivering, **look at every image yourself** at full size: overlaps, cut-off text, wrong currency, empty screens, negative numbers, private paths, serif-font fallback.

---

## 11. STRESS TEST – ask for the time, then run it on the Gumroad release only

**Before you deliver the final setup files, ask the owner:**
> "The program is ready. Before I give you the final setup files, I need to run the stress test on the exact Gumroad release. It takes about <estimate>. When should I run it? (Now, or a date and time – Sri Lanka time.)"

- If they pick a later time, schedule it in this chat with the scheduling tool (send_later / scheduled task), confirm the time in Sri Lanka time, and carry on with other work (guides, video images) until then. If no scheduling tool exists, say so and run it when the owner next replies.
- **"Gumroad release setup only" means:**
  1. Freeze the version number and source. Put the real Gumroad product ID and buy link in.
  2. Build `StudioX<NAME>-Setup.exe`. This is the file that will go on Gumroad.
  3. Record its **SHA-256** and size.
  4. Run the stress test on **that same build**:
     - **In the cloud workspace:** build the Linux test binary from the identical frozen source (same commit, same embedded `web/` – compare a hash of `web/`). Differences allowed: operating system and test ports only.
     - **On the owner's Windows computer, if this chat is linked to it:** also install the release exe there, load the big data set, and time the main screens.
  5. **Never** stress-test a debug build, an older build or the website setup. The website setup is built afterwards from the identical source with only the `website` tag added.
- **What the stress test does** (as `tests/genbig.js` + `tests/t_big.js`):
  - Generate the biggest realistic customer from the kick-off answer: years of data, in the hundreds of thousands of records (OBM: 160,000 orders, 62,000 customers, 12,000 product variants, 245,000 stock movements; a 314 MB data file).
  - Time and record:
    - opening the program;
    - every page;
    - every report over the full period;
    - search;
    - the biggest import (1,000 rows);
    - Excel export of everything;
    - backup (size and time);
    - restore;
    - multi-computer with many records;
    - memory use.
  - **Targets:** program opens in under ~10 s; each page and report in under ~1.5 s; no freezes, no errors, no data loss after restart.
  - Fix anything slow (use the rules in 9.3), **rebuild the release, record the new SHA-256, and run the stress test again**. The delivered exe must be the one that passed.
- Report the results to the owner in a short, simple table (what was tested, how long it took, passed / fixed). Put the full numbers in the handover.
- If anything changes after the stress test, the stress test must be run again on the new release before delivery.

---

## 12. Final delivery (after the stress test passes)

Send each file with the file-sending tool, with a one-line caption, and also put them all in one folder. Use these file names, with `<NAME>` and the version filled in:

| # | File | Notes |
|---|---|---|
| 1 | `StudioX<NAME>-Setup.exe` | **Gumroad setup** – the exact stress-tested release (give its SHA-256) |
| 2 | `StudioX<NAME>-Setup-Website.exe` | **Other-website setup** – same source, `website` edition |
| 3 | `StudioX<NAME>-source-v<version>.zip` | Full source, tests and marketing scripts. **Must not contain the seed** – check before sending. |
| 4 | `STUDIO_X_<NAME>_-_Handover.md` | This product's own technical handover, like OBM's: decisions, names / ports / IDs, data model, screens, build, tests, stress-test results, what still needs real-Windows checks, next steps |
| 5 | `StudioX-<NAME>-LicenceGenerator-PRIVATE.zip` | Generator exe + source + seed. Tell the owner: **private – keep it safe and backed up, never share it.** |
| 6 | `STUDIO-X-<NAME>-Installation-and-Activation-Guide.pdf` | Section 7.3 |
| 7 | `STUDIO-X-<NAME>-User-Guide.pdf` | Every feature with real screenshots |
| 8 | `STUDIO-X-<NAME>-Video-Script.txt` | Up to 1 minute, with sections that match the UI folders |
| 9 | `STUDIO-X-<NAME>-video-UI-4K.zip` | 3840 × 2160 screens grouped by script section + `SHOT-LIST.txt` |

Also delivered earlier in the chat, and resent in the final folder:
- logos;
- HEX colour list;
- 7 covers + 600 × 600 thumbnail;
- `Gumroad-product-page.txt` (section 8.4);
- `YouTube-title-description-tags.txt`;
- 3 YouTube thumbnails (1280 × 720).

Finish with a short message: what was delivered, the one thing the owner should do next (the Gumroad test purchase with a 100%-off code), and what still needs checking on a real Windows computer.

---

## 13. Quick checklist before saying "done"

- [ ] No personal name anywhere (search the code, PDFs, image text and file metadata). Support email correct everywhere.
- [ ] New key pair; seed only in the PRIVATE zip; POS / OBM keys refused; new keys accepted.
- [ ] Unique ports, discovery word, data and backup folders; runs next to POS and OBM on the same computer.
- [ ] Gumroad product ID and link in the Gumroad setup; website link in the website setup.
- [ ] Backups (hourly, daily, Google Drive, USB zip, restore) all work.
- [ ] Multi-computer works (PIN, discovery, outbox, licence limit).
- [ ] All tests pass with zero page errors; stress test passed **on the delivered Gumroad release** (SHA-256 matches).
- [ ] Every image checked by eye: $, made-up names, no private paths, correct fonts.
- [ ] Guides have correct page numbers and current screenshots.
- [ ] This product's own handover written and delivered.
