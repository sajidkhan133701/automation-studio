/* ==========================================================================
   Customer dashboard — reads the same demo store as the storefront.
   ========================================================================== */

(() => {
  const app = document.getElementById("app");
  const gate = document.getElementById("gate");
  const view = document.getElementById("view");
  const title = document.getElementById("pageTitle");
  const sub = document.getElementById("pageSub");
  const toast = document.getElementById("toast");

  let state = AS.load();
  let panel = (location.hash || "#overview").slice(1);

  const COPIES = {
    overview: ["Overview", "Everything you own, in one place."],
    licences: ["My licences", "Keys, seats and expiry for every product."],
    orders: ["Orders", "Every purchase with its reference."],
    invoices: ["Invoices", "Printable receipts for your records."],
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

  /* ----------------------------------------------------------------- theme */
  function pillFor(l) {
    const left = AS.daysLeft(l.expires);
    if (l.status === "revoked") return '<span class="pill" style="color:#FF6B6B;border:1px solid rgba(255,107,107,.3);background:rgba(255,107,107,.1)">REVOKED</span>';
    if (left === 0) return '<span class="pill" style="color:#FF6B6B;border:1px solid rgba(255,107,107,.3);background:rgba(255,107,107,.1)">EXPIRED</span>';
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

  /* --------------------------------------------------------------- panels */
  function renderOverview() {
    const lics = state.licences;
    const active = lics.filter((l) => AS.daysLeft(l.expires) > 0).length;
    const devices = lics.reduce((a, l) => a + (l.devices || []).length, 0);
    const next = lics.filter((l) => AS.daysLeft(l.expires) !== null)
      .sort((a, b) => AS.daysLeft(a.expires) - AS.daysLeft(b.expires))[0];
    const spent = state.orders.reduce((a, o) => a + Number(o.amount || 0), 0);

    return `
      <div class="cards">
        <div class="stat"><div class="k">Active licences</div><div class="v">${active}</div><div class="m">${lics.length} total</div></div>
        <div class="stat"><div class="k">Machines</div><div class="v">${devices}</div><div class="m">of ${lics.reduce((a, l) => a + l.seats, 0)} seats</div></div>
        <div class="stat"><div class="k">Next renewal</div><div class="v">${next ? AS.daysLeft(next.expires) + "d" : "—"}</div><div class="m">${next ? next.product : "nothing scheduled"}</div></div>
        <div class="stat"><div class="k">Spent</div><div class="v">${AS.money(spent)}</div><div class="m">${state.orders.length} order${state.orders.length === 1 ? "" : "s"}</div></div>
      </div>

      <div class="panel">
        <div class="panel-h"><h3>Your licences</h3><div class="right"><a class="btn btn-ghost btn-sm" href="index.html#products">Add one</a></div></div>
        <div class="panel-b">
          ${lics.length ? lics.slice(0, 3).map(licenceCard).join("") :
            `<div class="empty">No licences yet. <a href="index.html#products" style="color:var(--accent)">Browse the catalog</a>.</div>`}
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
          <td><span class="pill ok">PAID</span></td>
        </tr>`).join("")}</tbody>
    </table>`;
  }

  function renderLicences() {
    if (!state.licences.length) return `<div class="panel"><div class="empty">Nothing here yet. <a href="index.html#products" style="color:var(--accent)">Buy your first licence</a>.</div></div>`;
    return `<div class="panel"><div class="panel-h"><h3>${state.licences.length} licences</h3>
        <div class="right"><a class="btn btn-ghost btn-sm" href="index.html#products">Buy another</a></div></div>
      <div class="panel-b">${state.licences.map(licenceCard).join("")}</div></div>`;
  }

  function renderOrders() {
    return `<div class="panel"><div class="panel-h"><h3>Order history</h3></div>${ordersTable(state.orders)}</div>`;
  }

  function renderInvoices() {
    if (!state.orders.length) return `<div class="panel"><div class="empty">No invoices yet.</div></div>`;
    return `<div class="panel">
      <div class="panel-h"><h3>Invoices</h3></div>
      <table class="tbl">
        <thead><tr><th>Invoice</th><th>Product</th><th>Date</th><th>Amount</th><th></th></tr></thead>
        <tbody>${state.orders.map((o) => `
          <tr>
            <td class="mono">INV-${o.date.slice(0, 4)}-${o.id.replace("AS-", "")}</td>
            <td><b>${o.product}</b></td>
            <td>${o.date}</td>
            <td>${AS.money(o.amount)}</td>
            <td style="text-align:right"><button class="btn btn-ghost btn-sm" data-receipt="${o.id}">View</button></td>
          </tr>`).join("")}</tbody>
      </table>
    </div>`;
  }

  function renderSupport() {
    return `
      <div class="panel">
        <div class="panel-h"><h3>Talk to us</h3></div>
        <div class="panel-b" style="display:grid;gap:10px">
          <a class="lic" href="https://wa.me/8801410014442" target="_blank" rel="noopener" style="text-decoration:none">
            <div class="h"><div><h4>WhatsApp</h4><div class="meta">+880 1410 014442 · fastest</div></div><span class="pill ok">ONLINE</span></div>
          </a>
          <a class="lic" href="mailto:developerx444@gmail.com" style="text-decoration:none">
            <div class="h"><div><h4>Email</h4><div class="meta">developerx444@gmail.com</div></div><span class="pill ok">REPLIES</span></div>
          </a>
          <div class="lic">
            <div class="h"><div><h4>Replace a computer</h4><div class="meta">Release the seat, then activate on the new PC</div></div></div>
            <p style="margin:0;color:var(--dim);font-size:13px">Open <b>My licences</b>, press the PCs button, and release the machine you no longer use. The key then activates elsewhere.</p>
          </div>
        </div>
      </div>`;
  }

  function renderSettings() {
    const u = state.user || {};
    return `
      <div class="panel">
        <div class="panel-h"><h3>Account</h3></div>
        <div class="panel-b" style="max-width:520px">
          <div class="field"><label>Name</label><input id="sName" value="${u.name || ""}"></div>
          <div class="field"><label>Email</label><input id="sMail" value="${u.email || ""}"></div>
          <div class="field"><label>Phone</label><input id="sPhone" value="${u.phone || ""}"></div>
          <button class="btn btn-primary" id="sSave">Save changes</button>
          <p style="font-size:11.5px;color:var(--dim-2);margin:14px 0 0">
            Demo account: details stay in this browser. With the backend live, this writes to your customer record.
          </p>
        </div>
      </div>`;
  }

  /* ------------------------------------------------------------- invoice -- */
  function invoice(orderId) {
    const o = state.orders.find((x) => x.id === orderId);
    if (!o) return;
    const lic = state.licences.find((l) => l.orderId === orderId);
    const u = state.user || {};
    title.textContent = "Invoice " + o.id;
    sub.textContent = "Printable receipt";
    view.innerHTML = `
      <div class="invoice">
        <div class="ih">
          <div>
            <h3>Automation Studio</h3>
            <div class="inv-no">Dhaka, Bangladesh · developerx444@gmail.com</div>
          </div>
          <div style="text-align:right">
            <div class="inv-no">INVOICE</div>
            <div style="font-family:var(--mono);font-size:13px">INV-${o.date.slice(0, 4)}-${o.id.replace("AS-", "")}</div>
            <div class="inv-no" style="margin-top:4px">${o.date}</div>
          </div>
        </div>
        <div style="display:flex;justify-content:space-between;gap:16px;font-size:13px;color:var(--dim)">
          <div><div style="color:var(--dim-2);font-size:10.5px;font-family:var(--mono);letter-spacing:.14em">BILLED TO</div>
            <div style="color:var(--text);margin-top:4px"><b>${u.name || "—"}</b><br>${u.email || ""}<br>${u.phone || ""}</div></div>
          <div style="text-align:right"><div style="color:var(--dim-2);font-size:10.5px;font-family:var(--mono);letter-spacing:.14em">PAID VIA</div>
            <div style="color:var(--text);margin-top:4px">${o.method}</div></div>
        </div>
        <table>
          <tr><td>${o.product}${lic ? ` · ${lic.days} days` : ""}</td><td>${AS.money(o.amount)}</td></tr>
          ${lic ? `<tr><td style="color:var(--dim-2);font-size:12px">Licence key</td><td style="font-family:var(--mono);font-size:12px">${lic.key}</td></tr>` : ""}
          ${lic ? `<tr><td style="color:var(--dim-2);font-size:12px">Expires</td><td style="font-size:13px">${lic.expires}</td></tr>` : ""}
          <tr><td class="tot" style="border-top:1px solid var(--line)">Total paid</td><td class="tot" style="border-top:1px solid var(--line)">${AS.money(o.amount)}</td></tr>
        </table>
        <p style="font-size:11.5px;color:var(--dim-2);margin:18px 0 0">
          Product names belong to their owners. Licence terms were confirmed before payment.
        </p>
      </div>
      <div class="no-print" style="display:flex;gap:8px;justify-content:center;margin-top:16px">
        <button class="btn btn-primary" onclick="window.print()">Print / save PDF</button>
        <a class="btn btn-ghost" href="#invoices">Back to invoices</a>
      </div>`;
  }

  /* --------------------------------------------------------------- router */
  function render() {
    const [t, s] = COPIES[panel] || COPIES.overview;
    title.textContent = t;
    sub.textContent = s;
    document.querySelectorAll(".side a[data-p]").forEach((a) => a.classList.toggle("on", a.dataset.p === panel));

    if (panel === "overview") view.innerHTML = renderOverview();
    else if (panel === "licences") view.innerHTML = renderLicences();
    else if (panel === "orders") view.innerHTML = renderOrders();
    else if (panel === "invoices") view.innerHTML = renderInvoices();
    else if (panel === "support") view.innerHTML = renderSupport();
    else if (panel === "settings") view.innerHTML = renderSettings();
  }

  function showToast(msg) {
    toast.textContent = msg;
    toast.classList.add("on");
    clearTimeout(showToast._t);
    showToast._t = setTimeout(() => toast.classList.remove("on"), 1900);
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
    if (rec) { invoice(rec.dataset.receipt); return; }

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

    const save = e.target.closest("#sSave");
    if (save) {
      state.user = { ...state.user, name: document.getElementById("sName").value, phone: document.getElementById("sPhone").value };
      AS.save(state); showToast("Saved"); render();
      return;
    }

    const nav = e.target.closest(".side a[data-p]");
    if (nav) {
      e.preventDefault();
      panel = nav.dataset.p;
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
    panel = (location.hash || "#overview").slice(1);
    if (state.user && !document.getElementById("view").innerHTML.includes("invoice")) render();
  });

  /* ----------------------------------------------------------------- boot */
  function boot() {
    state = AS.load();
    const who = document.getElementById("whoName");
    const mail = document.getElementById("whoMail");
    if (who) who.textContent = (state.user && state.user.name) || "Guest";
    if (mail) mail.textContent = (state.user && state.user.email) || "";

    if (!state.user) { showGate(); return; }
    gate.hidden = true;
    app.hidden = false;
    panel = (location.hash || "#overview").slice(1);
    render();

    if (new URLSearchParams(location.search).get("welcome")) {
      showToast("Payment confirmed — licence added");
      history.replaceState(null, "", "app.html#" + panel);
    }
  }

  boot();
})();
