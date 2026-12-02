/* ==========================================================================
   Automation Studio — storefront
   Flow: pick a product → create account (name, phone, email) → the item is in
   the cart → payment happens inside the dashboard → receipt.
   Demo store in localStorage; see README for the API contract.
   ========================================================================== */

document.documentElement.classList.add("js");

const AS = (() => {
  const KEY = "as_state_v1";
  const WA_NUMBER = "+880 1886 609972";
  const WA_TEL = "8801886609972";
  const API = "https://license.automationstudio.online";
  const WA_LINK = "https://wa.me/8801886609972";

  const products = [
    {
      id: "zai", name: "Z AI Unlimited", cat: "ai", tag: "AI Tools",
      price: 300, days: 30, seats: 1, delivery: "Personal login",
      desc: "Unlimited Z AI account access with the GLM 5.3 model.",
      includes: ["Personal account credentials", "GLM 5.3 model access", "30 days from activation", "Replacement if access drops"]
    },
    {
      id: "accio", name: "Accio AI Unlimited", cat: "ai", tag: "AI Tools",
      price: 500, days: 30, seats: 1, delivery: "Personal login",
      desc: "Accio AI access with GPT, Claude and the other large models.",
      includes: ["Personal account credentials", "GPT, Claude and other models", "30 days from activation", "Setup help on WhatsApp"]
    },
    {
      id: "clickup", name: "ClickUp Unlimited", cat: "productivity", tag: "Productivity",
      price: 300, days: 30, seats: 1, delivery: "Workspace invite",
      desc: "An unlimited ClickUp workspace for planning, docs and delivery.",
      includes: ["Workspace invite by email", "Unlimited spaces and lists", "30 days from activation", "Owner stays with you"]
    },
    {
      id: "minimax", name: "Minimax API", cat: "developer", tag: "Developer",
      price: 300, days: 30, seats: 1, delivery: "API key",
      desc: "Unlimited API tokens for builders, delivered through the Mistral API script.",
      includes: ["API key issued to your account", "Usage guide and example script", "30 days from activation", "Rotate the key yourself"]
    },
    {
      id: "devin", name: "Devin AI", cat: "developer", tag: "Developer",
      price: 300, days: 30, seats: 1, delivery: "Account access",
      desc: "AI developer tooling for scoped engineering tasks.",
      includes: ["Account access details", "Scope agreed before delivery", "30 days from activation", "Support during the term"]
    }
  ];

  /* ---------------------------------------------------------------- store */
  const blank = { user: null, licences: [], orders: [], cart: [] };

  function load() {
    try {
      const raw = localStorage.getItem(KEY);
      if (!raw) return { ...blank };
      const s = JSON.parse(raw);
      return {
        user: s.user || null,
        licences: s.licences || [],
        orders: s.orders || [],
        cart: s.cart || []
      };
    } catch { return { ...blank }; }
  }
  function save(s) { localStorage.setItem(KEY, JSON.stringify(s)); }

  const money = (n) => "৳" + Number(n || 0).toLocaleString("en-US");
  const pad = (n, w = 2) => String(n).padStart(w, "0");
  const stamp = (d = new Date()) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

  function addDays(d, n) {
    const x = new Date(d);
    x.setDate(x.getDate() + n);
    return x;
  }
  function daysLeft(iso) {
    if (!iso) return null;
    const t = new Date(iso + "T23:59:59").getTime() - Date.now();
    return Math.max(0, Math.ceil(t / 86400000));
  }

  const ALPHA = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  function group(n) {
    let s = "";
    const buf = new Uint32Array(n);
    crypto.getRandomValues(buf);
    for (let i = 0; i < n; i++) s += ALPHA[buf[i] % ALPHA.length];
    return s;
  }
  function makeKey(product) {
    const prefix = String(product.id || product.name).replace(/[^A-Za-z0-9]/g, "").toUpperCase().slice(0, 8);
    return `${prefix}-${group(5)}-${group(5)}-${group(8)}`;
  }

  const nextSeq = (s) => (s.orders.reduce((a, o) => Math.max(a, Number(o.seq || 0)), 0) || 0) + 1;
  const invoiceNo = (year, n) => `INV-${year}-${String(n).padStart(5, "0")}`;

  /* ------------------------------------------------------------- account */
  function createAccount(form) {
    const s = load();
    if (!s.user) {
      s.user = {
        name: String(form.name).trim(),
        email: String(form.email).trim().toLowerCase(),
        phone: String(form.phone).trim(),
        joined: stamp()
      };
      save(s);
    }
    return s.user;
  }

  function signIn(email) {
    const s = load();
    if (!s.user) {
      s.user = { name: email.split("@")[0], email: email.toLowerCase(), phone: "", joined: stamp() };
      save(s);
    }
    return s.user;
  }

  /* ----------------------------------------------------------------- cart */
  function addToCart(id) {
    const p = products.find((x) => x.id === id);
    if (!p) return null;
    const s = load();
    s.cart = [id];          // one product per order, like a licence sale
    save(s);
    return p;
  }
  function cartProduct() {
    const s = load();
    return products.find((x) => x.id === s.cart[0]) || null;
  }
  function clearCart() {
    const s = load();
    s.cart = [];
    save(s);
  }

  /* --------------------------------------------------------------- payment */
  function pay(method, opts) {
    opts = opts || {};
    const p = cartProduct();
    if (!p) throw new Error("Cart is empty");
    const s = load();
    const now = new Date();
    const n = nextSeq(s);
    const pending = !opts.verifyNow;

    const order = {
      id: "AS-" + String(1000 + n),
      seq: n,
      invoice: String(opts.invoice || invoiceNo(now.getFullYear(), n)),
      product: p.name, productId: p.id, amount: p.price,
      date: stamp(now), status: pending ? "pending" : "paid", method,
      trx: String(opts.trxId || "")
    };
    s.orders.unshift(order);

    let lic = null;
    if (!pending) {
      lic = {
        key: makeKey(p), product: p.name, productId: p.id, seats: p.seats,
        started: stamp(now), expires: stamp(addDays(now, p.days)), days: p.days,
        status: "active", orderId: order.id, devices: [], price: p.price
      };
      s.licences.unshift(lic);
    }
    s.cart = [];
    save(s);
    return { order, lic };
  }

  function waLink(text) {
    return WA_LINK + "?text=" + encodeURIComponent(text);
  }


  /* ------------------------------------------------------------ shop api */
  async function reserveInvoice(product, user) {
    const r = await fetch(API + "/api/shop/order", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        product: product.id, name: user.name, phone: user.phone, email: user.email,
      }),
    });
    const j = await r.json();
    if (!j.ok) throw new Error(j.message || "Could not reserve an invoice");
    return j;                       // { invoice, amount, days, product }
  }

  async function submitPayment(invoice, trx, method, phone) {
    const r = await fetch(API + "/api/shop/order", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ product: "zai", invoice, trx, method, phone }),
    });
    return await r.json();
  }

  async function orderStatus(invoice, phone) {
    const u = API + "/api/shop/status?invoice=" + encodeURIComponent(invoice) +
              "&phone=" + encodeURIComponent(phone || "");
    const r = await fetch(u);
    return await r.json();
  }

  return {
    products, load, save, createAccount, signIn, addToCart, cartProduct, clearCart,
    pay, money, daysLeft, stamp, makeKey, group, waLink,
    reserveInvoice, submitPayment, orderStatus, API,
    WA_NUMBER, WA_TEL, WA_LINK
  };
})();

