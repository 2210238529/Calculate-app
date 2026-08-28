// ===================== الحالة العامة =====================
let currentLang = localStorage.getItem("lang") || "ar";
let currentUser = null;
let customersCache = [];
let currentCustomer = null; // {id, ...}
let currentEntries = [];
let entryType = "work"; // work | payment
let unsubCustomers = null;
let unsubEntries = null;

function t(key) { return TRANSLATIONS[currentLang][key] || key; }

// ===================== تطبيق اللغة =====================
function applyLanguage() {
  const dict = TRANSLATIONS[currentLang];
  document.documentElement.lang = currentLang;
  document.documentElement.dir = dict.dir;
  document.title = dict.appName;

  document.getElementById("brandText").textContent = dict.appName;
  document.getElementById("logoutBtn").textContent = dict.logout;

  document.getElementById("loginTitle").textContent = dict.login;
  document.getElementById("loginTagline").textContent = dict.tagline;
  document.getElementById("lblEmail1").textContent = dict.email;
  document.getElementById("lblPass1").textContent = dict.password;
  document.getElementById("loginBtn").textContent = dict.login;
  document.getElementById("noAccountTxt").textContent = dict.noAccount;
  document.getElementById("goSignupLink").textContent = dict.createAccount;

  document.getElementById("signupTitle").textContent = dict.signup;
  document.getElementById("signupTagline").textContent = dict.tagline;
  document.getElementById("lblShop").textContent = dict.shopName;
  document.getElementById("lblEmail2").textContent = dict.email;
  document.getElementById("lblPass2").textContent = dict.password;
  document.getElementById("signupBtn").textContent = dict.signup;
  document.getElementById("haveAccountTxt").textContent = dict.haveAccount;
  document.getElementById("goLoginLink").textContent = dict.goLogin;

  document.getElementById("searchInput").placeholder = dict.search;
  document.getElementById("emptyCustomers").textContent = dict.noCustomers;

  document.getElementById("backTxt").textContent = dict.back;
  document.getElementById("deleteCustomerBtn").textContent = dict.deleteCustomer;
  document.getElementById("balanceLabel").textContent = dict.currentBalance;
  document.getElementById("openAddWork").textContent = dict.addWork;
  document.getElementById("openAddPayment").textContent = dict.addPayment;
  document.getElementById("emptyEntries").textContent = dict.noEntries;

  document.getElementById("addCustomerTitle").textContent = dict.addCustomer;
  document.getElementById("lblCustName").textContent = dict.customerName;
  document.getElementById("lblCustPhone").textContent = dict.customerPhone;
  document.getElementById("cancelAddCustomer").textContent = dict.cancel;
  document.getElementById("confirmAddCustomer").textContent = dict.add;

  document.getElementById("typeWorkBtn").textContent = dict.addWork;
  document.getElementById("typePaymentBtn").textContent = dict.addPayment;
  document.getElementById("lblAmount").textContent = dict.amount;
  document.getElementById("lblNote").textContent = dict.note;
  document.getElementById("entryNote").placeholder = dict.notePlaceholder;
  document.getElementById("cancelAddEntry").textContent = dict.cancel;
  document.getElementById("confirmAddEntry").textContent = dict.save;

  document.querySelectorAll("#langSwitch button").forEach(b => {
    b.classList.toggle("active", b.dataset.lang === currentLang);
  });

  if (currentCustomer) {
    document.getElementById("addEntryTitle").textContent = dict.ledgerFor + " " + currentCustomer.name;
    renderCustomers();
    renderEntries();
  } else {
    renderCustomers();
  }
}

document.getElementById("langSwitch").addEventListener("click", (e) => {
  const btn = e.target.closest("button[data-lang]");
  if (!btn) return;
  currentLang = btn.dataset.lang;
  localStorage.setItem("lang", currentLang);
  applyLanguage();
});

// ===================== التنقل بين الشاشات =====================
function showView(id) {
  ["loginView", "signupView", "customersView", "ledgerView"].forEach(v => {
    document.getElementById(v).classList.toggle("hidden", v !== id);
  });
  document.getElementById("fabAddCustomer").classList.toggle("hidden", id !== "customersView");
  document.getElementById("logoutBtn").classList.toggle("hidden", id === "loginView" || id === "signupView");
}

document.getElementById("goSignupLink").addEventListener("click", () => showView("signupView"));
document.getElementById("goLoginLink").addEventListener("click", () => showView("loginView"));

// ===================== المصادقة =====================
document.getElementById("signupBtn").addEventListener("click", async () => {
  const shop = document.getElementById("signupShop").value.trim();
  const email = document.getElementById("signupEmail").value.trim();
  const pass = document.getElementById("signupPassword").value;
  const errEl = document.getElementById("signupError");
  errEl.classList.add("hidden");
  if (!shop || !email || !pass) { errEl.textContent = t("errorRequired"); errEl.classList.remove("hidden"); return; }
  try {
    const cred = await auth.createUserWithEmailAndPassword(email, pass);
    await db.collection("users").doc(cred.user.uid).set({ shopName: shop, email });
  } catch (e) {
    errEl.textContent = e.message || t("errorAuth");
    errEl.classList.remove("hidden");
  }
});

