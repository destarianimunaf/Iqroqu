// Login orang tua dengan Google dan sinkron profil anak lewat Firebase.
// Firebase dimuat hanya saat orang tua login (atau sudah pernah login), jadi
// anak yang main tanpa akun tidak mengunduh apa pun. Semua data keluarga ada di
// satu dokumen Firestore: families/{uid}. Aturan aksesnya di firestore.rules.
const FIREBASE_SDK = "https://www.gstatic.com/firebasejs/11.10.0/";
const AUTH_REDIRECT_KEY = "iqroqu-auth-redirect";
const SYNC_DELAY_MS = 3000;
let firebaseReady = null;
let familySyncTimer = null;
let familySync = { state: "idle", message: "" };

function cloudConfigured() {
  return typeof FIREBASE_CONFIG !== "undefined" && !!FIREBASE_CONFIG?.apiKey;
}
function loadFirebase() {
  firebaseReady ||= Promise.all(
    ["firebase-app.js", "firebase-auth.js", "firebase-firestore.js"].map((file) => import(FIREBASE_SDK + file)),
  )
    .then(([app, auth, store]) => {
      const firebase = app.initializeApp(FIREBASE_CONFIG);
      return { auth, store, session: auth.getAuth(firebase), db: store.getFirestore(firebase) };
    })
    .catch((error) => {
      firebaseReady = null;
      throw error;
    });
  return firebaseReady;
}

// Only the family screens redraw for a sync update, never a running game.
function setFamilySync(status, message = "") {
  familySync = { state: status, message };
  if (["parent", "family-start"].includes(state.view)) render();
}

// Popups work on desktop and most phones; an installed iPhone web app blocks
// them, so it falls back to a full-page redirect.
async function signInParent() {
  if (!cloudConfigured()) return;
  setFamilySync("busy", "Membuka Google…");
  try {
    const { auth, session } = await loadFirebase();
    const provider = new auth.GoogleAuthProvider();
    provider.setCustomParameters({ prompt: "select_account" });
    try {
      const { user } = await auth.signInWithPopup(session, provider);
      await parentSignedIn(user);
      return true;
    } catch (error) {
      if (!["auth/popup-blocked", "auth/operation-not-supported-in-this-environment"].includes(error?.code)) throw error;
      sessionStorage.setItem(AUTH_REDIRECT_KEY, "1");
      await auth.signInWithRedirect(session, provider);
    }
  } catch (error) {
    setFamilySync("error", error?.code === "auth/popup-closed-by-user" ? "Login dibatalkan." : "Login Google belum berhasil. Cek internet, lalu coba lagi.");
  }
  return false;
}
async function signOutParent() {
  await pushFamily();
  const family = loadFamily();
  family.parent = null;
  saveFamily(family);
  try {
    const { auth, session } = await loadFirebase();
    await auth.signOut(session);
  } catch (_) { /* Sudah keluar atau sedang offline. */ }
  setFamilySync("idle");
}

// The profiles on this device belong to one parent account (`ownerUid`). When a
// different parent signs in, the previous family is set aside on the device
// under its own key, so children never move between accounts.
function familyForAccount(uid) {
  const family = snapshotActiveChild(loadFamily());
  if (!family.ownerUid || family.ownerUid === uid) return family;
  try {
    localStorage.setItem(`${FAMILY_KEY}:${family.ownerUid}`, JSON.stringify(family));
    const saved = JSON.parse(localStorage.getItem(`${FAMILY_KEY}:${uid}`));
    localStorage.removeItem(`${FAMILY_KEY}:${uid}`);
    writeChildData(activeChild(saved || { profiles: [] })?.data);
    if (saved) return saved;
  } catch (_) {
    writeChildData({});
  }
  return { profiles: [], activeId: null, removed: [], parent: null, ownerUid: uid };
}

// Merges this device with the account's copy inside one transaction, so a
// device that was offline never overwrites newer progress from another one.
async function syncFamily(parent) {
  const { store, db } = await loadFirebase();
  const ref = store.doc(db, "families", parent.uid);
  const local = familyForAccount(parent.uid);
  let family;
  await store.runTransaction(db, async (tx) => {
    family = mergeFamilies(local, (await tx.get(ref)).data());
    const profiles = family.profiles.map(({ id, name, age, avatar, data, updatedAt }) => ({ id, name, age, avatar, data: data || {}, updatedAt }));
    tx.set(ref, { profiles, removed: family.removed, updatedAt: Date.now() });
  });
  const before = activeChild(local);
  const after = activeChild(family);
  if (before && !after) writeChildData({});
  else if (after && after.updatedAt > (before?.updatedAt || 0)) writeChildData(after.data);
  saveFamily({ ...family, parent, ownerUid: parent.uid });
}
async function parentSignedIn(user) {
  setFamilySync("busy", "Menyambungkan akun…");
  await syncFamily({ uid: user.uid, email: user.email || "", name: user.displayName || "" });
  setFamilySync("saved", "Tersimpan di akun " + (user.email || ""));
}
async function pushFamily() {
  clearTimeout(familySyncTimer);
  const family = snapshotActiveChild(loadFamily());
  saveFamily(family);
  if (!family.parent || !cloudConfigured()) return;
  setFamilySync("busy", "Menyimpan…");
  try {
    await syncFamily(family.parent);
    setFamilySync("saved", "Tersimpan di akun " + family.parent.email);
  } catch (_) {
    setFamilySync("error", "Belum tersimpan ke akun. Akan dicoba lagi saat online.");
  }
}
function familyChanged() {
  clearTimeout(familySyncTimer);
  if (loadFamily().parent) familySyncTimer = setTimeout(pushFamily, SYNC_DELAY_MS);
}

// A parent who signed in before (or is coming back from the Google redirect)
// is reconnected in the background; play does not wait for it.
function resumeParentSession() {
  let redirected = false;
  try {
    redirected = !!sessionStorage.getItem(AUTH_REDIRECT_KEY);
    sessionStorage.removeItem(AUTH_REDIRECT_KEY);
  } catch (_) {}
  if (!cloudConfigured() || (!loadFamily().parent && !redirected)) return;
  loadFirebase()
    .then(({ auth, session }) => {
      auth.onAuthStateChanged(session, (user) => {
        if (user) parentSignedIn(user).catch(() => setFamilySync("error", "Belum tersambung ke akun."));
      });
    })
    .catch(() => {});
}
document.addEventListener?.("visibilitychange", () => {
  if (document.visibilityState === "hidden" && loadFamily().parent) pushFamily();
});