/* ---------------------------------------------------------------- landing */
document.addEventListener("DOMContentLoaded", () => {
  const grid = document.getElementById("grid");

  if (grid) {
    const card = (p) => `
      <article class="pcard reveal" data-cat="${p.cat}">
        <div class="top"><span class="tag">${p.tag}</span><span class="pill ok">IN STOCK</span></div>
        <h3>${p.name}</h3>
        <p>${p.desc}</p>
        <div class="spec"><span>${p.delivery}</span><span>${p.days} days</span><span>${p.seats} PC</span></div>
        <div class="foot">
          <div class="price">${AS.money(p.price)}<small>/ ${p.days}d</small></div>
          <div style="display:flex;gap:6px">
            <button class="btn btn-ghost btn-sm" data-details="${p.id}">Details</button>
            <button class="btn btn-primary btn-sm" data-buy="${p.id}">Buy now</button>
          </div>
        </div>
      </article>`;

    grid.innerHTML = AS.products.map(card).join("");
    observe();

    document.getElementById("filters").addEventListener("click", (e) => {
      const b = e.target.closest("[data-f]");
      if (!b) return;
      document.querySelectorAll("#filters .chip").forEach((c) => {
        const on = c === b;
        c.classList.toggle("on", on);
        c.setAttribute("aria-pressed", on ? "true" : "false");
      });
      const f = b.dataset.f;
      document.querySelectorAll("#grid .pcard").forEach((el) => {
        el.style.display = (f === "all" || el.dataset.cat === f) ? "" : "none";
      });
    });
  }

  /* glow on product cards */
  document.addEventListener("pointermove", (e) => {
    const c = e.target.closest(".pcard");
    if (!c) return;
    const r = c.getBoundingClientRect();
    c.style.setProperty("--mx", ((e.clientX - r.left) / r.width) * 100 + "%");
    c.style.setProperty("--my", ((e.clientY - r.top) / r.height) * 100 + "%");
  });

  /* hero key types itself out */
  const hk = document.getElementById("heroKey");
  if (hk) {
    const key = "NEWCAT-" + AS.group(5) + "-" + AS.group(5) + "-" + AS.group(8);
    let i = 0;
    const tick = () => {
      hk.textContent = key.slice(0, i) + "•".repeat(Math.max(0, key.length - i));
      if (i++ < key.length) setTimeout(tick, 26);
    };
    tick();
    const exp = new Date(); exp.setDate(exp.getDate() + 30);
    const el = document.getElementById("heroExp");
    if (el) el.textContent = AS.stamp(exp);
  }

  const head = document.getElementById("head");
  const onScroll = () => head && head.classList.toggle("scrolled", window.scrollY > 8);
  addEventListener("scroll", onScroll, { passive: true });
  onScroll();

  const y = document.getElementById("year");
  if (y) y.textContent = new Date().getFullYear();

  /* mobile menu */
  const mb = document.getElementById("menuBtn");
  const mm = document.getElementById("mmenu");
  if (mb && mm) {
    mb.addEventListener("click", () => {
      const open = mm.hidden;
      mm.hidden = !open;
      mb.setAttribute("aria-expanded", open ? "true" : "false");
      mb.setAttribute("aria-label", open ? "Close menu" : "Open menu");
    });
    mm.addEventListener("click", (ev) => {
      if (ev.target.closest("a")) {
        mm.hidden = true;
        mb.setAttribute("aria-expanded", "false");
      }
    });
  }

  observe();
  wireModal();
});

