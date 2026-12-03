// Layar keluarga: persiapan pertama, pilih pemain, gerbang orang tua,
// formulir profil anak, dan Ruang orang tua.
import { useState } from "react";
import { render } from "../app/store.js";
import { WorldIcon } from "../components/Icons.jsx";
import { Pager, RunnerSprite, Screen } from "../components/Layout.jsx";
import { AGE_GROUPS } from "../data/adventures.js";
import { IMG_MASCOT } from "../data/images.js";
import { RACE_FRIENDS } from "../data/race.js";
import { cloudConfigured, familySync, signInParent, signOutParent } from "../family/cloud.js";
import { ageLabel, openChildForm, PRIVACY_URL, withParentGate } from "../family/navigation.js";
import {
  addChild,
  CHILD_NAME_MAX,
  childStats,
  cleanChildName,
  loadFamily,
  parentGateQuestion,
  parentUnlocked,
  removeChild,
  saveFamily,
  snapshotActiveChild,
  switchChild,
  unlockParent,
  updateChild,
} from "../family/profiles.js";
import { goTo, pageItems, pageSize } from "../lib/learning.js";
import { state } from "../lib/state.js";

function ChildAvatar({ child }) {
  return (
    <RunnerSprite index={Math.min(child?.avatar || 0, RACE_FRIENDS.length - 1)} className="child-avatar" />
  );
}

function GoogleButton({ id, onClick }) {
  if (!cloudConfigured()) return null;
  return (
    <button
      className="btn btn-primary google-btn"
      id={id}
      disabled={familySync.state === "busy"}
      onClick={onClick}
    >
      <span className="google-mark" aria-hidden="true">
        G
      </span>{" "}
      Masuk dengan Google
    </button>
  );
}

function SyncNote() {
  if (!familySync.message) return null;
  return (
    <p className={`family-sync is-${familySync.state}`} role="status">
      {familySync.message}
    </p>
  );
}

const PrivacyLink = () => (
  <a className="privacy-link" href={PRIVACY_URL} target="_blank" rel="noopener noreferrer">
    Kebijakan privasi
  </a>
);

export function ParentGate() {
  const gate = state.gate;
  const answer = (choice) => {
    if (choice !== gate.question.answer) {
      Object.assign(gate, { question: parentGateQuestion(), wrong: true });
      return render();
    }
    unlockParent();
    // Draw the screen the gate guarded first, so an action that is then cancelled leaves it showing.
    state.view = gate.returnTo;
    render();
    gate.next();
  };
  return (
    <Screen title="Khusus ayah &amp; bunda">
      <section className="gate-card">
        <span className="eyebrow">GERBANG ORANG TUA</span>
        <h1>Berapa {gate.question.text}?</h1>
        <p>
          {gate.wrong
            ? "Belum tepat. Coba soal yang baru, ya."
            : "Minta ayah atau bunda menjawab untuk lanjut."}
        </p>
        <div className="gate-choices">
          {gate.question.choices.map((choice) => (
            <button key={choice} className="btn btn-secondary" onClick={() => answer(choice)}>
              {choice}
            </button>
          ))}
        </div>
      </section>
    </Screen>
  );
}

export function FamilyStart() {
  const signIn = () =>
    withParentGate(async () => {
      render();
      if (!(await signInParent())) return;
      if (loadFamily().profiles.length) goTo("profiles");
      else openChildForm(null, "family-start");
    });
  return (
    <>
      <section className="family-start">
        <img src={IMG_MASCOT} alt="Raqi" draggable="false" />
        <div className="family-copy">
          <span className="eyebrow">UNTUK AYAH &amp; BUNDA</span>
          <h1>Siapkan IqroQu untuk si kecil</h1>
          <div className="family-actions">
            <GoogleButton id="startGoogle" onClick={signIn} />
            <button
              className="btn btn-secondary"
              id="startTrial"
              onClick={() => withParentGate(() => openChildForm(null, "family-start"))}
            >
              Coba dulu tanpa akun
            </button>
          </div>
          <SyncNote />
          <PrivacyLink />
        </div>
      </section>
      <footer className="footer-note">
        Dibuat oleh <strong>destalabs</strong>
      </footer>
    </>
  );
}

export function Profiles() {
  const family = loadFamily();
  const cards = [...family.profiles, null];
  return (
    <Screen>
      <div className="section-intro">
        <span className="eyebrow">SIAPA YANG MAU MAIN?</span>
        <h1>Pilih profilmu</h1>
      </div>
      <div className="profile-grid">
        {pageItems("profiles", cards).map((child) =>
          child ? (
            <button
              key={child.id}
              className={`profile-card ${child.id === family.activeId ? "is-active" : ""}`}
              onClick={() => {
                switchChild(child.id);
                goTo("dashboard");
              }}
            >
              <ChildAvatar child={child} />
              <strong>{child.name}</strong>
              <small>Usia {ageLabel(child.age)}</small>
            </button>
          ) : (
            <button
              key="new"
              className="profile-card is-new"
              id="addChild"
              onClick={() => withParentGate(() => openChildForm(null, "profiles"))}
            >
              <span className="profile-plus">
                <WorldIcon name="star" />
              </span>
              <strong>Tambah anak</strong>
              <small>Untuk ayah &amp; bunda</small>
            </button>
          ),
        )}
      </div>
      <Pager id="profiles" count={cards.length} />
    </Screen>
  );
}

