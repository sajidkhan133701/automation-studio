/* ==========================================================================
   Automation Studio — storefront
   Demo checkout: creates the account, the order and the licence in
   localStorage so the dashboard is fully clickable. Swap `AS.store` for the
   real API calls when the backend is live (contract in the README).
   ========================================================================== */

document.documentElement.classList.add("js");

const AS = (() => {
  const KEY = "as_state_v1";

  const products = [
    {
      id: "zai", name: "Z AI Unlimited", cat: "ai", tag: "AI Tools",
      price: 300, days: 30, seats: 1, delivery: "Personal login",
      desc: "Unlimited Z AI account access with the GLM 5.3 model.",
      includes: [
        "Personal account credentials",
        "GLM 5.3 model access",
        "30 days from activation",
        "Replacement if access drops"
      ]
    },
    {
      id: "accio", name: "Accio AI Unlimited", cat: "ai", tag: "AI Tools",
      price: 500, days: 30, seats: 1, delivery: "Personal login",
      desc: "Accio AI access with GPT, Claude and the other large models.",
      includes: [
        "Personal account credentials",
        "GPT, Claude and other models",
        "30 days from activation",
        "Setup help on WhatsApp"
      ]
    },
    {
      id: "clickup", name: "ClickUp Unlimited", cat: "productivity", tag: "Productivity",
      price: 300, days: 30, seats: 1, delivery: "Workspace invite",
      desc: "An unlimited ClickUp workspace for planning, docs and delivery.",
      includes: [
        "Workspace invite by email",
        "Unlimited spaces and lists",
        "30 days from activation",
        "Owner stays with you"
      ]
    },
    {
      id: "minimax", name: "Minimax API", cat: "developer", tag: "Developer",
      price: 300, days: 30, seats: 1, delivery: "API key",
      desc: "Unlimited API tokens for builders, delivered through the Mistral API script.",
      includes: [
        "API key issued to your account",
        "Usage guide and example script",
        "30 days from activation",
        "Rotate the key yourself"
      ]
    },
    {
      id: "devin", name: "Devin AI", cat: "developer", tag: "Developer",
      price: 300, days: 30, seats: 1, delivery: "Account access",
      desc: "AI developer tooling for scoped engineering tasks.",
      includes: [
        "Account access details",
        "Scope agreed before delivery",
        "30 days from activation",
        "Support during the term"
      ]
    }
  ];

  /* ---------------------------------------------------------------- store */
  const blank = { user: null, licences: [], orders: [] };

  function load() {
    try {
      const raw = localStorage.getItem(KEY);
      if (!raw) return { ...blank };
      const s = JSON.parse(raw);
      return { user: s.user || null, licences: s.licences || [], orders: s.orders || [] };
    } catch { return { ...blank }; }
  }
  function save(s) { localStorage.setItem(KEY, JSON.stringify(s)); }

  const money = (n) => "৳" + Number(n || 0).toLocaleString("en-US");
  const pad = (n, w = 2) => String(n).padStart(w, "0");

  function stamp(d = new Date()) {
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  }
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

  function orderId() {
    const n = Math.floor(1000 + Math.random() * 9000);
    return "AS-" + n;
  }

  function checkout(productId, form) {
    const p = products.find((x) => x.id === productId);
    if (!p) throw new Error("Unknown product");
    const s = load();
    if (!s.user) {
      s.user = { name: form.name, email: form.email.toLowerCase(), phone: form.phone, joined: stamp() };
    }
    const now = new Date();
    const order = {
      id: orderId(), product: p.name, productId: p.id, amount: p.price,
      date: stamp(now), status: "paid", method: form.method || "bKash"
    };
    const lic = {
      key: makeKey(p), product: p.name, productId: p.id, seats: p.seats,
      started: stamp(now), expires: stamp(addDays(now, p.days)), days: p.days,
      status: "active", orderId: order.id, devices: []
    };
    s.orders.unshift(order);
    s.licences.unshift(lic);
    save(s);
    return { order, lic };
  }

  function signIn(email) {
    const s = load();
    if (!s.user) {
      s.user = { name: email.split("@")[0], email: email.toLowerCase(), phone: "", joined: stamp() };
      save(s);
    }
    return s.user;
  }

  return { products, load, save, checkout, signIn, money, daysLeft, stamp, makeKey, group, orderId };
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
        const show = f === "all" || el.dataset.cat === f;
        el.style.display = show ? "" : "none";
      });
    });
  }

  /* cartesian glow on product cards */
  document.addEventListener("pointermove", (e) => {
    const c = e.target.closest(".pcard");
    if (!c) return;
    const r = c.getBoundingClientRect();
    c.style.setProperty("--mx", ((e.clientX - r.left) / r.width) * 100 + "%");
    c.style.setProperty("--my", ((e.clientY - r.top) / r.height) * 100 + "%");
  });

  /* hero key: type it out once */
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

  /* header + reveal + year */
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
  // safety net: nothing may stay invisible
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
    const closer = e.target.closest("[data-close]");
    if (closer) { close(); return; }
    if (buy) return openCheckout(buy.dataset.buy, md, ov);
    if (det) return openDetails(det.dataset.details, md, ov);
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

  function openDetails(id, md, ov) {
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

  function openCheckout(id, md, ov) {
    const p = AS.products.find((x) => x.id === id);
    if (!p) return;
    const s = AS.load();
    const logged = !!s.user;

    shell(`
      <h3>${logged ? "Confirm your order" : "Create your account"}</h3>
      <p class="sub">${logged ? "The licence lands in your dashboard right after payment." : "One account keeps your keys, orders and receipts together."}</p>
      <div class="summary">
        <div class="r"><span>${p.name}</span><b>${p.days} days</b></div>
        <div class="r"><span>Delivery</span><b>${p.delivery}</b></div>
        <div class="r total"><span>Total</span><b>${AS.money(p.price)}</b></div>
      </div>
      ${logged
        ? `<div class="field"><label>Paying with</label>
             <select id="mth"><option>bKash</option><option>Nagad</option></select></div>
           <p style="font-size:12px;color:var(--dim-2);margin:0 0 14px">Demo mode: payment is simulated. In production this opens the gateway and the key is issued on the callback.</p>`
        : `<div class="field"><label>Full name</label><input id="nm" placeholder="Rakib Hasan" autocomplete="name"></div>
           <div class="field"><label>Email</label><input id="em" type="email" placeholder="you@example.com" autocomplete="email"></div>
           <div class="field"><label>Phone</label><input id="ph" placeholder="01XXXXXXXXX" inputmode="tel"></div>
           <div class="field"><label>Password</label><input id="pw" type="password" placeholder="At least 8 characters" autocomplete="new-password"></div>
           <div class="field"><label>Paying with</label><select id="mth"><option>bKash</option><option>Nagad</option></select></div>`}
      <button class="btn btn-primary btn-block" id="pay">${logged ? "Pay " + AS.money(p.price) : "Create account & pay " + AS.money(p.price)}</button>
      <p style="font-size:11px;color:var(--dim-2);margin:12px 0 0;text-align:center">
        By continuing you agree to the terms. No auto-charge, ever.
      </p>`);

    md.querySelector("#pay").addEventListener("click", () => {
      const err = (m) => { md.querySelector("#pay").textContent = m; };
      let form = { method: md.querySelector("#mth")?.value || "bKash" };
      if (!logged) {
        const name = md.querySelector("#nm").value.trim();
        const email = md.querySelector("#em").value.trim();
        const phone = md.querySelector("#ph").value.trim();
        const pw = md.querySelector("#pw").value;
        if (name.length < 2) return err("Enter your name");
        if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return err("Enter a valid email");
        if (phone.replace(/\D/g, "").length < 10) return err("Enter a valid phone");
        if (pw.length < 8) return err("Password needs 8+ characters");
        form = { ...form, name, email, phone };
      }
      const { lic } = AS.checkout(p.id, form);
      md.innerHTML = `
        <div style="text-align:center;padding:8px 0 4px">
          <div style="width:46px;height:46px;border-radius:50%;background:rgba(55,211,155,.12);border:1px solid rgba(55,211,155,.35);display:grid;place-items:center;margin:0 auto 12px;color:var(--ok)">
            <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2.5"><path d="M20 6 9 17l-5-5"/></svg>
          </div>
          <h3 style="margin:0">Payment confirmed</h3>
          <p class="sub">${p.name} is now in your dashboard.</p>
        </div>
        <div class="keybox"><span class="k">${lic.key}</span></div>
        <button class="btn btn-primary btn-block" style="margin-top:12px" id="goDash">Open dashboard</button>`;
      md.querySelector("#goDash").onclick = () => { location.href = "app.html?welcome=1"; };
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