function observe() {
  const els = document.querySelectorAll(".reveal:not(.in)");
  if (!("IntersectionObserver" in window)) {
    els.forEach((el) => el.classList.add("in"));
    return;
  }
  const io = new IntersectionObserver((entries) => {
    entries.forEach((en) => {
      if (en.isIntersecting) { en.target.classList.add("in"); io.unobserve(en.target); }
    });
  }, { rootMargin: "0px 0px -8% 0px", threshold: 0.04 });
  els.forEach((el) => io.observe(el));
  setTimeout(() => els.forEach((el) => el.classList.add("in")), 2500);
}

/* ------------------------------------------------------------------ modal */
function wireModal() {
  const ov = document.getElementById("ov");
  const md = document.getElementById("modal");
  if (!ov || !md) return;

  const close = () => {
    ov.classList.remove("open");
    document.body.style.overflow = "";
    md.removeAttribute("role"); md.removeAttribute("aria-modal"); md.removeAttribute("aria-labelledby");
    md.innerHTML = "";
  };
  ov.addEventListener("click", (e) => { if (e.target === ov) close(); });
  addEventListener("keydown", (e) => { if (e.key === "Escape") close(); });

  document.addEventListener("click", (e) => {
    const buy = e.target.closest("[data-buy]");
    const det = e.target.closest("[data-details]");
    if (e.target.closest("[data-close]")) { close(); return; }
    if (buy) return startBuy(buy.dataset.buy);
    if (det) return openDetails(det.dataset.details);
  });

  function shell(inner) {
    md.innerHTML = `<button class="btn btn-ghost btn-sm close" data-close="1" aria-label="Close">✕</button>` + inner;
    md.setAttribute("role", "dialog");
    md.setAttribute("aria-modal", "true");
    const h = md.querySelector("h3");
    if (h) { h.id = "modalTitle"; md.setAttribute("aria-labelledby", "modalTitle"); }
    ov.classList.add("open");
    document.body.style.overflow = "hidden";
    const first = md.querySelector("input,select,button.btn-primary");
    if (first) setTimeout(() => first.focus(), 40);
  }

  function openDetails(id) {
    const p = AS.products.find((x) => x.id === id);
    if (!p) return;
    shell(`
      <h3>${p.name}</h3>
      <p class="sub">${p.desc}</p>
      <div class="summary">
        <div class="r"><span>Delivery</span><b>${p.delivery}</b></div>
        <div class="r"><span>Duration</span><b>${p.days} days</b></div>
        <div class="r"><span>Machines</span><b>${p.seats}</b></div>
        <div class="r total"><span>Price</span><b>${AS.money(p.price)}</b></div>
      </div>
      <div style="font-size:12px;color:var(--dim);font-family:var(--mono);letter-spacing:.08em;text-transform:uppercase;margin-bottom:8px">Included</div>
      <ul class="ticks" style="margin-top:0">
        ${p.includes.map((i) => `<li><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><path d="M20 6 9 17l-5-5"/></svg>${i}</li>`).join("")}
      </ul>
      <p style="font-size:11.5px;color:var(--dim-2);margin:16px 0 0">
        Third-party product. Terms, limits and delivery are confirmed before payment.
      </p>
      <div style="margin-top:18px"><button class="btn btn-primary btn-block" data-buy="${p.id}">Buy now — ${AS.money(p.price)}</button></div>`);
  }

  /* Buy now: no payment here. Account first, then the item waits in the cart. */
  function startBuy(id) {
    const p = AS.products.find((x) => x.id === id);
    if (!p) return;
    const s = AS.load();

    if (s.user) {
      AS.addToCart(p.id);
      location.href = "app.html#checkout";
      return;
    }

    shell(`
      <h3>Create your account</h3>
      <p class="sub">${p.name} goes straight to your cart. You choose how to pay on the next screen.</p>
      <div class="summary">
        <div class="r"><span>${p.name}</span><b>${AS.money(p.price)}</b></div>
        <div class="r"><span>Duration</span><b>${p.days} days</b></div>
      </div>
      <div class="field"><label>Full name <span style="color:var(--accent)">*</span></label><input id="nm" placeholder="Rakib Hasan" autocomplete="name"></div>
      <div class="field"><label>Phone <span style="color:var(--accent)">*</span></label><input id="ph" placeholder="01XXXXXXXXX" inputmode="tel" autocomplete="tel"></div>
      <div class="field"><label>Email <span style="color:var(--accent)">*</span></label><input id="em" type="email" placeholder="you@example.com" autocomplete="email"></div>
      <div class="field"><label>Password</label><input id="pw" type="password" placeholder="At least 8 characters" autocomplete="new-password"></div>
      <button class="btn btn-primary btn-block" id="go">Create account &amp; continue</button>
      <p style="font-size:11px;color:var(--dim-2);margin:12px 0 0;text-align:center">
        No payment on this step. Next screen: bKash, Nagad or WhatsApp.
      </p>`);

    const btn = md.querySelector("#go");
    btn.addEventListener("click", () => {
      const name = md.querySelector("#nm").value.trim();
      const phone = md.querySelector("#ph").value.replace(/[^\d+]/g, "");
      const email = md.querySelector("#em").value.trim();
      const pw = md.querySelector("#pw").value;
      const fail = (m) => { btn.textContent = m; };

      if (name.length < 2) return fail("Enter your full name");
      if (phone.replace(/\D/g, "").length < 10) return fail("Enter a valid phone number");
      if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return fail("Enter a valid email");
      if (pw.length < 8) return fail("Password needs 8+ characters");

      AS.createAccount({ name, phone, email });
      AS.addToCart(p.id);
      location.href = "app.html#checkout";
    });
  }
}

/* ------------------------------------------------------------------ theme --
   Light is the default; the choice is remembered per browser. The inline
   snippet in <head> applies it before first paint so there is no flash.
   -------------------------------------------------------------------------- */
(() => {
  const root = document.documentElement;
  const KEY = "as_theme";

  function paint(t) {
    root.setAttribute("data-theme", t);
    document.querySelectorAll("[data-theme-toggle]").forEach((b) => {
      const dark = t === "dark";
      b.setAttribute("aria-pressed", dark ? "true" : "false");
      b.setAttribute("aria-label", dark ? "Switch to light theme" : "Switch to dark theme");
      b.title = dark ? "Light theme" : "Dark theme";
    });
    const m = document.querySelector('meta[name="theme-color"]');
    if (m) m.setAttribute("content", t === "dark" ? "#070A16" : "#F5F6FA");
  }

  paint(localStorage.getItem(KEY) || "light");

  document.addEventListener("click", (e) => {
    if (!e.target.closest("[data-theme-toggle]")) return;
    const next = root.getAttribute("data-theme") === "dark" ? "light" : "dark";
    localStorage.setItem(KEY, next);
    paint(next);
  });
})();
