const {img, steps, tip, warn, note, table, k, kbd, dialog, ch, cover, build} = require('./lib.js');

const body = `
${ch('Before you start', 'STUDIO X OBM is installed on a Windows computer and works without the internet. This chapter lists what you need.', 'What you need · What you get')}
<h2>What you need</h2>
${table(['', 'Needed'], [
  ['Computer', 'A Windows 10 or Windows 11 computer (64-bit). 4 GB of memory (RAM) or more is recommended.'],
  ['Microsoft Edge', 'Already part of Windows. STUDIO X OBM uses it to show its screens – it works fully offline. (Google Chrome is used if Edge is missing.)'],
  ['Internet', 'Only once, to activate your licence key. After that the program works offline. When the computer is online, the licence is checked again about every 3 weeks.'],
  ['Printer (optional)', 'A normal A4 printer for invoices and label sheets, and/or a thermal label printer for shipping labels (for example 100 × 150 mm).'],
  ['Google Drive (optional)', 'The free <b>Google Drive for desktop</b> app, if you want automatic copies of your data in your Google Drive.'],
  ['Extra computers (optional)', 'For more than one computer in the same office: the <b>multi-computer upgrade</b> and a local network (the same Wi-Fi router or network cable).']
])}
<h2>What you get</h2>
<ul><li><b>StudioXOBM-Setup.exe</b> – the installer (one file, about 8 MB).</li>
<li><b>A licence key</b> – in your Gumroad receipt, or from STUDIO X if you paid by bank transfer or cash.</li>
<li><b>This guide</b> and the <b>User Guide</b>.</li></ul>
${note('<p>One licence key works on <b>up to 2 computers</b> (for example your computer and a new one later). For several computers that work <b>together</b> in the same office, see chapter 9, “Using more than one computer”.</p>')}

${ch('Download the program', 'Your Gumroad receipt email has the download button and your licence key.', 'From the Gumroad receipt')}
${steps([
  'Open the receipt email from Gumroad (also in your Gumroad library at <b>gumroad.com/library</b>).',
  'Click the <b>Download STUDIO X OBM</b> button and download <b>StudioXOBM-Setup.exe</b>. It is saved in your <b>Downloads</b> folder.',
  'Keep the email: the <b>licence key</b> is shown in it (it looks like <span class="kbd">XXXXXXXX-XXXXXXXX-XXXXXXXX-XXXXXXXX</span>).'
])}
${tip('<p>Bought directly from STUDIO X? You receive the Setup file by email or WhatsApp. Your licence key is made for your computer – see chapter 4.</p>')}

${ch('Install STUDIO X OBM', 'Installing takes less than a minute. You do not need to be a Windows administrator.', 'Windows protection message · Setup')}
${steps([
  'Double-click <b>StudioXOBM-Setup.exe</b> (in your Downloads folder).',
  'Windows may show a blue box: <b>“Windows protected your PC”</b>. This is normal for new programs from small companies. Click <b>More info</b>, then click <b>Run anyway</b>.',
  'STUDIO X OBM asks if you want to install it. Click <b>Yes</b>.',
  'A message says that STUDIO X OBM is installed. Click <b>OK</b>. The program opens by itself.'
])}
${dialog('Windows protected your PC', '<p style="margin:0">Microsoft Defender SmartScreen prevented an unrecognised app from starting…<br>→ click <b>More info</b> → click <b>Run anyway</b></p>')}
${dialog('STUDIO X OBM Setup', '<p style="margin:0">Install STUDIO X OBM on this computer?<br>A shortcut will be added to your Desktop and Start menu.<br>By installing, you agree to the STUDIO X OBM Licence Agreement and Privacy Policy (shown in the program under About).<br>→ click <b>Yes</b></p>')}
${dialog('STUDIO X OBM Setup', '<p style="margin:0">STUDIO X OBM is installed! You can open it any time from the “STUDIO X OBM” icon on your Desktop.<br>→ click <b>OK</b></p>')}
<h2>Opening the program later</h2>
<p>Double-click the <b>STUDIO X OBM</b> icon on your Desktop, or open the <b>Start</b> menu and type <b>STUDIO X OBM</b>.</p>
${note('<p>The program opens in its own window. You may see the Microsoft Edge logo on the taskbar – that is normal: STUDIO X OBM uses Edge to show its screens. No internet is used for this, and your data stays on your computer.</p>')}
${tip('<p>To close STUDIO X OBM, close its window. It saves everything and makes a backup first.</p>')}

${ch('Activate your licence', 'The first time STUDIO X OBM opens, it asks for your licence key.', 'Gumroad key · Key from STUDIO X · Common messages')}
<div class="two"><div>
<h2>A. Bought on Gumroad</h2>
${steps([
  'Make sure the computer is connected to the internet.',
  'Copy the licence key from your Gumroad receipt (select it and press ' + kbd('Ctrl') + ' + ' + kbd('C') + ').',
  'Click in the <b>Licence key</b> box and press ' + kbd('Ctrl') + ' + ' + kbd('V') + ' to paste it.',
  'Click <b>Activate</b>. After a few seconds you see <b>Activated ✔</b>. Click <b>Continue</b>.'
])}
<h2>B. Paid STUDIO X directly</h2>
${steps([
  'Click <b>Copy</b> next to the <b>Computer ID</b> (12 letters and numbers).',
  'Send the Computer ID and your payment slip to <b>studioxpos@gmail.com</b> (or by WhatsApp).',
  'You receive a licence key made for this computer. Paste it in the <b>Licence key</b> box and click <b>Activate</b>. No internet is needed for this kind of key.'
])}
</div><div>${img('i-activation', 'The activation screen', '')}</div></div>
<div class="two"><div>${img('i-activation-key', 'The licence key pasted in the box')}</div><div>${img('i-activated', 'Activation finished')}
${note('<p>A Gumroad key works on <b>2 computers</b>. Entering it again on the same computer (for example after reinstalling the program) does not use up an activation.</p>')}</div></div>
<h2>Messages you may see</h2>
${table(['Message', 'What to do'], [
  ['<b>This licence key is not complete</b>', 'Copy the whole key again – all four groups (Gumroad) or every group (STUDIO X key).'],
  ['<b>That license does not exist</b>', 'The key has a typing mistake or is for a different product. Copy it from the receipt again.'],
  ['<b>…has already been activated on 2 computers</b>', 'Your key was used on 2 computers already. Email studioxpos@gmail.com with your receipt to move it to this computer.'],
  ['<b>No internet / could not reach Gumroad</b>', 'Connect to the internet and click Activate again.'],
  ['<b>This licence key is not for this computer</b>', 'A key from STUDIO X works only on the computer whose Computer ID it was made for. Send this computer’s ID to STUDIO X.'],
  ['<b>…this purchase was refunded</b>', 'The purchase was refunded, so the licence has stopped. Contact STUDIO X if this is a mistake.']
])}
${warn('<p>If you reinstall Windows or change the computer, the <b>Computer ID changes</b>. A Gumroad key still works on a second computer; a key from STUDIO X must be made again for the new Computer ID – just email us.</p>')}

${ch('First-time setup', 'After activation, you set up your business and the Admin account. You can change everything later in Settings.', 'Business details · Admin account · Recovery code')}
<div class="two"><div>
${steps([
  'Type your <b>business name</b> (shown on invoices, labels and reports). Click the picture box to add your <b>logo</b> (optional).',
  'Type your <b>phone</b> and <b>address</b>, and check the <b>currency symbol</b> (for example Rs. or $).',
  'Check the <b>country calling code</b> – <b>94</b> for Sri Lanka. It is needed to open WhatsApp chats with your customers.',
  'Under <b>Admin account</b>, type your name, a username and a password (twice). The Admin can do everything and manage other users.',
  'Tick <b>I have read and agree…</b> (you can read the Licence agreement and Privacy policy from the links).',
  'Click <b>Save and continue</b>.'
])}
${note('<p><b>Is this an extra computer</b> for a business that already uses STUDIO X OBM on another computer? Don’t fill in this screen – click <b>Connect to the main computer →</b> at the bottom (see chapter 9).</p>')}
</div><div>${img('i-setup', 'The first-time setup screen')}</div></div>
<h2>Your recovery code</h2>
<div class="two"><div>
<p>Next, STUDIO X OBM shows a <b>recovery code</b>. If you ever forget the Admin password, this code lets you set a new one (on the sign-in screen click <b>Forgot admin password?</b>).</p>
${steps(['<b>Write the code down</b> on paper and keep it in a safe place.', 'Tick <b>I have written down the recovery code</b>.', 'Click <b>Continue</b>.'])}
${warn('<p>Without the recovery code, a forgotten Admin password cannot be reset. You can make a new code any time in <b>Settings → Users</b>.</p>')}
</div><div>${img('i-recovery', 'The recovery code (yours will be different)')}</div></div>
<h2>The program is ready</h2>
${img('i-first-dashboard', 'The Dashboard of a new business', 'm')}
${tip('<p>Want to try the program first with example orders? Go to <b>Settings → Business</b> and click <b>Load demo data</b> (shown only while you have no orders). When you are ready to start for real, click <b>Erase all data</b> on the same page – your users and settings are kept.</p>')}

${ch('Business settings', 'Check these settings once, before you add your first orders.', 'Business · Orders & lists · Printing')}
${img('i-settings-business', 'Settings → Business', 'm')}
${table(['Setting', 'Where', 'Why'], [
  ['Business name, logo, phone, address, website', 'Settings → Business', 'Printed on invoices, labels and reports.'],
  ['Currency symbol and code', 'Settings → Business', 'For example Rs. / LKR or $ / USD. Other currencies: Settings → Currencies.'],
  ['Country calling code', 'Settings → Business', 'WhatsApp needs the full international number (94 for Sri Lanka).'],
  ['Lock the screen after … minutes', 'Settings → Business', 'Locks the program when nobody uses it (0 = never).'],
  ['Order number, delivery charge, order sources', 'Settings → Orders & lists', 'For example ORD-1001, Rs. 350 delivery, WhatsApp / Facebook / Instagram / TikTok.'],
  ['Messages to customers', 'Settings → Messages', 'The ready-made WhatsApp messages – change the words to your own style.'],
  ['Label size and invoice text', 'Settings → Printing & labels', 'A4 label sheets or thermal labels; bank details on invoices.']
])}
${tip('<p>The User Guide explains every setting in detail.</p>')}

${ch('Users and permissions', 'Give every person who uses the program their own username, so you can see who did what.', 'Admin · Main User · Sub User')}
${img('i-users', 'Settings → Users', 'm')}
<div class="two"><div>
${steps(['Go to <b>Settings → Users</b> and click <b>+ Add user</b>.', 'Type the person’s name, a username and a password.', 'Choose the <b>user type</b>. The tick boxes below show what this user can do – change them if you like.', 'Click <b>Save</b>.'])}
${table(['User type', 'Can do'], [
  ['<b>Admin</b>', 'Everything, including users and erasing data.'],
  ['<b>Main User</b>', 'Everything except managing users and erasing all data.'],
  ['<b>Sub User</b>', 'Orders, customers, shipping and labels. No costs, profit, reports, payments or deleting.']
])}
</div><div>${img('i-user-form', 'Adding a user with permissions')}</div></div>
${note('<p>Everything important – new orders, status changes, payments, refunds, deletions, setting changes – is recorded with the user’s name in <b>Settings → Activity log</b> (Admin only).</p>')}

${ch('Keeping your data safe (backups)', 'Your data is saved on your own computer. STUDIO X OBM makes copies automatically – and you can keep extra copies online and on a USB drive.', 'Automatic · Google Drive · USB · Restore')}
${img('i-backup', 'Settings → Backup & restore', 's')}
<h2>Automatic backup – every hour</h2>
<p>Every hour, and each time you close the program, a copy of all your data (and pictures) is saved in <b>Documents\\STUDIO X OBM Backups</b>. The last 7 days of hourly copies and about 4 months of daily copies are kept. You don’t need to do anything.</p>
<h2>Google Drive backup – recommended</h2>
${steps(['Install the free <b>Google Drive for desktop</b> app from Google and sign in with your Google account.', 'In STUDIO X OBM go to <b>Settings → Backup & restore</b> and click <b>Back up to Google Drive</b>.', 'If asked, choose your <b>My Drive</b> folder (usually on drive G:). After that, one click makes a copy in Google Drive.'])}
<h2>USB drive or any folder</h2>
<p>Click <b>Save backup to…</b> and choose your USB drive. One .zip file with all your data and pictures is saved.</p>
<h2>Restore a backup</h2>
${steps(['Go to <b>Settings → Backup & restore</b> and click <b>Choose backup file…</b> under <b>Restore from a backup</b>.', 'Choose the backup file (.zip, or .json.gz from the backup folders).', 'The program makes a safety copy of the current data first, then replaces it and opens again.'])}
${warn('<p>Restoring <b>replaces all current data</b> with the data in the backup file.</p>')}
${tip('<p><b>New computer or Windows reinstalled?</b> Install STUDIO X OBM and activate it. If your old automatic backups are in the Documents folder (for example copied back from Google Drive or a USB drive), the program offers <b>Restore my business data</b> straight away.</p>')}

${ch('Using more than one computer', 'With the multi-computer upgrade, one computer – the main computer – keeps all the data, and the other computers in the office connect to it and share the same orders, customers, products and stock, live.', 'Main computer · Extra computers · Firewall')}
<h2>1. Get the multi-computer upgrade</h2>
<div class="two"><div>
${steps(['On the computer that will keep the data (the <b>main computer</b>), go to <b>Settings → Multi-computer</b>.', 'Send the <b>Computer ID</b> shown there to <b>studioxpos@gmail.com</b> and say how many extra computers you need.', 'Paste the <b>multi-computer key</b> you receive and click <b>Use this key</b>. Sharing is turned on.'])}
${note('<p>The multi-computer key is also the full licence for the main computer. Extra computers do not need their own licence key.</p>')}
</div><div>${img('i-multi-before', 'Settings → Multi-computer, before the upgrade')}</div></div>
<h2>2. On the main computer: make a PIN</h2>
<div class="two"><div>
${steps(['In <b>Settings → Multi-computer</b>, check that <b>Share with extra computers</b> is <b>On</b>.', 'The first time, Windows may ask whether STUDIO X OBM may use the network. Tick <b>Private networks</b> and click <b>Allow</b>.', 'Click <b>Make a PIN</b>. A 6-digit PIN appears. It works once, for 10 minutes.'])}
${warn('<p>Keep the main computer switched on, with STUDIO X OBM open, while the other computers are working.</p>')}
</div><div>${img('i-multi-main', 'The main computer with a PIN')}</div></div>
<h2>3. On each extra computer: connect</h2>
<div class="two"><div>
${steps(['Install STUDIO X OBM (chapter 3).', 'On the activation screen click <b>Connect to the main computer →</b>.', 'Your business appears in the list – click it. (Or type the address shown on the main computer, for example 192.168.1.10.)', 'Type the <b>PIN</b> from the main computer and click <b>Connect</b>.', 'Sign in with your usual username and password.'])}
${note('<p>Each extra computer gets its own order numbers – for example <b>ORD2-1001</b> on Computer 2 – so numbers never clash. If the network stops for a short time, the extra computer keeps working and sends its changes when the connection is back (a yellow bar shows this). Backups are made on the main computer.</p>')}
</div><div>${img('i-connect', 'Connecting an extra computer')}</div></div>
${tip('<p>Install the <b>same version</b> of STUDIO X OBM on every computer. To stop a computer from connecting, click <b>Remove</b> next to it in Settings → Multi-computer on the main computer.</p>')}

${ch('Installing an update', 'When STUDIO X releases a new version, you receive a new StudioXOBM-Setup.exe. Your data is kept safe.', 'Update · Moving computers · Uninstall')}
${img('i-update', 'Settings → Software update', 'm')}
${steps(['Save the new <b>StudioXOBM-Setup.exe</b> on your computer.', 'In STUDIO X OBM go to <b>Settings → Software update</b> and click <b>Choose update file…</b>, then choose the new Setup file. (Or simply close STUDIO X OBM and double-click the new Setup file.)', 'Click <b>Yes</b>. A backup is made, the program closes, updates and opens again.'])}
<h2>Moving to a new computer</h2>
${steps(['On the old computer: <b>Settings → Backup & restore → Save backup to…</b> and save the .zip file on a USB drive (or use the Google Drive backup).', 'On the new computer: install and activate STUDIO X OBM (a Gumroad key works on 2 computers; for a key from STUDIO X, send the new Computer ID).', 'Click <b>Restore from a backup</b> and choose the .zip file. Sign in with your usual username and password.'])}
<h2>Uninstalling</h2>
<p>Open Windows <b>Settings → Apps → Installed apps</b>, find <b>STUDIO X OBM</b>, click <b>…</b> → <b>Uninstall</b>, then click <b>Yes</b>. Your business data and backups are <b>not</b> deleted – if you install STUDIO X OBM again, everything comes back.</p>

${ch('Problems and help', 'Most questions are answered here. If not, we are happy to help.', 'Common problems · About · Support')}
${table(['Problem', 'What to do'], [
  ['“Windows protected your PC” when installing', 'Click <b>More info</b> → <b>Run anyway</b>. It is shown for new programs from small companies.'],
  ['The window says “STUDIO X OBM was closed”', 'Close the window and open STUDIO X OBM again from the Desktop icon.'],
  ['Forgot a user’s password', 'The Admin can set a new password in <b>Settings → Users → Edit</b>.'],
  ['Forgot the Admin password', 'On the sign-in screen click <b>Forgot admin password?</b> and type your recovery code.'],
  ['WhatsApp does not open', 'Check the country calling code in <b>Settings → Business</b>. WhatsApp Desktop or WhatsApp Web must be set up on the computer.'],
  ['Labels print the wrong size', 'Choose the label size in <b>Settings → Printing & labels</b> and set the same paper size in the printer’s own settings (Windows → Printers).'],
  ['Google Drive folder not found', 'Install and sign in to <b>Google Drive for desktop</b>, then click <b>Choose Drive folder</b> and pick <b>My Drive</b>.'],
  ['An extra computer cannot find the main computer', 'Check that both are on the same network, the main computer is on with STUDIO X OBM open and sharing On, and that Windows allowed STUDIO X OBM on <b>Private networks</b>. You can also type the main computer’s address.'],
  ['An old Excel file (.xls) cannot be imported', 'Open it in Excel and choose <b>File → Save As → Excel Workbook (.xlsx)</b>, then import the new file.']
])}
<div class="two"><div>
<h2>About and licence information</h2>
<p><b>About</b> (in the menu) shows your version, licence status, Computer ID and the Licence agreement and Privacy policy.</p>
<h2>Contact STUDIO X</h2>
<p>Email: <b>studioxpos@gmail.com</b><br>Please include your <b>Computer ID</b> (About page) and, for Gumroad purchases, your receipt.</p>
${note('<p><b>7-day money-back guarantee:</b> not happy? Email us within 7 days of your purchase for a full refund.</p>', 'Refunds')}
</div><div>${img('i-about', 'The About page', 'm')}</div></div>
`;
build('STUDIO-X-OBM-Installation-and-Activation-Guide.pdf', 'Installation & Activation Guide',
  cover({eye:'INSTALLATION & ACTIVATION GUIDE', title:'Get started with<br><em>STUDIO X OBM</em>', sub:'Install the program, activate your licence, set up your business, keep your data safe and connect extra computers – step by step.', shot:'u-dashboard'}), body);
