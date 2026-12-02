// Layar keluarga: persiapan pertama, pilih pemain, gerbang orang tua,
// formulir profil anak, dan Ruang orang tua.
const PRIVACY_URL = "privacy.html";

function childAvatar(child, extraClass = "") {
  return runnerSprite(Math.min(child?.avatar || 0, RACE_FRIENDS.length - 1), "child-avatar " + extraClass);
}
function ageLabel(id) {
  return AGE_GROUPS.find((group) => group.id === id)?.label || "";
}
function googleButton(id) {
  return cloudConfigured()
    ? `<button class="btn btn-primary google-btn" id="${id}" ${familySync.state === "busy" ? "disabled" : ""}><span class="google-mark" aria-hidden="true">G</span> Masuk dengan Google</button>`
    : '<p class="quiet-note">Login Google aktif setelah project Firebase IqroQu disambungkan.</p>';
}
function syncNote() {
  return familySync.message ? `<p class="family-sync is-${familySync.state}" role="status">${escapeHtml(familySync.message)}</p>` : "";
}

// Asks the gate question, then runs `next` (it is skipped while still unlocked).
function withParentGate(next) {
  if (parentUnlocked()) return next();
  state.gate = { next, returnTo: state.view, question: parentGateQuestion(), wrong: false };
  goTo("gate");
}
function renderParentGate() {
  const gate = state.gate;
  setScreen(`${topbar("Khusus ayah & bunda", true)}
    <section class="gate-card"><span class="eyebrow">GERBANG ORANG TUA</span><h1>Berapa ${gate.question.text}?</h1><p>${gate.wrong ? "Belum tepat. Coba soal yang baru, ya." : "Minta ayah atau bunda menjawab untuk lanjut."}</p>
    <div class="gate-choices">${gate.question.choices.map((n) => `<button class="btn btn-secondary" data-gate="${n}">${n}</button>`).join("")}</div></section>`);
  root.querySelectorAll("[data-gate]").forEach((button) =>
    button.addEventListener("click", () => {
      if (Number(button.dataset.gate) !== gate.question.answer) {
        Object.assign(gate, { question: parentGateQuestion(), wrong: true });
        return render();
      }
      parentUnlockedAt = Date.now();
      // Draw the screen the gate guarded first, so an action that is then cancelled leaves it showing.
      state.view = gate.returnTo;
      render();
      gate.next();
    }),
  );
}

function renderFamilyStart() {
  setScreen(`<section class="family-start"><img src="${IMG_MASCOT}" alt="Raqi" draggable="false"><div class="family-copy"><span class="eyebrow">UNTUK AYAH & BUNDA</span><h1>Siapkan IqroQu untuk si kecil</h1><p>Masuk dengan Google supaya progres tiap anak tersimpan dan bisa dilihat di Ruang orang tua.</p>
    <div class="family-actions">${googleButton("startGoogle")}<button class="btn btn-secondary" id="startTrial">Coba dulu tanpa akun</button></div>${syncNote()}
    <a class="privacy-link" href="${PRIVACY_URL}" target="_blank" rel="noopener">Kebijakan privasi</a></div></section>`);
  document.getElementById("startGoogle")?.addEventListener("click", () =>
    withParentGate(async () => {
      render();
      if (!(await signInParent())) return;
      if (loadFamily().profiles.length) goTo("profiles");
      else openChildForm(null, "family-start");
    }),
  );
  document.getElementById("startTrial").addEventListener("click", () => withParentGate(() => openChildForm(null, "family-start")));
}

function renderProfiles() {
  const family = loadFamily();
  const cards = [...family.profiles, null];
  setScreen(`${adventureHeader()}<div class="section-intro"><span class="eyebrow">SIAPA YANG MAU MAIN?</span><h1>Pilih profilmu</h1></div>
    <div class="profile-grid">${pageItems("profiles", cards).map((child) =>
      child
        ? `<button class="profile-card ${child.id === family.activeId ? "is-active" : ""}" data-child="${child.id}">${childAvatar(child)}<strong>${escapeHtml(child.name)}</strong><small>Usia ${ageLabel(child.age)}</small></button>`
        : `<button class="profile-card is-new" id="addChild"><span class="profile-plus">${worldIcon("star")}</span><strong>Tambah anak</strong><small>Untuk ayah & bunda</small></button>`,
    ).join("")}</div>${pager("profiles", cards.length)}`);
  root.querySelectorAll("[data-child]").forEach((button) =>
    button.addEventListener("click", () => {
      switchChild(button.dataset.child);
      goTo("dashboard");
    }),
  );
  document.getElementById("addChild")?.addEventListener("click", () => withParentGate(() => openChildForm(null, "profiles")));
}

