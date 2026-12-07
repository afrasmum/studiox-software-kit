/* ===================== Licence agreement (EULA) & Privacy policy ===================== */
'use strict';

const LEGAL_VERSION = '1.0';
const LEGAL_DATE = '28 October 2026';

function legalEULA(){
  const E = esc(DEV.email);
  return `<h1>End-User Licence Agreement</h1>
<p class="lg-meta">STUDIO X OBM · Version ${LEGAL_VERSION} · Effective ${LEGAL_DATE}</p>

<h3>1. About this agreement</h3>
<p>This agreement is between you (the person or business that installs or uses the software) and <b>STUDIO X</b>, Sri Lanka ("STUDIO X", "we", "us"). It covers the STUDIO X OBM program, its updates and its documentation (together, "the Software").</p>
<p>By installing, activating or using the Software you agree to this agreement. If you do not agree, do not install or use the Software. If you have already paid, you can get your money back within 7 days of purchase (see section 2).</p>

<h3>2. Your licence</h3>
<p>The Software is licensed, not sold. Once you have paid, we give you a non-exclusive, non-transferable, perpetual licence to install and use the Software for the internal running of your own business, as follows:</p>
<ul>
<li><b>One-computer licence:</b> use on one computer at a time. A licence key bought on Gumroad can be activated on up to <b>two computers in total</b>, so that you can move to a new or reinstalled computer. A licence key issued directly by STUDIO X works only on the computer whose Computer ID it was made for.</li>
<li><b>Multi-computer upgrade:</b> lets the number of extra computers stated in your purchase connect to your licensed main computer, within the same business. Extra computers connected this way do not need their own licence.</li>
<li>"Perpetual" means you may keep using the version you bought for as long as you like. There is no subscription or monthly fee.</li>
</ul>
<p><b>7-day money-back guarantee:</b> if you are not happy with the Software, email <b>${E}</b> within 7 days of your purchase and we will refund the full price. Purchases made on Gumroad are refunded through Gumroad. When a purchase is refunded, its licence ends (see section 4).</p>

<h3>3. What you may not do</h3>
<ul>
<li>Share, sell, rent, lend or publish your licence key, or use one licence in more computers or businesses than it allows.</li>
<li>Copy the Software, except for installing it as allowed above and for normal backups.</li>
<li>Reverse engineer, decompile, modify or create works based on the Software, except where the law allows this despite this agreement.</li>
<li>Remove or change any copyright notice, or bypass, disable or interfere with the licence checks.</li>
<li>Use the Software for anything unlawful.</li>
</ul>

<h3>4. Activation and licence checks</h3>
<p>The Software must be activated with a valid licence key. A key bought on Gumroad is checked online with Gumroad when you activate it and, while the computer is connected to the internet, again about every three weeks. The Software works offline between checks and is never stopped just because there is no internet.</p>
<p>If a purchase is refunded, charged back or disputed, or a key is disabled because of misuse, the licence ends and the Software asks for a valid licence again. Your data stays on your computer and becomes available again once a valid licence is entered.</p>

<h3>5. Your data and your responsibilities</h3>
<ul>
<li>All business data you enter belongs to you and is stored on your own computers (see the Privacy Policy).</li>
<li>The Software makes automatic backups, but you are responsible for keeping your data safe, including keeping copies on another device or online.</li>
<li>You are responsible for the accuracy of your records and for meeting the laws that apply to your business, including tax, invoicing, consumer and data protection laws for the personal data of your customers and staff, and for the messages you send to your customers.</li>
<li>The Software is a tool for recording and organising information. It is not accounting, tax or legal advice.</li>
</ul>

<h3>6. Updates and support</h3>
<p>We may release updates and new versions; some may be paid. Support is given by email at <b>${E}</b> on a reasonable-effort basis. We are not obliged to provide updates or support for any particular period.</p>

<h3>7. Ownership</h3>
<p>The Software, the name "STUDIO X OBM", the STUDIO X logo and all related rights belong to STUDIO X. This agreement gives you only the licence described in section 2.</p>

<h3>8. Other companies' services</h3>
<p>Some features use services from other companies, under their own terms: Gumroad (payments and licence keys), Microsoft Edge or Google Chrome (used to display the program), Google Drive (only if you choose Google Drive backups), messaging apps such as WhatsApp, Messenger, Instagram, Telegram and Viber (only when you choose to open a chat), courier companies' websites (only when you open a tracking link), and your printers and their drivers. We are not responsible for those services.</p>

<h3>9. No warranty</h3>
<p>As far as the law allows, the Software is provided <b>"as is"</b>, without warranties of any kind. We do not promise that it will be free of errors, work without interruption, or work with every computer, printer or other device.</p>

<h3>10. Limitation of liability</h3>
<p>As far as the law allows, STUDIO X is not liable for any indirect or consequential loss, lost profits, lost sales, lost or damaged data, lost parcels or unpaid cash-on-delivery amounts, or business interruption arising from the use of, or inability to use, the Software. Our total liability is limited to the amount you paid for the licence. Nothing in this agreement limits liability that cannot be limited by law.</p>

<h3>11. Ending this agreement</h3>
<p>This agreement ends automatically if you break it. You must then stop using the Software and uninstall it. Sections 5, 7, 9, 10 and 12 continue after it ends.</p>

<h3>12. Law</h3>
<p>This agreement is governed by the laws of Sri Lanka, and the courts of Sri Lanka have jurisdiction. If you are a consumer, this does not take away rights you have under the laws of your own country.</p>

<h3>13. Changes</h3>
<p>A new version of the Software may come with an updated agreement. The agreement shown in each version applies to that version.</p>

<h3>14. Contact</h3>
<p>STUDIO X · Sri Lanka · <b>${E}</b></p>`;
}