document.getElementById("loginBtn").addEventListener("click", async () => {
  const email = document.getElementById("loginEmail").value.trim();
  const pass = document.getElementById("loginPassword").value;
  const errEl = document.getElementById("loginError");
  errEl.classList.add("hidden");
  if (!email || !pass) { errEl.textContent = t("errorRequired"); errEl.classList.remove("hidden"); return; }
  try {
    await auth.signInWithEmailAndPassword(email, pass);
  } catch (e) {
    errEl.textContent = e.message || t("errorAuth");
    errEl.classList.remove("hidden");
  }
});

document.getElementById("logoutBtn").addEventListener("click", () => auth.signOut());

auth.onAuthStateChanged((user) => {
  currentUser = user;
  if (unsubCustomers) { unsubCustomers(); unsubCustomers = null; }
  if (unsubEntries) { unsubEntries(); unsubEntries = null; }
  currentCustomer = null;

  if (user) {
    showView("customersView");
    listenCustomers();
  } else {
    showView("loginView");
    customersCache = [];
  }
});

// ===================== الزبائن =====================
function listenCustomers() {
  unsubCustomers = db.collection("users").doc(currentUser.uid).collection("customers")
    .orderBy("createdAt", "desc")
    .onSnapshot((snap) => {
      customersCache = snap.docs.map(d => ({ id: d.id, ...d.data() }));
      renderCustomers();
    });
}

function renderCustomers() {
  const list = document.getElementById("customersList");
  const search = (document.getElementById("searchInput").value || "").trim().toLowerCase();
  const filtered = customersCache.filter(c => c.name.toLowerCase().includes(search));
  list.innerHTML = "";
  document.getElementById("emptyCustomers").classList.toggle("hidden", filtered.length > 0);

  filtered.forEach(c => {
    const bal = c.balance || 0;
    const row = document.createElement("div");
    row.className = "customer-row";
    let tagClass = "zero", tagLabel = t("settled");
    if (bal > 0) { tagClass = "pos"; tagLabel = t("owesYou"); }
    else if (bal < 0) { tagClass = "neg"; tagLabel = t("youOwe"); }
    row.innerHTML = `
      <div>
        <div class="name">${escapeHtml(c.name)}</div>
        <div class="phone">${escapeHtml(c.phone || "")}</div>
      </div>
      <div style="text-align:end;">
        <div class="balance-tag ${tagClass}">${Math.abs(bal).toFixed(2)}</div>
        <div class="phone">${tagLabel}</div>
      </div>`;
    row.addEventListener("click", () => openLedger(c));
    list.appendChild(row);
  });
}

document.getElementById("searchInput").addEventListener("input", renderCustomers);

document.getElementById("fabAddCustomer").addEventListener("click", () => {
  document.getElementById("newCustName").value = "";
  document.getElementById("newCustPhone").value = "";
  document.getElementById("addCustError").classList.add("hidden");
  document.getElementById("addCustomerModal").classList.remove("hidden");
});
document.getElementById("cancelAddCustomer").addEventListener("click", () => {
  document.getElementById("addCustomerModal").classList.add("hidden");
});
document.getElementById("confirmAddCustomer").addEventListener("click", async () => {
  const name = document.getElementById("newCustName").value.trim();
  const phone = document.getElementById("newCustPhone").value.trim();
  const errEl = document.getElementById("addCustError");
  if (!name) { errEl.textContent = t("errorRequired"); errEl.classList.remove("hidden"); return; }
  await db.collection("users").doc(currentUser.uid).collection("customers").add({
    name, phone, balance: 0, createdAt: firebase.firestore.FieldValue.serverTimestamp()
  });
  document.getElementById("addCustomerModal").classList.add("hidden");
});

// ===================== سجل الزبون =====================
function openLedger(customer) {
  currentCustomer = customer;
  document.getElementById("ledgerCustomerName").textContent = customer.name;
  showView("ledgerView");
  listenEntries();
}

document.getElementById("backBtn").addEventListener("click", () => {
  if (unsubEntries) { unsubEntries(); unsubEntries = null; }
  currentCustomer = null;
  showView("customersView");
});

document.getElementById("deleteCustomerBtn").addEventListener("click", async () => {
  if (!confirm(t("confirmDeleteCustomer"))) return;
  const custRef = db.collection("users").doc(currentUser.uid).collection("customers").doc(currentCustomer.id);
  const entriesSnap = await custRef.collection("entries").get();
  const batch = db.batch();
  entriesSnap.forEach(d => batch.delete(d.ref));
  batch.delete(custRef);
  await batch.commit();
  if (unsubEntries) { unsubEntries(); unsubEntries = null; }
  currentCustomer = null;
  showView("customersView");
});