function openChildForm(id, returnTo) {
  const child = loadFamily().profiles.find((c) => c.id === id);
  state.childForm = { id, returnTo, name: child?.name || "", age: child?.age || ageGroup().id, avatar: child?.avatar || 0 };
  goTo("child-form");
}
function renderChildForm() {
  const form = state.childForm;
  setScreen(`${topbar(form.id ? "Ubah profil" : "Profil anak", true)}
    <form class="child-form" id="childForm" autocomplete="off"><label><span>Nama panggilan</span><input id="childName" maxlength="${CHILD_NAME_MAX}" value="${escapeHtml(form.name)}" placeholder="misal Aisyah" required></label>
    <fieldset><legend>Usia</legend><div class="choice-row">${AGE_GROUPS.map((g) => `<button type="button" class="age-chip ${g.id === form.age ? "is-picked" : ""}" data-pick-age="${g.id}" aria-pressed="${g.id === form.age}">${g.label}</button>`).join("")}</div></fieldset>
    <fieldset><legend>Teman main</legend><div class="choice-row">${RACE_FRIENDS.map((f, i) => `<button type="button" class="avatar-choice ${i === form.avatar ? "is-picked" : ""}" data-pick-avatar="${i}" aria-label="${f.name}" aria-pressed="${i === form.avatar}">${runnerSprite(i, "child-avatar")}</button>`).join("")}</div></fieldset>
    <p class="quiet-note">Cukup nama panggilan. IqroQu tidak meminta email, foto, atau sekolah anak.</p>
    <div class="family-actions"><button class="btn btn-primary" type="submit">${worldIcon("check")} Simpan</button>${form.id ? '<button class="btn btn-secondary danger" type="button" id="childRemove">Hapus profil</button>' : ""}</div></form>`);
  const nameInput = document.getElementById("childName");
  nameInput.addEventListener("input", () => (form.name = nameInput.value));
  const pick = (selector, field) =>
    root.querySelectorAll(selector).forEach((button) =>
      button.addEventListener("click", () => {
        form[field] = field === "avatar" ? Number(button.dataset.pickAvatar) : button.dataset.pickAge;
        render();
      }),
    );
  pick("[data-pick-age]", "age");
  pick("[data-pick-avatar]", "avatar");
  document.getElementById("childForm").addEventListener("submit", (event) => {
    event.preventDefault();
    if (!cleanChildName(form.name)) return nameInput.focus();
    if (form.id) updateChild(form.id, form);
    else switchChild(addChild(form).id);
    goTo(form.returnTo === "family-start" ? "dashboard" : form.returnTo);
  });
  document.getElementById("childRemove")?.addEventListener("click", () =>
    withParentGate(() => {
      if (!confirm(`Hapus profil ${cleanChildName(form.name)} beserta progresnya?`)) return render();
      removeChild(form.id);
      goTo(loadFamily().profiles.length ? form.returnTo : "family-start");
    }),
  );
}

function renderParent() {
  if (!parentUnlocked()) {
    state.gate = { next: render, returnTo: "parent", question: parentGateQuestion(), wrong: false };
    state.view = root.dataset.view = "gate";
    return renderParentGate();
  }
  const family = snapshotActiveChild(loadFamily());
  saveFamily(family);
  const rows = family.profiles.map((child) => {
    const s = childStats(child);
    return `<div class="setting-row child-row">${childAvatar(child)}<div><h2>${escapeHtml(child.name)} <small>usia ${ageLabel(child.age)}</small></h2><p>${s.xp} XP · ${s.streak} hari · ${s.modulesDone} tahap selesai · ${s.cardsSeen} kartu · ${s.readingsRight} bacaan benar · ${s.exams} ujian</p></div><button class="setting-btn" data-edit-child="${child.id}">Ubah</button></div>`;
  });
  const account = family.parent
    ? `<div class="setting-row"><div><h2>Akun orang tua</h2><p>${escapeHtml(family.parent.email)}</p></div><button class="setting-btn" id="parentSignOut">Keluar</button></div>`
    : `<div class="setting-row"><div><h2>Akun orang tua</h2><p>Belum masuk. Progres hanya ada di perangkat ini.</p></div>${cloudConfigured() ? '<button class="setting-btn" id="parentSignIn">Masuk Google</button>' : ""}</div>`;
  const sections = [account, ...rows, `<div class="setting-row"><div><h2>Tambah anak</h2><p>Satu profil untuk tiap anak.</p></div><button class="setting-btn" id="parentAddChild">Tambah</button></div>`];
  setScreen(`${topbar("Ruang orang tua", true)}<div class="section-intro"><span class="eyebrow">RUANG ORANG TUA</span><h1>Perjalanan anak-anak</h1></div>
    <div class="parent-panel">${pageItems("parent", sections, Math.max(2, pageSize())).join("")}</div>${pager("parent", sections.length, Math.max(2, pageSize()))}
    ${syncNote()}<div class="family-links">${family.profiles.length > 1 ? `<button class="mini-action" data-route="profiles">${worldIcon("repeat")} Ganti pemain</button>` : ""}<button class="mini-action" id="parentSettings">${worldIcon("settings")} Suara & reset</button><a class="privacy-link" href="${PRIVACY_URL}" target="_blank" rel="noopener">Kebijakan privasi</a></div>`);
  document.getElementById("parentSignOut")?.addEventListener("click", signOutParent);
  document.getElementById("parentSignIn")?.addEventListener("click", signInParent);
  // The screen can stay open past the gate's 10 minutes, so each control asks again.
  document.getElementById("parentAddChild")?.addEventListener("click", () => withParentGate(() => openChildForm(null, "parent")));
  document.getElementById("parentSettings").addEventListener("click", () => withParentGate(() => goTo("pengaturan")));
  root.querySelectorAll("[data-edit-child]").forEach((button) =>
    button.addEventListener("click", () => withParentGate(() => openChildForm(button.dataset.editChild, "parent"))),
  );
}

// First launch sets up the family; with several children, each launch asks who plays.
function familyStartView() {
  const family = loadFamily();
  if (!family.profiles.length) return "family-start";
  if (!activeChild(family) || (family.profiles.length > 1 && !childPickedThisLaunch())) return "profiles";
  return "dashboard";
}
