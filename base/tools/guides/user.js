const {img, steps, tip, warn, note, table, k, kbd, dialog, ch, cover, build} = require('./lib.js');
const B = (c, t) => `<span class="badge b-${c}">${t}</span>`;

const body = `
${ch('Welcome to STUDIO X OBM', 'STUDIO X OBM keeps every order, customer, parcel and payment of your online shop in one place – so you always know what to pack, what is with the courier, and which courier still owes you money.', 'The main screen · Menu · Keyboard keys · A normal day')}
<h2>The main screen</h2>
${img('u-dashboard', 'The Dashboard')}
<p>The <b>Dashboard</b> opens first. At the top you see how many orders wait at each step – click a box to open those orders. Below are today’s and this month’s figures, the COD money couriers have not paid yet, your delivery success rate, a <b>Needs attention</b> list and a 30-day chart.</p>
<h2>The menu</h2>
${table(['Menu', 'What it is for'], [
  ['🏠 Dashboard', 'Today at a glance and things that need attention.'],
  ['🧾 Orders', 'All orders: add, confirm, pack, ship, print labels, message customers, payments.'],
  ['👤 Customers', 'Customer profiles, addresses, order history, repeat and risky customers.'],
  ['📦 Products & Stock', 'Products with sizes / colours, combos, stock, returned and damaged items.'],
  ['🚚 Couriers', 'Courier companies and their rates, pickups, delivery updates from Excel, performance.'],
  ['💵 COD & Payments', 'Cash-on-delivery money from couriers, all payments, daily totals, problems.'],
  ['🏭 Suppliers & Purchases', 'Stock you buy and what you owe suppliers.'],
  ['💸 Expenses', 'Ads, packing, rent, salaries and other costs.'],
  ['📊 Reports', 'Sales, profit & loss, best sellers, deliveries, couriers, COD, customers, stock, expenses.'],
  ['⚙️ Settings', 'Business details, order settings, messages, printing, backups, users.']
])}
${note('<p>A red number next to a menu item shows things waiting: new orders to confirm, products low on stock, or overdue COD payments. What each person sees depends on their permissions (Settings → Users).</p>')}
<h2>Handy keyboard keys</h2>
${table(['Key', 'Does'], [[kbd('F2'), 'New order – from any page.'], [kbd('F3'), 'Find an order – jumps to the scan box on the Orders page.'], [kbd('Esc'), 'Closes the open window.'], [kbd('Enter'), 'In search and scan boxes: finds or adds the item.']])}
<h2>A normal day with STUDIO X OBM</h2>
${steps(['<b>Morning:</b> type in the orders that came in on WhatsApp, Facebook, Instagram, TikTok and phone (or import them from Excel). Send the confirmation message.',
  '<b>Confirm</b> the orders the customers agreed to – the stock is reserved.',
  '<b>Pack:</b> print packing slips, pick and pack, mark them <b>Packed</b>.',
  '<b>Ship:</b> select the packed orders, assign the courier, print the <b>shipping labels</b> and the <b>dispatch list</b>. When the courier collects them, mark them <b>Shipped</b>.',
  '<b>Update deliveries:</b> mark Delivered / Failed / Returned – one by one or all at once from the courier’s Excel sheet.',
  '<b>When a courier pays:</b> record a <b>COD settlement</b> and check that every parcel was paid.'])}

${ch('Getting ready: couriers and products', 'Add your couriers and products once. After that, making orders is quick.', 'Couriers and rates · Products, variants and combos · Importing products')}
<h2>Add your couriers</h2>
${img('u-courier-form', 'A courier with its delivery rates', 'm')}
${steps(['Go to <b>Couriers</b> and click <b>+ Add courier</b>.', 'Type the courier’s name and contact details.', '<b>Tracking link</b> (optional): copy the courier’s tracking page address and write <b>{tracking}</b> where the tracking number goes. Customers then get a working tracking link in their messages.',
  'Under <b>Delivery rates</b>, click <b>+ Add rate</b> for each area / weight: <b>You pay</b> = what the courier charges you; <b>Customer pays</b> = the delivery charge put on orders. Use <b>*</b> for “any area” or “any parcel type”. Extra per kg is added above the weight limit.', 'Click <b>Save</b>.'])}
${tip('<p>With rates, the order window shows the right delivery charge as soon as you choose the courier and type the city and weight – and reports know your real courier costs.</p>')}
<h2>Add your products</h2>
${img('u-product-form', 'A product with colours and sizes', 'm')}
${steps(['Go to <b>Products & Stock</b> and click <b>+ Add product</b>.', 'Type the <b>name</b>, choose or type a <b>category</b> and <b>brand</b>, and click the picture box to add a photo.',
  '<b>Options</b> (only for products with sizes, colours or models): type an option name, for example <b>Size</b>, and its values separated by commas: <b>S, M, L, XL</b>. Add a second option (for example <b>Colour</b>) if needed. A row is made for every combination.',
  'Fill in the <b>selling price</b>, <b>cost</b>, wholesale price, weight and barcode for each row. Use <b>Copy the first row’s price…</b> to fill all rows at once.', 'New product: type the <b>opening stock</b> for each row.', 'Click <b>Save</b>. SKU codes are made automatically if you leave them empty.'])}
<h2>Combo offers (bundles)</h2>
${img('u-bundle-form', 'A combo offer made of two products', 'm')}
<p>Click <b>+ Bundle / combo</b>, give it a name and price, and add the products that are sold together. A bundle has no stock of its own – it uses the stock of the products inside it, and the program shows how many combos you can still sell.</p>
<h2>Importing many products from Excel</h2>
<p>Click <b>⬆ Import Excel / CSV</b> on the Products page, choose your file, and tell the program which column is the name, variant, SKU, price, cost and stock. Rows with the same product name become one product with variants.</p>

${ch('Orders', 'Every order goes step by step from New to Payment settled. The program reserves and removes stock for you, and keeps a history of every change.', 'Order steps · New order · Order list · Status · Payments · Returns · Messages · Printing · Pickups · Import')}
<h2>The order steps</h2>
${table(['Status', 'Meaning', 'Stock'], [
  [B('blue', 'New'), 'Order received from WhatsApp, Facebook, Instagram, TikTok, phone or another channel.', '—'],
  [B('amber', 'Confirmation pending'), 'You are checking the customer details, product availability, address and payment.', '—'],
  [B('violet', 'Confirmed'), 'The customer agreed to the order and the total price.', 'Reserved'],
  [B('violet', 'Processing / Picking'), 'The products are being collected.', 'Reserved'],
  [B('teal', 'Packed'), 'Checked, packed and ready for dispatch.', 'Reserved'],
  [B('teal', 'Ready to ship'), 'A courier is assigned; a package number is given.', 'Reserved'],
  [B('blue', 'Shipped / In transit'), 'The parcel left with the courier.', 'Taken out'],
  [B('green', 'Delivered'), 'The customer received the parcel.', '—'],
  [B('green', 'Payment settled'), 'COD collected from the courier, or the online / bank payment confirmed.', '—'],
  [B('grey', 'On hold'), 'Waiting – for example for stock or for the customer.', '—'],
  [B('red', 'Failed delivery'), 'The courier could not deliver. You choose the reason; you can try again.', '—'],
  [B('amber', 'Returning to shop'), 'The courier is sending the parcel back (RTO).', '—'],
  [B('red', 'Returned to shop'), 'The parcel is back. Its items wait in Returned stock to be checked.', 'Returned'],
  [B('grey', 'Cancelled'), 'The order will not be sent.', 'Released']
])}
<h2>Making a new order</h2>
${img('u-order-form', 'The new-order window')}
${steps(['Click <b>+ New order</b> (or press ' + kbd('F2') + ').', 'Type the customer’s <b>phone number</b>. If the customer bought before, the name and address are filled in for you and you see their history. Otherwise type the <b>name</b> and <b>address</b>.', 'Choose where the order came from (<b>Order from</b>: WhatsApp, Facebook…).',
  'Under <b>Items</b>, type a product name or SKU, or scan its barcode, and press ' + kbd('Enter') + '. Change the quantity with − and +. You can change the price and give a discount on each line (if you have permission).',
  'Choose the <b>payment</b>: COD (cash on delivery), Bank, Cash, Online or Card. If the customer paid an advance, open <b>Record a payment received now</b> and attach the payment slip picture.', 'Check the <b>delivery charge</b>, add other charges if needed (gift wrap…), and choose the <b>courier</b> and parcel weight (optional now).',
  'Add <b>special instructions</b> (printed on the label and packing slip) or an internal note.', 'Choose the status – <b>New</b>, <b>To confirm</b> or <b>Confirmed</b> – and click <b>Save order</b> (or <b>Save &amp; add another</b>).'])}
<h2>The red warning: risky customers</h2>
${img('u-risk', 'Shown in the order window when the phone number has a bad delivery history')}
<p>When the phone number has <b>refused COD parcels</b> before, or several failed / returned deliveries, a red warning appears. Consider asking such customers for an advance payment. The numbers that trigger it are in <b>Settings → Orders & lists</b>.</p>
<h2>The order list</h2>
${img('u-orders', 'Orders')}
<ul><li><b>Scan box</b> at the top: scan or type an order number, package number or tracking number and press Enter – the order opens.</li>
<li>The <b>buttons</b> (Open, New, To confirm, To pack, Ready to ship, In transit, Failed delivery, Delivered, Settled, Returned, On hold, Cancelled, All) show the orders at each step, with their count.</li>
<li><b>Search</b> by name, phone, order number, tracking number or city, and filter by source, courier, payment method, paid / not paid and date.</li>
<li>Click an order to open it. <b>Export this list to Excel</b> or CSV at the bottom.</li></ul>
<h2>Working with many orders at once</h2>
${img('u-orders-bulk', 'Three orders selected – the purple bar shows what you can do with them')}
<p>Tick the boxes on the left (the top box ticks the whole page). A purple bar appears: <b>Change status</b>, <b>Assign courier</b>, <b>Create pickup / dispatch list</b>, <b>Shipping labels</b>, <b>Invoices</b>, <b>Packing slips</b> and <b>Export selected</b>.</p>
<h2>Order details</h2>
${img('u-order-view', 'An order', 'm')}
<p>At the top are the <b>next steps</b> for this order (for example <b>✔ Delivered</b>, <b>✖ Delivery failed</b>). Below are buttons to <b>Edit</b>, <b>Message customer</b>, print the <b>Invoice</b>, <b>Receipt</b>, <b>Packing slip</b> or <b>Label</b>, <b>Duplicate</b>, <b>Return / exchange</b>, <b>Reship</b> and <b>Delete</b>. The page shows the customer, delivery details, items, payments and the full history of the order.</p>
<h2>Changing the status</h2>
<div class="two"><div>${img('u-status-ship', 'Marking an order shipped')}</div><div>${img('u-status-failed', 'A failed delivery – choose the reason')}</div></div>
<ul><li><b>Shipped / Ready to ship:</b> choose the courier and type the <b>tracking number</b>, the <b>courier’s COD code</b> and the weight.</li>
<li><b>Failed delivery:</b> choose why (customer did not answer, <b>refused the parcel</b>, wrong address…). Refusals count towards the red warning.</li>
<li><b>Returning / Returned:</b> choose the reason and type the courier’s return charge.</li>
<li><b>Cancelled:</b> choose the reason. If the customer paid, record a refund after cancelling.</li></ul>
${tip('<p>After confirming, shipping, a failed delivery or delivery, the program offers to send the matching message to the customer.</p>')}
<h2>Shipping details and the courier’s COD code</h2>
<div class="two"><div>
<p>Click <b>Edit shipping details</b> on an order to change the courier, <b>tracking number</b>, <b>courier COD code</b>, package number, weight, size, parcel type, dispatch date, the COD amount to collect, and what the courier charges you.</p>
${note('<p>Every order keeps <b>your order number</b>, <b>your package number</b>, the courier’s <b>tracking number</b> and the courier’s <b>COD code</b>. Later, when the courier pays, the program uses these codes to check that the payment for each parcel arrived (chapter 7).</p>')}
</div><div>${img('u-ship-form', 'Edit shipping details')}</div></div>
<h2>Payments and refunds</h2>
<div class="two"><div>
${steps(['Open the order and click <b>+ Payment received</b> (or <b>Refund</b>).', 'Type the amount, method, date and the reference / transaction number. Add a payment-gateway or bank fee if there was one.', 'Click <b>Attach payment proof</b> to add a picture of the slip.', 'Click <b>Save payment</b>.'])}
<p>A payment made by mistake can be cancelled with <b>↶ Reverse</b> – it stays in the records, crossed out, with the reason. COD money from couriers is recorded with a <b>COD settlement</b> (chapter 7).</p>
</div><div>${img('u-pay-form', 'Recording a payment')}</div></div>
<h2>Returns and exchanges</h2>
${img('u-return', 'A customer return', 'm')}
<p>When a delivered customer sends items back: open the order, click <b>↩ Return / exchange</b>, type how many of each item came back and what to do with them (back to stock, damaged, or check later), the refund and the reason. Tick <b>This is an exchange</b> to make a new order for the replacement items straight away.</p>
<p>A parcel that the <b>courier</b> brings back is different: mark the order <b>Returned to shop</b>, then check the items in <b>Products & Stock → Returned & damaged</b>. To send it again, click <b>🔁 Reship as new order</b>.</p>
<h2>Messages to customers</h2>
${img('u-message', 'Message customer', 'm')}
${steps(['Open the order and click <b>💬 Message customer</b>.', 'Choose a ready-made message – the customer’s name, order number, total, items, courier, tracking link and COD amount are filled in. Change the text if you like.', 'Click <b>WhatsApp</b>: WhatsApp opens with the message already typed – just press send. For <b>Messenger, Instagram, Telegram, Viber and TikTok</b>, the message is copied and the app opens: paste it with ' + kbd('Ctrl') + ' + ' + kbd('V') + ' and send. <b>Copy</b> copies it for anywhere else.'])}
${tip('<p>Add the customer’s Facebook, Instagram, TikTok or Telegram username in their customer profile, and the buttons open their chat directly. Change the ready-made messages in <b>Settings → Messages</b>.</p>')}
<h2>Printing: labels, invoices, packing slips</h2>
<div class="two"><div>${img('u-labels', 'Shipping labels – 4 per A4 sheet')}</div><div>${img('u-invoice', 'An invoice')}</div></div>
<ul><li><b>Shipping label:</b> customer name, phone and address, a big <b>COD amount</b> box (or PAID), the barcode, courier, tracking number, weight, items and your business details. Sizes: A4 sheets with 4, 6, 8 or 1 label, or thermal labels (100 × 150, 100 × 100, 100 × 75 mm, 80 mm roll). <b>Skip used labels</b> lets you use a half-used A4 label sheet.</li>
<li><b>Invoice</b> (A4) and <b>Receipt</b> (thermal 80 / 58 mm).</li>
<li><b>Packing slip:</b> items with tick boxes, SKU and quantity – without prices – plus the customer’s instructions.</li></ul>
<p>Every preview has <b>🖨 Print</b> and <b>📄 Save as PDF</b>. Print one order from the order page, or many at once from the purple bar on the order list.</p>
${img('u-slip', 'A packing slip', 'm')}
<h2>Pickups and dispatch lists</h2>
<div class="two"><div>
${steps(['On the Orders page, select the packed orders and click <b>📋 Create pickup / dispatch list</b>.', 'Choose the courier and the pickup date, and click <b>Create &amp; print dispatch list</b>. The orders become <b>Ready to ship</b> and the list prints for the courier to sign.', 'When the courier collects the parcels, go to <b>Couriers → Pickups &amp; dispatch lists</b> and click <b>Picked up ✔</b>. All its orders become <b>Shipped</b>.'])}
</div><div>${img('u-pickup', 'Creating a pickup')}</div></div>
<h2>Importing orders from Excel or CSV</h2>
<div class="two"><div>
${steps(['On the Orders page click <b>⬆ Import Excel / CSV</b>.', 'Click <b>Download template</b> for a ready-made sheet, or use your own.', 'Click <b>Choose file…</b>, then tell the program which column is the phone, name, address, product, quantity, price, payment… (remembered for next time).', 'Check the summary and click <b>Import</b>. Rows with the same order reference become one order with several items; new customers are added.'])}
</div><div>${img('u-import', 'Importing orders')}</div></div>
${warn('<p>Old Excel files (.xls) cannot be read. Open them in Excel and choose <b>File → Save As → Excel Workbook (.xlsx)</b>.</p>')}
<h2>Editing, cancelling and deleting</h2>
<ul><li><b>Edit</b> works on any order. After an order has left the shop, its items cannot be changed – use Return / exchange.</li>
<li><b>Cancel</b> keeps a record of the order (recommended). <b>Delete</b> is only possible for orders that have not left the shop and have no payments.</li>
<li><b>Duplicate</b> makes a new order with the same customer and items – handy for repeat customers.</li></ul>

${ch('Customers', 'Customers are added automatically when you save an order. Each customer has a profile with addresses, tags, notes and the full history.', 'List · Profile · Editing')}
${img('u-customers', 'Customers')}
<p>The boxes at the top show all customers, <b>first-time</b>, <b>repeat</b> and <b>risky</b> customers – click one to show that group. Search by name, phone, order number or city; filter by tag; sort by last order, total spent or most orders.</p>
${img('u-customer', 'A customer profile', 'm')}
<p>The profile shows the number of orders, <b>total spent (lifetime value)</b>, the average order, the first and last order, refused / failed / returned deliveries, unpaid balance, contact details, all addresses and every order. Click <b>+ New order</b> to make an order for this customer.</p>
<h2>Editing a customer</h2>
<div class="two"><div><p>Click <b>✏️ Edit</b> to change the name and phones, add the WhatsApp number (if different), Facebook, Instagram, TikTok and Telegram usernames, <b>tags</b> (for example VIP, Wholesale), delivery instructions (added to new orders automatically), notes, and <b>several addresses</b> – the first is the main address.</p></div><div>${img('u-customer-form', 'Editing a customer')}</div></div>

${ch('Products and stock', 'The program keeps your stock up to date from your orders and purchases. You see what is on hand, reserved, available, damaged and returned.', 'How stock works · Stock list · Returned & damaged · Adjusting stock')}
<h2>How stock works</h2>
${table(['Word', 'Meaning'], [
  ['<b>On hand</b>', 'Items physically in your shop or store room.'],
  ['<b>Reserved</b>', 'Items of orders that are Confirmed, Processing, Packed or Ready to ship – still on the shelf, but promised.'],
  ['<b>Available</b>', 'On hand minus reserved: what you can still sell. Shown when you add items to an order.'],
  ['<b>Returned</b>', 'Items that came back and wait to be checked.'],
  ['<b>Damaged</b>', 'Items that cannot be sold.']
])}
<p>Stock goes down when an order is <b>Shipped</b>, and goes into <b>Returned</b> when a parcel is <b>Returned to shop</b>. Purchases add stock. Every change is listed under <b>Stock movements</b>, with the user’s name.</p>
${img('u-stock', 'Products & Stock → Stock')}
<p>Products whose available stock is at or below their restock alert level are shown in red, and counted on the Dashboard. Set the level per product (Restock alert at) or for all products in <b>Settings → Orders & lists</b>.</p>
<h2>Returned and damaged items</h2>
${img('u-returned', 'Products & Stock → Returned & damaged', 'm')}
<p>Check each returned item: <b>Back to stock</b> if it is good, or <b>Damaged</b>. Damaged items can be <b>Repaired – to stock</b> or <b>Written off / to supplier</b>.</p>
<h2>Adjusting stock</h2>
<div class="two"><div><p>Click <b>±</b> in the stock list (or <b>± Adjust stock</b> on a product) to type a counted quantity, add or remove items, or move items to damaged – always with a reason.</p></div><div>${img('u-adjust', 'Adjusting stock', 's')}</div></div>

${ch('Couriers and deliveries', 'Keep delivery statuses up to date – one by one, or hundreds at once from the courier’s Excel sheet – and compare your couriers.', 'Courier list · Delivery statuses from Excel · Performance')}
${img('u-couriers', 'Couriers')}
<p>Each courier card shows parcels in transit, delivered, the delivery success rate, and the COD money not paid yet. Click <b>Parcels</b> to see that courier’s parcels, or <b>COD settlement</b> to record a payment.</p>
<h2>Updating delivery statuses from the courier’s Excel sheet</h2>
${steps(['Download the status report from your courier’s website (Excel .xlsx or CSV).', 'In <b>Couriers</b>, click <b>⬆ Import delivery statuses</b> and choose the file.', 'Choose the courier and tell the program which column has the <b>tracking number</b> (or COD code / order number) and the <b>status</b>. It is remembered for that courier.'])}
${img('u-sheet-columns', 'Choosing the columns', 'm')}
${steps(['Match each of the courier’s status words to a status in STUDIO X OBM – for example “Rescheduled” = Failed delivery, “Return to sender – completed” = Returned to shop. Choose <b>Ignore</b> for words that don’t matter. Also remembered.', 'Check the list of changes and click <b>Update … orders</b>.'])}
<div class="two"><div>${img('u-sheet-words', 'What the courier’s words mean')}</div><div>${img('u-sheet-check', 'Check the changes before updating')}</div></div>
<h2>Courier performance</h2>
${img('u-perf', 'Couriers → Performance', 'm')}
<p>For any period: parcels shipped, delivered, in transit and returned, failed attempts, <b>success rate</b>, average days to deliver, courier and return costs, COD collected and COD still not paid.</p>

${ch('COD and payments', 'Couriers collect cash on delivery and pay you later. STUDIO X OBM checks every parcel against the courier’s payment, so no money is lost.', 'COD not paid yet · Settlements · Payments · Problems')}
<h2>COD not paid yet</h2>
${img('u-cod', 'COD & Payments → COD not paid yet', 'm')}
<p>Shows the COD money for delivered parcels that the courier has not paid yet – in total, per courier, and parcel by parcel – and which payments are <b>overdue</b> (more than 10 days after delivery; change the days in Settings → Orders & lists).</p>
<h2>Recording a COD settlement (when a courier pays you)</h2>
${img('u-settlement', 'A COD settlement: 5 paid, 1 short paid, 1 unknown code, and parcels not received yet')}
${steps(['Click <b>+ New COD settlement</b> (or <b>Settle</b> next to the courier). Choose the courier, the date and the courier’s invoice / settlement reference.',
  'Add the parcels the courier paid for – in one of three ways: type or <b>scan the courier’s COD code</b> (or tracking or order number) and press Enter; click <b>+ Add all delivered unpaid parcels</b> and change the amounts; or click <b>⬆ Import COD sheet</b> on the COD page and choose the courier’s Excel file.',
  'Type the amount the courier collected and the fee they took off for each parcel, if different.',
  'Every line is checked: ' + B('green', '✅ Paid') + ' ' + B('amber', '⚠️ Short paid') + ' ' + B('violet', '↑ Paid more') + ' ' + B('red', '❓ Unknown code') + ' ' + B('red', '🔁 Already paid') + '. Below the list you see the delivered parcels that are <b>not received yet</b>.',
  'Type the <b>amount received in the bank</b> – the program tells you if it differs from the total.', 'Click <b>Save settlement</b>. The payments are recorded, fully paid orders become <b>Payment settled</b>, and the courier fees are saved on the orders.'])}
${tip('<p>Make sure each parcel has the courier’s COD code (or tracking number) when it is shipped. Then matching is automatic, even for hundreds of parcels in one Excel sheet.</p>')}
<h2>Settlements, payments and daily totals</h2>
${img('u-settlements', 'COD & Payments → Courier settlements', 'm')}
<p><b>Courier settlements</b> lists every payment from couriers with expected, collected, fees, net and bank amounts – click one to see its parcels, print it or save it as PDF. <b>All payments</b> lists every payment and refund (with filters). <b>Daily summary</b> shows the totals per day and payment method.</p>
<h2>Problems</h2>
${img('u-problems', 'COD & Payments → Problems', 'm')}
<p>One list of everything to follow up: short-paid and over-paid parcels, unknown codes, bank amounts that differ, overdue COD, cancelled orders that still need a refund, and overpaid orders.</p>

${ch('Suppliers, purchases and expenses', 'Record the stock you buy and your business costs, so that your profit is correct.', 'Suppliers · Purchases · Expenses')}
${img('u-suppliers', 'Suppliers & Purchases', 'm')}
<h2>Recording a purchase</h2>
<div class="two"><div>${steps(['Click <b>+ Record a purchase</b>.', 'Choose the supplier, date and the supplier’s invoice number.', 'Add the products you received with the quantity and cost.', 'Type what you paid now (if anything) and click <b>Save – add to stock</b>.'])}
<p>The stock goes up and the products’ cost prices are updated. The <b>We owe</b> column shows the balance with each supplier – click <b>Pay</b> to record a payment.</p></div><div>${img('u-purchase', 'A purchase')}</div></div>
<h2>Expenses</h2>
${img('u-expenses', 'Expenses', 'm')}
<p>Click <b>+ Add expense</b> for ads, packing materials, rent, salaries and other costs. Courier charges, COD fees and payment-gateway fees recorded on orders are counted automatically – don’t add them again. Change the categories in <b>Settings → Orders & lists</b>.</p>

${ch('Reports', 'Nine reports, for any period, each ready to print or save as Excel, CSV or PDF.', 'The reports · Profit & loss · Exporting')}
${table(['Report', 'Shows'], [
  ['📈 Sales overview', 'Orders placed and revenue per day / month, by order source and by category.'],
  ['💰 Profit & loss', 'Revenue, product costs, courier charges, returned-parcel costs, gateway fees, expenses and <b>net profit</b>.'],
  ['🏆 Best & slow sellers', 'Best-selling products with profit, and products in stock that did not sell.'],
  ['🚚 Delivery & returns', 'Delivered, returned and failed parcels, reasons for failed deliveries, success by district, returned parcels.'],
  ['📦 Courier performance', 'Each courier’s deliveries, success rate, days to deliver, costs and COD.'],
  ['💵 COD & settlements', 'COD not paid yet per courier, settlements, and payment problems.'],
  ['👥 Customers', 'New and returning customers and top customers.'],
  ['📊 Stock value', 'Stock at cost and selling price, by category, returned and damaged.'],
  ['💸 Expenses', 'Expenses by category.']
])}
${img('u-report-pl', 'Reports → Profit & loss', 'm')}
${note('<p>Revenue and profit are counted when an order is <b>delivered</b>. Orders placed are counted on the order date. Choose the period at the top (today, this week, this month, last month, this year, all time or your own dates).</p>')}
<p>Click <b>📗 Excel</b>, <b>CSV</b>, <b>📄 PDF</b> or <b>🖨 Print</b> at the top of any report. The Orders, Customers, Products, Stock, Payments and Expenses lists can be exported the same way.</p>

${ch('Settings', 'Make STUDIO X OBM work the way your business works.', 'Orders & lists · Currencies · Messages · Printing · Activity log')}
${img('u-set-orders', 'Settings → Orders & lists', 'm')}
${table(['Tab', 'What you can set'], [
  ['🏢 Business', 'Name, logo, phone, address, website, currency, country calling code, screen lock. Load demo data / erase all data.'],
  ['🧾 Orders & lists', 'Order and package number format, default source, payment and delivery charge, restock level, when COD is overdue, risky-customer warning, and the lists of order sources, customer tags and expense categories.'],
  ['💱 Currencies', 'Other currencies with their exchange rate, for customers who pay in dollars, euros… Reports always use your own currency.'],
  ['💬 Messages', 'The ready-made messages for WhatsApp and the other apps.'],
  ['🖨 Printing & labels', 'Invoice text and bank details, receipt width, label size, what is printed on labels, quick print.'],
  ['💾 Backup & restore', 'Automatic, Google Drive and USB backups, restore.'],
  ['👥 Users', 'Users, permissions and the Admin recovery code.'],
  ['🖧 Multi-computer', 'Sharing with extra computers in the office.'],
  ['📜 Activity log', 'Who did what and when (Admin only).'],
  ['⬆️ Software update', 'Install a new version.']
])}
<h2>Ready-made messages</h2>
${img('u-set-msgs', 'Settings → Messages', 'm')}
<p>Change any message or add your own. The words in curly brackets are filled in automatically, for example <b>{name}</b>, <b>{order}</b>, <b>{total}</b>, <b>{items}</b>, <b>{tracking}</b>, <b>{trackLink}</b>, <b>{codLine}</b>, <b>{balance}</b>, <b>{shop}</b>.</p>
<h2>Currencies</h2>
${img('u-set-cur', 'Settings → Currencies', 'm')}
<p>Add a currency with how much one unit is worth in your currency (for example $1 = Rs. 300). In the order window you can then choose the currency; the order remembers the rate used.</p>
<h2>Printing & labels</h2>
${img('u-set-print', 'Settings → Printing & labels', 'm')}
${tip('<p>Using an A4 printer <b>and</b> a label printer? Leave <b>Quick print</b> off, so you can choose the printer each time. For thermal labels, set the paper size in the printer’s own settings too.</p>')}

${ch('Questions and answers', 'Quick answers to common questions.', 'FAQ · Support')}
${table(['Question', 'Answer'], [
  ['Can two people work at the same time?', 'Yes – on one computer with different users (sign out / lock), or on several computers with the multi-computer upgrade (Installation Guide, chapter 9).'],
  ['Does it need the internet?', 'No. Only for activating the licence, opening WhatsApp / tracking links, and Google Drive backups.'],
  ['Where is my data?', 'On your own computer, with hourly backups in Documents\\STUDIO X OBM Backups. Keep a copy in Google Drive or on a USB drive too.'],
  ['A customer changed their phone number.', 'Edit the customer and add the new number as the second phone, so their history stays together.'],
  ['The courier paid less for a parcel.', 'Record the settlement – the parcel shows as Short paid and stays on the Problems list until it is paid or settled.'],
  ['I marked an order shipped by mistake.', 'Open it and use the status buttons to move it back; the stock comes back.'],
  ['How do I start again after trying the demo data?', 'Settings → Business → Erase all data (type DELETE). Users and settings are kept.'],
  ['Can I change the order numbers?', 'Yes, in Settings → Orders & lists (prefix and first number).'],
  ['WhatsApp opens a wrong number.', 'Check the country calling code in Settings → Business and the phone number on the order.']
])}
<h2>Need help?</h2>
<p>Email <b>studioxpos@gmail.com</b> with your question, a picture of the screen if possible, and your Computer ID (About page). STUDIO X OBM is made by <b>STUDIO X</b>, Sri Lanka.</p>
`;
build('STUDIO-X-OBM-User-Guide.pdf', 'User Guide',
  cover({eye:'USER GUIDE', title:'Run your online shop with<br><em>STUDIO X OBM</em>', sub:'Orders from every channel, customers, products and stock, couriers and shipping labels, COD payments and reports – explained step by step.', shot:'u-orders'}), body);