function listenEntries() {
  if (unsubEntries) unsubEntries();
  unsubEntries = db.collection("users").doc(currentUser.uid)
    .collection("customers").doc(currentCustomer.id)
    .collection("entries").orderBy("createdAt", "asc")
    .onSnapshot((snap) => {
      currentEntries = snap.docs.map(d => ({ id: d.id, ...d.data() }));
      // إعادة حساب الرصيد المتراكم لكل حركة بالترتيب الزمني
      let running = 0;
      currentEntries.forEach(e => { running += e.type === "work" ? e.amount : -e.amount; e._running = running; });
      renderEntries();
      // تحديث بطاقة الزبون الحالية محلياً بالرصيد الأخير
      const idx = customersCache.findIndex(c => c.id === currentCustomer.id);
      if (idx > -1) customersCache[idx].balance = running;
    });
}

function renderEntries() {
  const dict = TRANSLATIONS[currentLang];
  const hero = document.getElementById("balanceHero");
  const amountEl = document.getElementById("balanceAmount");
  const last = currentEntries.length ? currentEntries[currentEntries.length - 1]._running : 0;
  amountEl.textContent = Math.abs(last).toFixed(2);
  hero.classList.toggle("owes", last > 0);
  document.getElementById("balanceLabel").textContent = last === 0 ? dict.settled : (last > 0 ? dict.owesYou : dict.youOwe);

  const list = document.getElementById("entriesList");
  list.innerHTML = "";
  document.getElementById("emptyEntries").classList.toggle("hidden", currentEntries.length > 0);

  [...currentEntries].reverse().forEach(e => {
    const row = document.createElement("div");
    row.className = "entry " + e.type;
    const dateStr = e.createdAt && e.createdAt.toDate ? e.createdAt.toDate().toLocaleDateString(currentLang) : "";
    row.innerHTML = `
      <div class="mark">${e.type === "work" ? "+" : "−"}</div>
      <div class="info">
        <div class="note">${escapeHtml(e.note || (e.type === "work" ? dict.work : dict.payment))}</div>
        <div class="meta">${dateStr}</div>
        <div class="running">${dict.currentBalance}: ${Math.abs(e._running).toFixed(2)}</div>
      </div>
      <div style="text-align:end;">
        <div class="amt">${e.type === "work" ? "+" : "-"}${Number(e.amount).toFixed(2)}</div>
        <button class="del-btn" data-id="${e.id}">${dict.deleteEntry}</button>
      </div>`;
    row.querySelector(".del-btn").addEventListener("click", () => deleteEntry(e.id));
    list.appendChild(row);
  });
}

async function deleteEntry(entryId) {
  if (!confirm(t("confirmDelete"))) return;
  await db.collection("users").doc(currentUser.uid)
    .collection("customers").doc(currentCustomer.id)
    .collection("entries").doc(entryId).delete();
}

// ===================== إضافة حركة (شغل / دفعة) =====================
function openEntryModal(type) {
  entryType = type;
  document.getElementById("entryAmount").value = "";
  document.getElementById("entryNote").value = "";
  document.getElementById("addEntryError").classList.add("hidden");
  document.getElementById("addEntryTitle").textContent = t("ledgerFor") + " " + currentCustomer.name;
  updateTypeToggle();
  document.getElementById("addEntryModal").classList.remove("hidden");
}
function updateTypeToggle() {
  document.getElementById("typeWorkBtn").classList.toggle("active", entryType === "work");
  document.getElementById("typePaymentBtn").classList.toggle("active", entryType === "payment");
}
document.getElementById("typeWorkBtn").addEventListener("click", () => { entryType = "work"; updateTypeToggle(); });
document.getElementById("typePaymentBtn").addEventListener("click", () => { entryType = "payment"; updateTypeToggle(); });

document.getElementById("openAddWork").addEventListener("click", () => openEntryModal("work"));
document.getElementById("openAddPayment").addEventListener("click", () => openEntryModal("payment"));
document.getElementById("cancelAddEntry").addEventListener("click", () => {
  document.getElementById("addEntryModal").classList.add("hidden");
});

document.getElementById("confirmAddEntry").addEventListener("click", async () => {
  const amount = parseFloat(document.getElementById("entryAmount").value);
  const note = document.getElementById("entryNote").value.trim();
  const errEl = document.getElementById("addEntryError");
  if (!amount || amount <= 0) { errEl.textContent = t("errorRequired"); errEl.classList.remove("hidden"); return; }

  const custRef = db.collection("users").doc(currentUser.uid).collection("customers").doc(currentCustomer.id);
  await custRef.collection("entries").add({
    type: entryType, amount, note,
    createdAt: firebase.firestore.FieldValue.serverTimestamp()
  });
  await custRef.update({
    balance: firebase.firestore.FieldValue.increment(entryType === "work" ? amount : -amount)
  });
  document.getElementById("addEntryModal").classList.add("hidden");
});

// ===================== أدوات مساعدة =====================
function escapeHtml(str) {
  return String(str).replace(/[&<>"']/g, m => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  }[m]));
}

// ===================== البدء =====================
applyLanguage();