function legalPrivacy(){
  const E = esc(DEV.email);
  return `<h1>Privacy Policy</h1>
<p class="lg-meta">STUDIO X OBM · Version ${LEGAL_VERSION} · Effective ${LEGAL_DATE}</p>

<div class="lg-box"><b>In short:</b> STUDIO X OBM keeps your business data on your own computers. We do not collect, see or sell your orders, customers, products or any other business data. The program connects to the internet only to check a licence key bought on Gumroad.</div>

<h3>1. Who we are</h3>
<p>STUDIO X OBM is made by STUDIO X, Sri Lanka ("we", "us"). Contact: <b>${E}</b>.</p>

<h3>2. Data kept by the program on your computer</h3>
<p>Everything you enter stays on your computer: business details and logo; products and pictures; orders, invoices and returns; customers (names, phone numbers, social media usernames, delivery addresses, notes and order history); courier, tracking and cash-on-delivery records; payments and payment-proof pictures; suppliers and purchases; expenses; user accounts; and an activity log of who did what. Excel or CSV files you import are read on your computer only.</p>
<ul>
<li>It is stored in your Windows user folder (<span class="mono">AppData\\Roaming\\STUDIO X OBM</span>) and in automatic backups in <span class="mono">Documents\\STUDIO X OBM Backups</span>, plus anywhere else you choose to save a backup (USB drive, Google Drive folder).</li>
<li>User passwords are not stored in readable form, only as a one-way, salted code (PBKDF2).</li>
<li><b>We have no access to this data.</b> You are in control of it, and as a business you are responsible for handling your customers' and staff's personal data under the data protection laws that apply to you.</li>
</ul>

<h3>3. When information leaves your computer</h3>
<ul>
<li><b>Licence check with Gumroad.</b> When you activate with a Gumroad licence key, and about every three weeks after that while you are online, the program sends the licence key and our product ID to Gumroad (api.gumroad.com) over a secure connection. Gumroad replies with the purchase details: the buyer's email address and whether the purchase was refunded or disputed. These are saved on your computer to show your licence. No business data is sent. Like any internet connection, Gumroad can see your computer's IP address.</li>
<li><b>Multi-computer (only if you use it).</b> The main computer and the extra computers exchange business data over your own local network, not over the internet. To find each other, they send the business name and computer name to other computers on the same local network. Use a private, password-protected network.</li>
<li><b>Messages to your customers (only when you click a message button).</b> The program opens WhatsApp, Messenger, Instagram, Telegram or Viber with a message you can check before sending, or copies the message for you to paste. The program itself sends nothing; the message is sent by that app under its own terms and privacy policy, if you choose to send it.</li>
<li><b>Tracking links (only when you click one).</b> Opening a courier's tracking link shows the courier's website with the tracking number in your web browser.</li>
<li><b>Google Drive backups (only if you choose them).</b> Backup files are saved into your Google Drive folder and uploaded by Google's own app to your Google account. Google's privacy policy applies.</li>
<li><b>Information you send us.</b> When you buy a licence directly or ask for help, you may send us your name, business name, phone number, email and your <b>Computer ID</b>. The Computer ID is a code calculated from your Windows installation; it does not contain your name or other personal details. We keep a record of each licence issued (licence number, date, name, Computer ID and key) to provide and support your licence.</li>
<li><b>Purchases on Gumroad.</b> Payments are handled by Gumroad. We receive the order details Gumroad shares with sellers (such as name, email, country and amount); we never see your card details. Gumroad's privacy policy applies.</li>
</ul>

<h3>4. No tracking</h3>
<p>The program contains no advertising, analytics, usage tracking or telemetry, and it does not report how you use it. It shows its screens in Microsoft Edge or Google Chrome, using its own separate browser profile; the program sends no data through the browser, although the browser itself may run its own background services under its maker's privacy policy.</p>

<h3>5. How we use the information we receive</h3>
<p>Only to issue, check and support licences, to answer your messages and to prevent misuse of licence keys. We do not sell, rent or share it with anyone else, except where required by law.</p>

<h3>6. How long we keep it</h3>
<p>Licence records are kept for as long as the licence can be used and as required by law. Support emails are kept as long as needed to help you.</p>

<h3>7. Security</h3>
<p>Your business data is protected by your computer's security, the program's user accounts and permissions, and your backups. Keep Windows up to date, protect your computer with a password, and keep backups in more than one place.</p>

<h3>8. Your rights</h3>
<p>You can ask us what information we hold about you, and ask us to correct or delete it, by emailing <b>${E}</b>. We may need to keep a licence record while that licence is still in use or where the law requires it.</p>

<h3>9. Children</h3>
<p>STUDIO X OBM is business software and is not intended for children.</p>

<h3>10. Changes</h3>
<p>If this policy changes, the new version will come with the program and be published where you bought it, with a new date at the top.</p>

<h3>11. Contact</h3>
<p>STUDIO X · Sri Lanka · <b>${E}</b></p>`;
}