export function ChildForm() {
  const form = state.childForm;
  const [name, setName] = useState(form.name);
  const pick = (field, value) => {
    form[field] = value;
    render();
  };
  const submit = (event) => {
    event.preventDefault();
    if (!cleanChildName(form.name)) return document.getElementById("childName")?.focus();
    if (form.id) updateChild(form.id, form);
    else switchChild(addChild(form).id);
    goTo(form.returnTo === "family-start" ? "dashboard" : form.returnTo);
  };
  const remove = () =>
    withParentGate(() => {
      if (!confirm(`Hapus profil ${cleanChildName(form.name)} beserta progresnya?`)) return render();
      removeChild(form.id);
      goTo(loadFamily().profiles.length ? form.returnTo : "family-start");
    });
  return (
    <Screen title={form.id ? "Ubah profil" : "Profil anak"}>
      <form className="child-form" id="childForm" autoComplete="off" onSubmit={submit}>
        <label>
          <span>Nama panggilan</span>
          <input
            id="childName"
            maxLength={CHILD_NAME_MAX}
            value={name}
            placeholder="misal Aisyah"
            required
            onChange={(event) => {
              form.name = event.target.value;
              setName(form.name);
            }}
          />
        </label>
        <fieldset>
          <legend>Usia</legend>
          <div className="choice-row">
            {AGE_GROUPS.map((group) => (
              <button
                key={group.id}
                type="button"
                className={`age-chip ${group.id === form.age ? "is-picked" : ""}`}
                aria-pressed={group.id === form.age}
                onClick={() => pick("age", group.id)}
              >
                {group.label}
              </button>
            ))}
          </div>
        </fieldset>
        <fieldset>
          <legend>Teman main</legend>
          <div className="choice-row">
            {RACE_FRIENDS.map((friend, index) => (
              <button
                key={friend.name}
                type="button"
                className={`avatar-choice ${index === form.avatar ? "is-picked" : ""}`}
                aria-label={friend.name}
                aria-pressed={index === form.avatar}
                onClick={() => pick("avatar", index)}
              >
                <RunnerSprite index={index} className="child-avatar" />
              </button>
            ))}
          </div>
        </fieldset>
        <p className="quiet-note">
          Cukup nama panggilan. IqroQu tidak meminta email, foto, atau sekolah anak.
        </p>
        <div className="family-actions">
          <button className="btn btn-primary" type="submit">
            <WorldIcon name="check" /> Simpan
          </button>
          {form.id && (
            <button className="btn btn-secondary danger" type="button" id="childRemove" onClick={remove}>
              Hapus profil
            </button>
          )}
        </div>
      </form>
    </Screen>
  );
}

function SettingRow({ title, note, children }) {
  return (
    <div className="setting-row">
      <div>
        <h2>{title}</h2>
        <p>{note}</p>
      </div>
      {children}
    </div>
  );
}

function ParentArea() {
  const [family] = useState(() => {
    const snapshot = snapshotActiveChild(loadFamily());
    saveFamily(snapshot);
    return snapshot;
  });
  const size = Math.max(2, pageSize());
  const account = family.parent ? (
    <SettingRow key="account" title="Akun orang tua" note={family.parent.email}>
      <button className="setting-btn" id="parentSignOut" onClick={signOutParent}>
        Keluar
      </button>
    </SettingRow>
  ) : (
    <SettingRow key="account" title="Akun orang tua" note="Belum masuk. Progres hanya ada di perangkat ini.">
      {cloudConfigured() && (
        <button className="setting-btn" id="parentSignIn" onClick={signInParent}>
          Masuk Google
        </button>
      )}
    </SettingRow>
  );
  // The screen can stay open past the gate's 10 minutes, so each control asks again.
  const rows = family.profiles.map((child) => {
    const s = childStats(child);
    return (
      <div key={child.id} className="setting-row child-row">
        <ChildAvatar child={child} />
        <div>
          <h2>
            {child.name} <small>usia {ageLabel(child.age)}</small>
          </h2>
          <p>
            {s.xp} XP · {s.streak} hari · {s.modulesDone} tahap selesai · {s.cardsSeen} kartu ·{" "}
            {s.readingsRight} bacaan benar · {s.exams} ujian
          </p>
        </div>
        <button
          className="setting-btn"
          onClick={() => withParentGate(() => openChildForm(child.id, "parent"))}
        >
          Ubah
        </button>
      </div>
    );
  });
  const sections = [
    account,
    ...rows,
    <SettingRow key="add" title="Tambah anak" note="Satu profil untuk tiap anak.">
      <button
        className="setting-btn"
        id="parentAddChild"
        onClick={() => withParentGate(() => openChildForm(null, "parent"))}
      >
        Tambah
      </button>
    </SettingRow>,
  ];
  return (
    <Screen title="Ruang orang tua">
      <div className="section-intro">
        <span className="eyebrow">RUANG ORANG TUA</span>
        <h1>Perjalanan anak-anak</h1>
      </div>
      <div className="parent-panel">{pageItems("parent", sections, size)}</div>
      <Pager id="parent" count={sections.length} size={size} />
      <SyncNote />
      <div className="family-links">
        {family.profiles.length > 1 && (
          <button className="mini-action" onClick={() => goTo("profiles")}>
            <WorldIcon name="repeat" /> Ganti pemain
          </button>
        )}
        <button
          className="mini-action"
          id="parentSettings"
          onClick={() => withParentGate(() => goTo("pengaturan"))}
        >
          <WorldIcon name="settings" /> Suara &amp; reset
        </button>
        <PrivacyLink />
      </div>
    </Screen>
  );
}

export function Parent() {
  if (parentUnlocked()) return <ParentArea />;
  if (state.gate?.returnTo !== "parent")
    state.gate = { next: render, returnTo: "parent", question: parentGateQuestion(), wrong: false };
  return <ParentGate />;
}
