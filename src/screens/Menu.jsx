// Bintang, kotak kesukaan, dan pengaturan. Semua daftar memakai halaman.
import { flipFavorite, openTopic, route } from "../app/actions.js";
import { refresh, render } from "../app/store.js";
import { Rich, WorldIcon } from "../components/Icons.jsx";
import { Pager, Screen } from "../components/Layout.jsx";
import { AGE_GROUPS, TOPIC_META } from "../data/adventures.js";
import { IMG_MASCOT } from "../data/images.js";
import { APP_DATA } from "../data/lessons.js";
import { withParentGate } from "../family/navigation.js";
import { currentArabicVoice, cycleArabicVoice, musicOn, toggleMusic } from "../lib/audio.js";
import { effectsOn, toggleEffects } from "../lib/effects.js";
import { ageGroup, CHALLENGE_KEY, challengeScores, openModule, pageItems, saveAge } from "../lib/learning.js";
import {
  DAILY_XP_KEY,
  FAVORIT_KEY,
  getProgress,
  getStreak,
  getXP,
  loadFavorites,
  PROGRESS_KEY,
  STREAK_KEY,
  XP_KEY,
} from "../lib/state.js";

export function Progres() {
  const keys = Object.keys(APP_DATA);
  const done = keys.reduce(
    (sum, key) => sum + APP_DATA[key].modules.filter((m) => getProgress(key, m.id).selesai).length,
    0,
  );
  const hasScores = Object.keys(challengeScores()).some((key) => key.startsWith("age:"));
  return (
    <Screen title="Bintang petualanganku">
      <div className="section-intro">
        <span className="eyebrow">SEDIKIT SETIAP HARI</span>
        <h1>Lihat, kamu bertumbuh!</h1>
        <p>Setiap langkah kecilmu berarti.</p>
      </div>
      <div className="achievement-summary">
        <div>
          <WorldIcon name="star" />
          <strong>{getXP()}</strong>
          <span>XP terkumpul</span>
        </div>
        <div>
          <WorldIcon name="flag" />
          <strong>{done}</strong>
          <span>topik selesai</span>
        </div>
        <div>
          <WorldIcon name="sun" />
          <strong>{getStreak()}</strong>
          <span>hari berturut-turut</span>
        </div>
      </div>
      <div className="topic-grid progress-worlds">
        {pageItems("progress", keys).map((key) => {
          const modules = APP_DATA[key].modules;
          const total = modules.reduce((n, m) => n + m.kartu.length, 0);
          const seen = modules.reduce((n, m) => n + getProgress(key, m.id).seen.length, 0);
          return (
            <button
              key={key}
              className="topic-card compact"
              style={{ "--topic-color": TOPIC_META[key].color }}
              onClick={() => openTopic(key)}
            >
              <WorldIcon name={TOPIC_META[key].icon} />
              <div>
                <h2>{TOPIC_META[key].title}</h2>
                <p>
                  {seen} / {total} kartu
                </p>
                <progress value={seen} max={total}></progress>
              </div>
              <WorldIcon name="arrow" />
            </button>
          );
        })}
      </div>
      <Pager id="progress" count={keys.length} />
      <p className="quiet-note">
        {hasScores
          ? "Hasil ujian mini tersimpan di Pulau Tantangan."
          : "Buka pelajaran dan tekan “Aku bisa” untuk menyimpan langkahmu."}{" "}
        <button className="mini-action" onClick={() => route("favorit")}>
          <WorldIcon name="star" /> Kotak kesukaan
        </button>
      </p>
    </Screen>
  );
}