/* show one of the documents in a window (works on the sign-in, setup and activation screens too) */
function showLegal(which){
  const body = which === 'privacy' ? legalPrivacy() : legalEULA();
  const other = which === 'privacy' ? ['eula', 'Licence agreement'] : ['privacy', 'Privacy policy'];
  const top = !$('modal').classList.contains('hidden');   // a window is already open: show this one above it
  const open = top ? openModal2 : openModal, close = top ? 'closeModal2()' : 'closeModal()';
  open(`<button class="btn ghost modal-x" data-cancel onclick="${close}">✕</button><div class="legal">${body}</div>
    <div class="actions"><button class="btn" onclick="${close};showLegal('${other[0]}')">${other[1]}</button><button class="btn" onclick="printHTML(legalPrintHTML('${which}'))">🖨 Print</button><button class="btn primary" onclick="${close}">Close</button></div>`, 'wide');
}
function legalPrintHTML(which){
  return `<!doctype html><html><head><meta charset="utf-8"><style>body{font-family:Segoe UI,Arial,sans-serif;font-size:11pt;line-height:1.5;color:#111;margin:18mm}h1{font-size:18pt;margin:0}h3{font-size:12pt;margin:16px 0 4px}.lg-meta{color:#555}.lg-box{border:1px solid #999;padding:8px 10px;border-radius:6px}ul{padding-left:20px}</style></head><body>${which === 'privacy' ? legalPrivacy() : legalEULA()}</body></html>`;
}
function legalLinks(){ return `<a href="#" onclick="event.preventDefault();showLegal('eula')">Licence agreement</a> · <a href="#" onclick="event.preventDefault();showLegal('privacy')">Privacy policy</a>`; }
