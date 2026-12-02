/* ==========================================================================
   Customer dashboard — same demo store as the storefront.
   Everything happens here: catalog, cart, payment, receipt.
   ========================================================================== */

(() => {
  const app = document.getElementById("app");
  const gate = document.getElementById("gate");
  const view = document.getElementById("view");
  const title = document.getElementById("pageTitle");
  const sub = document.getElementById("pageSub");
  const toast = document.getElementById("toast");

  let state = AS.load();
  let draft = null;            // { invoice, amount, productId }
  let panel = route().panel;
  let arg = route().arg;

  function route() {
    const h = (location.hash || "#overview").slice(1);
    const [p, a] = h.split("/");
    return { panel: p || "overview", arg: a || "" };
  }

  const COPIES = {
    overview: ["Overview", "Everything you own, in one place."],
    licences: ["My licences", "Keys, seats and expiry for every product."],
    catalog: ["Buy a product", "Add a licence to the cart — payment happens right here."],
    checkout: ["Checkout", "Confirm the item, choose how you pay."],
    orders: ["Orders", "Every purchase with its reference."],
    invoices: ["Invoices", "Printable receipts, same format as the licence server."],
    support: ["Support", "Talk to a human, usually within the hour."],
    settings: ["Settings", "Your account details."]
  };

  /* ------------------------------------------------------------------ gate */
  function showGate() {
    gate.hidden = false;
    app.hidden = true;
    const email = (state.user && state.user.email) || "";
    document.getElementById("gEmail").value = email;
    document.getElementById("gGo").onclick = () => {
      const e = document.getElementById("gEmail").value.trim();
      if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(e)) {
        document.getElementById("gGo").textContent = "Enter a valid email";
        return;
      }
      AS.signIn(e);
      state = AS.load();
      boot();
    };
  }

  /* ------------------------------------------------------------------ bits */
  function pillFor(l) {
    const left = AS.daysLeft(l.expires);
    if (l.status === "revoked") return '<span class="pill" style="color:var(--bad);border:1px solid rgba(211,58,58,.32);background:rgba(211,58,58,.10)">REVOKED</span>';
    if (left === 0) return '<span class="pill" style="color:var(--bad);border:1px solid rgba(211,58,58,.32);background:rgba(211,58,58,.10)">EXPIRED</span>';
    if (left !== null && left <= 5) return `<span class="pill warn">${left}D LEFT</span>`;
    return '<span class="pill ok">ACTIVE</span>';
  }

  function licenceCard(l) {
    const left = AS.daysLeft(l.expires);
    const pct = l.days ? Math.max(2, Math.min(100, Math.round((left / l.days) * 100))) : 100;
    const used = (l.devices || []).length;
    return `
      <div class="lic">
        <div class="h">
          <div>
            <h4>${l.product}</h4>
            <div class="meta">${l.key.split("-")[0]} · order ${l.orderId} · ${l.days} days</div>
          </div>
          ${pillFor(l)}
        </div>
        <div class="keybox">
          <span class="k">${l.key}</span>
          <button class="btn btn-ghost btn-sm" data-copy="${l.key}">Copy</button>
        </div>
        <div>
          <div class="bar"><i style="width:${pct}%"></i></div>
          <div class="sub-meta" style="margin-top:7px">
            <span>${left === 0 ? "expired" : left + " days left"}</span>
            <span>expires ${l.expires}</span>
          </div>
        </div>
        <div style="display:flex;gap:6px;flex-wrap:wrap">
          <button class="btn btn-ghost btn-sm" data-dev="${l.key}">${used} of ${l.seats} PC${l.seats === 1 ? "" : "s"}</button>
          <button class="btn btn-ghost btn-sm" data-receipt="${l.orderId}">Receipt</button>
          <a class="btn btn-ghost btn-sm" href="#support">Need help</a>
        </div>
      </div>`;
  }

  function prodCard(p) {
    return `
      <div class="lic">
        <div class="h">
          <div><h4>${p.name}</h4><div class="meta">${p.tag} · ${p.delivery} · ${p.days} days</div></div>
          <div class="price" style="font-size:17px">${AS.money(p.price)}</div>
        </div>
        <p style="margin:0;color:var(--dim);font-size:13px">${p.desc}</p>
        <div style="display:flex;gap:6px">
          <button class="btn btn-primary btn-sm" data-add="${p.id}">Add to cart</button>
          <a class="btn btn-ghost btn-sm" href="#licences">My licences</a>
        </div>
      </div>`;
  }


  function pendingBlock() {
    const rows = state.orders.filter((o) => o.status === "pending");
    if (!rows.length) return "";
    return `<div class="panel" style="margin-top:0;border-color:rgba(180,83,9,.35)">
      <div class="panel-h"><h3>Waiting for verification</h3>
        <div class="right"><button class="btn btn-ghost btn-sm" id="syncBtn">Check now</button></div></div>
      <div class="panel-b" style="display:grid;gap:8px">
        ${rows.map((o) => `<div class="pb-row" style="border:1px solid var(--line);border-radius:10px;padding:10px 12px">
          <span><b>${o.product}</b><div style="font-size:11.5px;color:var(--dim)">${o.invoice || o.id}${o.trx ? " · TrxID " + o.trx : ""}</div></span>
          <span style="display:flex;gap:8px;align-items:center">${AS.money(o.amount)}
            <span class="pill warn">PENDING</span></span>
        </div>`).join("")}
        <p style="font-size:11.5px;color:var(--dim-2);margin:0">
          We check the transaction in bKash/Nagad and issue your key. It appears under <b>My licences</b>.
        </p>
      </div></div>`;
  }

  /* --------------------------------------------------------------- panels */
  function renderOverview() {
    const lics = state.licences;
    const active = lics.filter((l) => AS.daysLeft(l.expires) > 0).length;
    const devices = lics.reduce((a, l) => a + (l.devices || []).length, 0);
    const next = lics.filter((l) => AS.daysLeft(l.expires) !== null)
      .sort((a, b) => AS.daysLeft(a.expires) - AS.daysLeft(b.expires))[0];
    const spent = state.orders.filter((o) => o.status === "paid").reduce((a, o) => a + Number(o.amount || 0), 0);
    const cart = AS.cartProduct();

    return `
      ${cart ? `<div class="panel" style="margin-top:0;border-color:rgba(232,93,18,.35)">
        <div class="panel-b" style="display:flex;gap:12px;align-items:center;flex-wrap:wrap">
          <div style="flex:1 1 240px">
            <div style="font-family:var(--mono);font-size:10px;letter-spacing:.16em;color:var(--accent)">IN YOUR CART</div>
            <div style="font-weight:600;margin-top:3px">${cart.name} · ${AS.money(cart.price)}</div>
          </div>
          <a class="btn btn-primary btn-sm" href="#checkout">Go to checkout</a>
        </div></div>` : ""}

      ${pendingBlock()}

      <div class="cards">
        <div class="stat"><div class="k">Active licences</div><div class="v">${active}</div><div class="m">${lics.length} total</div></div>
        <div class="stat"><div class="k">Machines</div><div class="v">${devices}</div><div class="m">of ${lics.reduce((a, l) => a + l.seats, 0)} seats</div></div>
        <div class="stat"><div class="k">Next renewal</div><div class="v">${next ? AS.daysLeft(next.expires) + "d" : "—"}</div><div class="m">${next ? next.product : "nothing scheduled"}</div></div>
        <div class="stat"><div class="k">Spent</div><div class="v">${AS.money(spent)}</div><div class="m">${state.orders.length} order${state.orders.length === 1 ? "" : "s"}</div></div>
      </div>

      <div class="panel">
        <div class="panel-h"><h3>Your licences</h3><div class="right"><a class="btn btn-ghost btn-sm" href="#catalog">Buy another</a></div></div>
        <div class="panel-b">
          ${lics.length ? lics.slice(0, 3).map(licenceCard).join("") :
            `<div class="empty">No licences yet. <a href="#catalog" style="color:var(--accent)">Browse the catalog</a>.</div>`}
        </div>
      </div>

      <div class="panel">
        <div class="panel-h"><h3>Recent orders</h3><div class="right"><a class="btn btn-ghost btn-sm" href="#orders">All orders</a></div></div>
        ${ordersTable(state.orders.slice(0, 4))}
      </div>`;
  }

  function ordersTable(rows) {
    if (!rows.length) return `<div class="empty">No orders yet.</div>`;
    return `<table class="tbl">
      <thead><tr><th>Order</th><th>Product</th><th>Date</th><th>Method</th><th>Amount</th><th>Status</th></tr></thead>
      <tbody>${rows.map((o) => `
        <tr>
          <td class="mono">${o.id}</td>
          <td><b>${o.product}</b></td>
          <td>${o.date}</td>
          <td>${o.method}</td>
          <td><b>${AS.money(o.amount)}</b></td>
          <td>${o.status === "paid" ? '<span class="pill ok">PAID</span>' : '<span class="pill warn">AWAITING</span>'}</td>
        </tr>`).join("")}</tbody>
    </table>`;
  }

  function renderLicences() {
    const pend = pendingBlock();
    if (!state.licences.length) return `<div class="panel"><div class="empty">Nothing here yet. <a href="#catalog" style="color:var(--accent)">Buy your first licence</a>.</div></div>` + pend;
    return pend + `<div class="panel"><div class="panel-h"><h3>${state.licences.length} licences</h3>
        <div class="right"><a class="btn btn-ghost btn-sm" href="#catalog">Buy another</a></div></div>
      <div class="panel-b">${state.licences.map(licenceCard).join("")}</div></div>`;
  }

  function renderCatalog() {
    return `<div class="panel" style="margin-top:0"><div class="panel-h"><h3>Catalog</h3>
        <div class="right"><span style="font-size:12px;color:var(--dim)">Same prices as the storefront</span></div></div>
      <div class="panel-b" style="display:grid;gap:10px">${AS.products.map(prodCard).join("")}</div></div>`;
  }

  function renderCheckout() {
    const p = AS.cartProduct();
    if (!p) {
      return `<div class="panel" style="margin-top:0"><div class="empty">
        Your cart is empty. <a href="#catalog" style="color:var(--accent)">Pick a product</a>.
      </div></div>`;
    }
    const demoOn = new URLSearchParams(location.search).get("demo") === "1";
    return `
      <div class="cols" style="align-items:start">
        <div class="panel" style="margin-top:0">
          <div class="panel-h"><h3>Order summary</h3></div>
          <div class="panel-b">
            <div class="summary" style="margin:0">
              <div class="r"><span>${p.name}</span><b>${AS.money(p.price)}</b></div>
              <div class="r"><span>Duration</span><b>${p.days} days</b></div>
              <div class="r"><span>Machines</span><b>${p.seats}</b></div>
              <div class="r"><span>Delivery</span><b>${p.delivery}</b></div>
              <div class="r total"><span>Total</span><b>${AS.money(p.price)}</b></div>
            </div>
          </div>
        </div>

        <div class="panel" style="margin-top:0">
          <div class="panel-h"><h3>How you pay</h3></div>
          <div class="panel-b" style="display:grid;gap:10px">
            <label class="payopt"><input type="radio" name="pm" value="bKash" checked>
              <span><b>bKash</b><i>Send money, then enter the transaction ID</i></span></label>
            <label class="payopt"><input type="radio" name="pm" value="Nagad">
              <span><b>Nagad</b><i>Same steps, Nagad wallet</i></span></label>
            <label class="payopt"><input type="radio" name="pm" value="WhatsApp">
              <span><b>WhatsApp</b><i>Arrange it with us on ${AS.WA_NUMBER}</i></span></label>

            <div class="paybox" id="paybox">
              <div class="pb-row"><span>Send exactly</span><b>${AS.money(p.price)}</b></div>
              <div class="pb-row"><span>To (Send Money)</span>
                <b class="mono">${AS.WA_NUMBER}
                  <button class="btn btn-ghost btn-sm" data-copy="${AS.WA_TEL}" style="margin-left:6px">Copy</button>
                </b>
              </div>
              <div class="pb-row"><span>Reference</span><b class="mono" id="refNo">reserving…</b></div>
              <div class="pb-note">bKash or Nagad → <b>Send Money</b> to the number above and put the
                <b>reference</b> above in the bKash "Reference" box. Then type the Transaction ID here.</div>
              <div class="field" style="margin:10px 0 0">
                <label>Transaction ID <span style="color:var(--accent)">*</span></label>
                <input id="trx" placeholder="e.g. 9F2K7LQ1XZ" autocomplete="off">
              </div>
            </div>

            <button class="btn btn-primary btn-block" id="payBtn">Submit payment</button>
            <p style="font-size:11.5px;color:var(--dim-2);margin:2px 0 0">
              We check the transaction and the licence appears under <b>My licences</b> — usually within 30 minutes.
            </p>
            ${demoOn ? `<p style="font-size:10.5px;color:var(--dim-2);margin:0;opacity:.8">
              Demo build:
              <a href="#" id="demoPay" style="color:var(--dim-2);text-decoration:underline">skip verification and issue the key now</a>.
            </p>` : ""}
          </div>
        </div>
      </div>`;
  }

  function renderOrders() {
    return `<div class="panel" style="margin-top:0"><div class="panel-h"><h3>Order history</h3></div>${ordersTable(state.orders)}</div>`;
  }

  function renderInvoices() {
    if (!state.orders.length) return `<div class="panel" style="margin-top:0"><div class="empty">No invoices yet.</div></div>`;
    return `<div class="panel" style="margin-top:0">
      <div class="panel-h"><h3>Invoices</h3></div>
      <table class="tbl">
        <thead><tr><th>Invoice</th><th>Product</th><th>Date</th><th>Amount</th><th>Status</th><th></th></tr></thead>
        <tbody>${state.orders.map((o) => `
          <tr>
            <td class="mono">${o.invoice || "—"}</td>
            <td><b>${o.product}</b></td>
            <td>${o.date}</td>
            <td>${AS.money(o.amount)}</td>
            <td>${o.status === "paid" ? '<span class="pill ok">PAID</span>' : '<span class="pill warn">AWAITING</span>'}</td>
            <td style="text-align:right"><button class="btn btn-ghost btn-sm" data-receipt="${o.id}">View</button></td>
          </tr>`).join("")}</tbody>
      </table>
    </div>`;
  }

  /* --------------------------------------------------------------- receipt */
  function receipt(orderId) {
    const o = state.orders.find((x) => x.id === orderId);
    if (!o) { location.hash = "#invoices"; return; }
    const lic = state.licences.find((l) => l.orderId === orderId) || null;
    const u = state.user || {};
    const paid = o.status === "paid";
    const unit = lic ? Math.round((o.amount / (lic.days || 1)) * 100) / 100 : o.amount;
    const vatRate = 0;
    const vat = Math.round((o.amount * vatRate / 100) * 100) / 100;
    const sub = Math.round((o.amount - vat) * 100) / 100;

    title.textContent = "Receipt";
    sub.textContent = paid ? "Paid — print or save as PDF." : "Awaiting payment.";

    view.innerHTML = `
      <div class="rcp">
        <div class="rcp-top">
          <div class="rcp-brand">
            <img src="assets/logo.png" alt="">
            <div>
              <div class="rcp-name">Automation Studio</div>
              <div class="rcp-meta">Dhaka, Bangladesh<br>${AS.WA_NUMBER} · automationstudio.online</div>
            </div>
          </div>
          <div class="rcp-doc">
            <div class="rcp-kind">Tax Invoice</div>
            <div class="rcp-no">${o.invoice || "—"}</div>
            <div class="rcp-date">Issued ${o.date}</div>
            <div class="rcp-stamp ${paid ? "paid" : "pending"}">${paid ? "PAID" : "PENDING"}</div>
          </div>
        </div>

        <div class="rcp-bill">
          <div class="rcp-label">Billed to</div>
          <div class="rcp-who">${u.name || "—"}</div>
          <div class="rcp-meta">${[u.phone, u.email].filter(Boolean).join(" · ") || "—"}</div>
        </div>

        <table class="rcp-table">
          <thead><tr><th>Description</th><th class="r">Days</th><th class="r">Rate</th><th class="r">Amount</th></tr></thead>
          <tbody>
            <tr>
              <td><b>${o.product} licence</b><div class="rcp-sub">${lic ? lic.seats + " computer" + (lic.seats === 1 ? "" : "s") : "pending issue"}</div></td>
              <td class="r">${lic ? lic.days : "—"}</td>
              <td class="r">${AS.money(unit)}</td>
              <td class="r">${AS.money(o.amount)}</td>
            </tr>
          </tbody>
        </table>

        <div class="rcp-totals">
          <div><span>Subtotal (excl. VAT)</span><span>${AS.money(sub)}</span></div>
          <div><span>VAT ${vatRate}%</span><span>${AS.money(vat)}</span></div>
          <div class="rcp-grand"><span>Total</span><span>${AS.money(o.amount)}</span></div>
        </div>

        <div class="rcp-pay">
          <div style="text-align:right">
            <div class="rcp-label">${paid ? "Paid via" : "Payment method"}</div>
            <div class="rcp-payname">${o.method}</div>
            ${o.trx && o.trx !== "DEMO" ? `<div class="rcp-meta" style="margin-top:2px">TrxID ${o.trx}</div>` : ""}
          </div>
        </div>

        <div class="rcp-key">
          <div class="rcp-label">Licence key</div>
          <div class="rcp-keyval">${lic ? lic.key : "Issued after payment"}</div>
          ${lic ? `<div class="rcp-meta">Expires ${lic.expires} · ${lic.seats} computer${lic.seats === 1 ? "" : "s"}</div>` : ""}
        </div>

        <div class="rcp-foot">
          <div class="rcp-terms">${paid ? "Paid on " + o.date + ". " : (o.trx ? "Payment submitted on " + o.date + " (TrxID " + o.trx + "). We verify it and issue the licence. " : "Payment pending. ")}
            This licence is non-transferable and is locked to the registered computer once it is activated.</div>
          <div class="rcp-sign"><div class="rcp-line"></div>Authorised signature</div>
        </div>
      </div>

      <div class="no-print" style="display:flex;gap:8px;justify-content:center;margin-top:16px">
        ${paid ? '<button class="btn btn-primary" onclick="window.print()">Print / save PDF</button>' :
          `<a class="btn btn-primary" href="${AS.waLink("Payment proof for " + (o.invoice || o.id) + (o.trx ? " — TrxID " + o.trx : "") + " — " + AS.money(o.amount))}" target="_blank" rel="noopener">Send proof on WhatsApp</a>`}
        <a class="btn btn-ghost" href="#invoices">Back to invoices</a>
      </div>`;
  }

  function renderSupport() {
    return `
      <div class="panel" style="margin-top:0">
        <div class="panel-h"><h3>Talk to us</h3></div>
        <div class="panel-b" style="display:grid;gap:10px">
          <a class="lic" href="https://wa.me/8801886609972" target="_blank" rel="noopener" style="text-decoration:none">
            <div class="h"><div><h4>WhatsApp</h4><div class="meta">${AS.WA_NUMBER} · fastest</div></div><span class="pill ok">ONLINE</span></div>
          </a>
          <div class="lic">
            <div class="h"><div><h4>Replace a computer</h4><div class="meta">Release the seat, then activate on the new PC</div></div></div>
            <p style="margin:0;color:var(--dim);font-size:13px">Open <b>My licences</b>, press the PCs button, and release the machine you no longer use. The key then activates elsewhere.</p>
          </div>
          <div class="lic">
            <div class="h"><div><h4>Payments</h4><div class="meta">bKash · Nagad · WhatsApp</div></div></div>
            <p style="margin:0;color:var(--dim);font-size:13px">Every order carries an invoice number. Quote it on WhatsApp and we can find the payment instantly.</p>
          </div>
        </div>
      </div>`;
  }

  function renderSettings() {
    const u = state.user || {};
    return `
      <div class="panel" style="margin-top:0">
        <div class="panel-h"><h3>Account</h3></div>
        <div class="panel-b" style="max-width:520px">
          <div class="field"><label>Name <span style="color:var(--accent)">*</span></label><input id="sName" value="${u.name || ""}"></div>
          <div class="field"><label>Phone <span style="color:var(--accent)">*</span></label><input id="sPhone" value="${u.phone || ""}" inputmode="tel"></div>
          <div class="field"><label>Email <span style="color:var(--accent)">*</span></label><input id="sMail" value="${u.email || ""}" type="email"></div>
          <button class="btn btn-primary" id="sSave">Save changes</button>
          <p style="font-size:11.5px;color:var(--dim-2);margin:14px 0 0">
            Demo account: details stay in this browser. With the backend live this writes to your customer record.
          </p>
        </div>
      </div>`;
  }


  /* -------------------------------------------------------- invoice + sync */
  async function hydrateCheckout() {
    const p = AS.cartProduct();
    const el = document.getElementById("refNo");
    if (!p || !el) return;
    if (draft && draft.productId === p.id) { el.textContent = draft.invoice; return; }

    try {
      const j = await AS.reserveInvoice(p, state.user);
      draft = { invoice: j.invoice, amount: j.amount, productId: p.id };
      el.textContent = j.invoice;
      el.style.color = "var(--text)";
    } catch (e) {
      el.textContent = "server unreachable";
      el.style.color = "var(--warning, #B45309)";
      showToast("Could not reserve an invoice — " + e.message);
    }
  }

  async function syncPending() {
    const pend = state.orders.filter((o) => o.status === "pending" && /^INV-/.test(o.invoice || ""));
    if (!pend.length) return false;
    let changed = false;
    for (const o of pend) {
      try {
        const j = await AS.orderStatus(o.invoice, state.user.phone);
        if (j.ok && j.status === "confirmed" && j.key) {
          if (!state.licences.some((l) => l.key === j.key)) {
            const p = AS.products.find((x) => x.name === o.product) || { days: 30, seats: 1 };
            state.licences.unshift({
              key: j.key, product: o.product, productId: o.productId,
              seats: p.seats || 1, started: o.date, expires: (j.expires || "").slice(0, 10),
              days: p.days || 30, status: "active", orderId: o.id, devices: [], price: o.amount,
            });
          }
          o.status = "paid";
          changed = true;
        } else if (j.ok && j.status === "rejected") {
          o.status = "rejected";
          changed = true;
        }
      } catch (e) { /* offline: try later */ }
    }
    if (changed) { AS.save(state); state = AS.load(); }
    return changed;
  }

  /* --------------------------------------------------------------- router */
  function render() {
    const [t, s] = COPIES[panel] || COPIES.overview;
    title.textContent = t;
    sub.textContent = s;
    document.querySelectorAll(".side a[data-p]").forEach((a) => a.classList.toggle("on", a.dataset.p === panel));
    const badge = document.getElementById("cartBadge");
    if (badge) badge.hidden = !AS.cartProduct();

    if (panel === "overview") view.innerHTML = renderOverview();
    else if (panel === "licences") view.innerHTML = renderLicences();
    else if (panel === "catalog") view.innerHTML = renderCatalog();
    else if (panel === "checkout") { view.innerHTML = renderCheckout(); hydrateCheckout(); }
    else if (panel === "orders") view.innerHTML = renderOrders();
    else if (panel === "invoices") view.innerHTML = renderInvoices();
    else if (panel === "support") view.innerHTML = renderSupport();
    else if (panel === "settings") view.innerHTML = renderSettings();
    else if (panel === "receipt") { receipt(arg); return; }
    else view.innerHTML = renderOverview();
  }

  function showToast(msg) {
    toast.textContent = msg;
    toast.classList.add("on");
    clearTimeout(showToast._t);
    showToast._t = setTimeout(() => toast.classList.remove("on"), 2200);
  }

  /* --------------------------------------------------------------- events */
  document.addEventListener("click", async (e) => {
    const copy = e.target.closest("[data-copy]");
    if (copy) {
      try { await navigator.clipboard.writeText(copy.dataset.copy); showToast("Key copied"); }
      catch { showToast("Select the key and copy it manually"); }
      return;
    }

    const rec = e.target.closest("[data-receipt]");
    if (rec) { location.hash = "#receipt/" + rec.dataset.receipt; return; }

    const add = e.target.closest("[data-add]");
    if (add) {
      AS.addToCart(add.dataset.add);
      state = AS.load();
      location.hash = "#checkout";
      showToast("Added to cart");
      return;
    }

    const dev = e.target.closest("[data-dev]");
    if (dev) {
      const l = state.licences.find((x) => x.key === dev.dataset.dev);
      if (!l) return;
      const used = (l.devices || []).length;
      if (used < l.seats) {
        l.devices = [...(l.devices || []), { id: "PC-" + AS.group(8), at: AS.stamp() }];
        AS.save(state); render(); showToast("This computer is now activated");
      } else {
        l.devices = [];
        AS.save(state); render(); showToast("Seat released — activate on the new PC");
      }
      return;
    }

    const demo = e.target.closest("#demoPay");
    if (demo) {
      e.preventDefault();
      const p = AS.cartProduct();
      if (!p) return;
      const method = (document.querySelector('input[name="pm"]:checked') || {}).value || "bKash";
      const { order } = AS.pay(method, { trxId: "DEMO", verifyNow: true });
      state = AS.load();
      location.hash = "#receipt/" + order.id;
      showToast("Demo: key issued");
      return;
    }

    const payBtn = e.target.closest("#payBtn");
    if (payBtn) {
      const method = (document.querySelector('input[name="pm"]:checked') || {}).value || "bKash";
      const trxEl = document.getElementById("trx");
      const trx = trxEl ? trxEl.value.trim().toUpperCase() : "";
      const p = AS.cartProduct();
      if (!p) return;

      if (method !== "WhatsApp" && trx.length < 6) {
        showToast("Enter the Transaction ID");
        if (trxEl) trxEl.focus();
        return;
      }

      if (!draft || !draft.invoice) {
        showToast("Still reserving the invoice — one moment");
        return;
      }

      if (method !== "WhatsApp") {
        const res = await AS.submitPayment(draft.invoice, trx, method, state.user.phone);
        if (!res.ok) { showToast(res.message || "Could not submit the payment"); return; }
      }

      const { order } = AS.pay(method, { trxId: trx, invoice: draft.invoice, verifyNow: false });
      draft = null;
      state = AS.load();

      if (method === "WhatsApp") {
        const msg = `Hi! I want to pay for ${p.name} — ${AS.money(p.price)} (${order.invoice}). Account: ${state.user.name}, ${state.user.phone}`;
        window.open(AS.waLink(msg), "_blank", "noopener");
      }
      location.hash = "#receipt/" + order.id;
      showToast(method === "WhatsApp" ? "Order saved — finish on WhatsApp" : "Payment submitted — waiting for verification");
      return;
    }

    const sync = e.target.closest("#syncBtn");
    if (sync) {
      sync.textContent = "Checking…";
      const got = await syncPending();
      render();
      showToast(got ? "Verified — key added" : "Not verified yet");
      return;
    }

    const save = e.target.closest("#sSave");
    if (save) {
      state.user = {
        ...state.user,
        name: document.getElementById("sName").value,
        phone: document.getElementById("sPhone").value,
        email: document.getElementById("sMail").value
      };
      AS.save(state); showToast("Saved"); render();
      return;
    }

    const nav = e.target.closest(".side a[data-p]");
    if (nav) {
      e.preventDefault();
      panel = nav.dataset.p; arg = "";
      history.replaceState(null, "", "#" + panel);
      render();
      return;
    }
  });

  document.getElementById("signOut").onclick = () => {
    localStorage.removeItem("as_state_v1");
    location.href = "index.html";
  };

  addEventListener("hashchange", () => {
    const r = route();
    panel = r.panel; arg = r.arg;
    if (state.user) { state = AS.load(); render(); }
  });

  /* ----------------------------------------------------------------- boot */
  function boot() {
    state = AS.load();
    const who = document.getElementById("whoName");
    const mail = document.getElementById("whoMail");
    if (who) who.textContent = (state.user && state.user.name) || "Guest";
    if (mail) mail.textContent = (state.user && state.user.phone) || "";

    if (!state.user) { showGate(); return; }
    gate.hidden = true;
    app.hidden = false;
    syncPending().then((ch) => { if (ch) { state = AS.load(); render(); } });

    const r = route();
    panel = r.panel; arg = r.arg;
    render();

    if (new URLSearchParams(location.search).get("welcome")) {
      showToast("Account created — licence is in your cart");
      history.replaceState(null, "", "app.html#" + panel);
    }
  }

  boot();
})();