export function Favorit() {
  const items = loadFavorites()
    .map((key) => {
      const [category, id] = key.split(":");
      const module = APP_DATA[category]?.modules.find((m) => m.id === id);
      return module && { category, module };
    })
    .filter(Boolean);
  return (
    <Screen title="Kotak kesukaanku">
      <div className="section-intro">
        <span className="eyebrow">DISIMPAN DENGAN HATI</span>
        <h1>Kesukaanmu ada di sini</h1>
        <p>Sentuh bintang di sebuah topik untuk menyimpannya.</p>
      </div>
      {items.length ? (
        <>
          <div className="topic-grid">
            {pageItems("favorites", items).map(({ category, module }) => (
              <article
                key={category + module.id}
                className="topic-card compact"
                style={{ "--topic-color": TOPIC_META[category].color }}
              >
                <WorldIcon name="star" />
                <button className="card-open" onClick={() => openModule(category, module.id)}>
                  <small>{TOPIC_META[category].title}</small>
                  <Rich as="h2" html={module.judul} />
                  <p>{module.kartu.length} kartu</p>
                </button>
                <button
                  className="round-control"
                  aria-label={`Hapus ${module.judul} dari favorit`}
                  onClick={() => flipFavorite(category, module.id)}
                >
                  <WorldIcon name="close" />
                </button>
              </article>
            ))}
          </div>
          <Pager id="favorites" count={items.length} />
        </>
      ) : (
        <div className="empty-scene">
          <img src={IMG_MASCOT} alt="Raqi membawa buku" />
          <h2>Kotakmu masih kosong</h2>
          <button className="btn btn-primary" onClick={() => route("topics")}>
            Cari cerita kesukaan <WorldIcon name="arrow" />
          </button>
        </div>
      )}
    </Screen>
  );
}

const RESET_KEYS = [PROGRESS_KEY, XP_KEY, STREAK_KEY, FAVORIT_KEY, DAILY_XP_KEY, CHALLENGE_KEY];

function resetProgress() {
  withParentGate(() => {
    if (
      !confirm(
        "Yakin mau reset semua progres belajar, XP, favorit, dan hasil tantangan? Tindakan ini tidak bisa dibatalkan.",
      )
    )
      return;
    RESET_KEYS.forEach((key) => localStorage.removeItem(key));
    render();
  });
}

export function Pengaturan() {
  // refresh() also redraws the floating music button.
  const after = (change) => () => {
    change();
    refresh();
  };
  const voice = currentArabicVoice();
  const size = window.innerWidth < 700 || window.innerHeight < 600 ? 2 : 4;
  const sections = [
    <div className="setting-row" key="age">
      <div>
        <h2>Teman belajar usia</h2>
        <p>Tantangan menyesuaikan pilihan ini. Semua topik tetap bisa dijelajahi.</p>
      </div>
      <select
        id="ageSelect"
        aria-label="Usia teman belajar"
        value={ageGroup().id}
        onChange={(e) => (saveAge(e.target.value), render())}
      >
        {AGE_GROUPS.map((a) => (
          <option key={a.id} value={a.id}>
            {a.label}
          </option>
        ))}
      </select>
    </div>,
    <div className="setting-row" key="sound">
      <div>
        <h2>Suara permainan</h2>
        <p>Atur musik dan bunyi tombol secara terpisah.</p>
      </div>
      <div className="sound-toggles">
        <button
          className={`setting-toggle ${musicOn ? "on" : ""}`}
          id="setMusicToggle"
          aria-pressed={musicOn}
          onClick={after(toggleMusic)}
        >
          Musik {musicOn ? "on" : "off"}
        </button>
        <button
          className={`setting-toggle ${effectsOn ? "on" : ""}`}
          id="setEffectsToggle"
          aria-pressed={effectsOn}
          onClick={after(toggleEffects)}
        >
          Tombol {effectsOn ? "on" : "off"}
        </button>
      </div>
    </div>,
    <div className="setting-row" key="voice">
      <div>
        <h2>Suara Arab cadangan</h2>
        <p>
          {voice ? voice.name : "Ikuti ketersediaan perangkat"}. Bacaan Qur’an selalu memakai rekaman
          Al-Husary.
        </p>
      </div>
      <button className="setting-btn" id="setVoiceCycle" onClick={after(cycleArabicVoice)}>
        Ganti
      </button>
    </div>,
    <div className="setting-row" key="reset">
      <div>
        <h2>Mulai dari awal</h2>
        <p>Hapus progres, XP, favorit, dan hasil tantangan di perangkat ini.</p>
      </div>
      <button className="setting-btn danger" id="setReset" onClick={resetProgress}>
        Reset
      </button>
    </div>,
  ];
  return (
    <Screen title="Ruang orang tua">
      <div className="section-intro">
        <span className="eyebrow">MAIN DENGAN NYAMAN</span>
        <h1>Setiap anak, caranya sendiri</h1>
        <p>Usia adalah panduan, bukan batas kemampuan.</p>
      </div>
      <div className="parent-panel">{pageItems("settings", sections, size)}</div>
      <Pager id="settings" count={sections.length} size={size} />
      <p className="quiet-note">Tanpa akun · Data di perangkatmu · Dibuat oleh destalabs</p>
    </Screen>
  );
}
