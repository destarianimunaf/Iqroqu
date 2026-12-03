// Dunia bermain, jalan belajar, topik terbuka, dan rumah permainan.
import { useEffect } from "react";
import { flipFavorite, openGame, openTopic, route, startActivity } from "../app/actions.js";
import { Pager, RunnerSprite, Screen } from "../components/Layout.jsx";
import { Rich, WorldIcon } from "../components/Icons.jsx";
import { ACTIVITY_TYPES, TOPIC_META, WORLD_DESTINATIONS } from "../data/adventures.js";
import { IMG_MASCOT } from "../data/images.js";
import { APP_DATA } from "../data/lessons.js";
import { RACE_FRIENDS } from "../data/race.js";
import { activeChild, loadFamily } from "../family/profiles.js";
import {
  ageGroup,
  goTo,
  openModule,
  pageItems,
  pageSize,
  pendingActivity,
  recommendedAdventure,
  setPendingActivity,
} from "../lib/learning.js";
import { showWelcome } from "../lib/intro.js";
import { getProgress, isFavorite, isModuleLocked, state } from "../lib/state.js";
import { QuranHome } from "./Quran.jsx";

function useClearPendingActivity() {
  useEffect(() => setPendingActivity(null), []);
}

function WorldGreeting() {
  const child = activeChild();
  if (!child)
    return (
      <>
        <h1>
          Hari ini,
          <br />
          mau ke mana?
        </h1>
        <p>
          Ada banyak cara untuk jadi hebat.
          <br />
          Yuk, temukan caramu bersama Raqi!
        </p>
      </>
    );
  return (
    <>
      <h1>
        <span className="greeting-lead">Selamat datang,</span>
        <br />
        <span className="child-name" style={{ "--chars": child.name.length + 1 }}>
          {child.name}!
        </span>
      </h1>
      <p>
        Hari ini mau ke mana?
        <br />
        Yuk, temukan caramu bersama Raqi!
      </p>
    </>
  );
}

export function Dashboard() {
  useClearPendingActivity();
  const next = recommendedAdventure();
  return (
    <Screen>
      <div className="world-hello">
        <section className="world-welcome">
          <span className="eyebrow">DUNIA KECIL, PETUALANGAN BESAR</span>
          <WorldGreeting />
          <div className="world-welcome-actions">
            <button className="age-chip" onClick={() => route("exams")}>
              <WorldIcon name="leaf" /> Teman usia {ageGroup().label}
            </button>
            {loadFamily().profiles.length > 0 && (
              <button className="age-chip" onClick={() => route("profiles")}>
                <WorldIcon name="repeat" /> Ganti pemain
              </button>
            )}
            <button
              className="intro-replay"
              id="welcomeReplay"
              aria-label="Putar ulang motion pembuka"
              onClick={showWelcome}
            >
              <WorldIcon name="play" /> Intro
            </button>
          </div>
        </section>
        <aside className="raqi-companion">
          <img src={IMG_MASCOT} alt="Raqi melambaikan tangan" />
          <div>
            <span>HAI, SAHABAT!</span>
            <p>
              Satu langkah kecil.
              <br />
              Petualangan yang besar.
            </p>
          </div>
        </aside>
      </div>
      <div className="world-playgrounds">
        <div className="world-map" aria-label="Peta dunia belajar IqroQu">
          <div className="map-ambient ambient-one" aria-hidden="true"></div>
          <div className="map-ambient ambient-two" aria-hidden="true"></div>
          {WORLD_DESTINATIONS.map((d) => (
            <button
              key={d.id}
              className={`map-destination destination-${d.id}`}
              data-destination={d.id}
              style={{ "--map-x": `${d.x}%`, "--map-y": `${d.y}%`, "--destination-color": d.color }}
              aria-label={`${d.title}: ${d.subtitle}`}
              onClick={() => goTo(d.view, d.category)}
            >
              <span className="destination-marker">
                <WorldIcon name={d.icon} />
              </span>
              <span className="destination-label">
                <small>{d.tag}</small>
                <strong>{d.title}</strong>
                <span>
                  <WorldIcon name="arrow" />
                </span>
              </span>
            </button>
          ))}
        </div>
        <button className="world-race-link" data-activity="race" onClick={() => startActivity("race")}>
          <span className="world-race-friends" aria-hidden="true">
            {RACE_FRIENDS.map((_, index) => (
              <RunnerSprite key={index} index={index} />
            ))}
          </span>
          <span>
            <small>AYO MAIN BARENG!</small>
            <strong>
              Lari Bintang <WorldIcon name="arrow" />
            </strong>
          </span>
        </button>
      </div>
      <button
        className="continue-ticket"
        id="continueAdventure"
        onClick={() => openModule(next.category, next.module.id)}
      >
        <span className="ticket-icon">
          <WorldIcon name="trail" />
        </span>
        <span>
          <small>DENGAR → TIRUKAN → MAIN</small>
          <Rich as="strong" html={next.module.judul} />
          <span>
            {TOPIC_META[next.category].title} · {getProgress(next.category, next.module.id).seen.length}/
            {next.module.kartu.length} kartu
          </span>
        </span>
        <span className="ticket-play">
          <WorldIcon name="play" />
        </span>
      </button>
    </Screen>
  );
}

const TOPIC_MODE_LABEL = { path: "JALUR BERTAHAP", mixed: "TOPIK + LATIHAN" };

export function Topics() {
  const keys = Object.keys(TOPIC_META);
  const picking = Boolean(pendingActivity);
  return (
    <Screen title={picking ? "Pilih tempat bermain" : "Pohon cerita"}>
      <div className="section-intro">
        <span className="eyebrow">{picking ? "PILIH TOPIK PERMAINANMU" : "IKUTI RASA INGIN TAHUMU"}</span>
        <h1>{picking ? "Main di dunia yang mana?" : "Setiap dahan, cerita baru"}</h1>
        <p>
          {picking
            ? "Pilih topik, lalu pilih isi permainannya."
            : "Boleh mulai dari mana saja. Tak semua petualangan punya urutan."}
        </p>
      </div>
      <div className="topic-grid">
        {pageItems("topics", keys).map((key) => {
          const meta = TOPIC_META[key];
          return (
            <button
              key={key}
              className="topic-card illustrated"
              data-open-topic={key}
              style={{ "--topic-color": meta.color }}
              onClick={() => openTopic(key)}
            >
              <span className={`landmark-picture scene-${meta.scene}`} aria-hidden="true"></span>
              <span className="topic-copy">
                <small>{TOPIC_MODE_LABEL[meta.mode] || "JELAJAH BEBAS"}</small>
                <h2>{meta.title}</h2>
                <p>
                  {APP_DATA[key].modules.length} {key === "quran" ? "surah lengkap" : "topik kecil"}
                </p>
              </span>
              <span className="topic-go">
                <WorldIcon name="arrow" />
              </span>
            </button>
          );
        })}
      </div>
      <Pager id="topics" count={keys.length} />
    </Screen>
  );
}

function FavoriteButton({ category, mod, className }) {
  return (
    <button
      className={`${className}${isFavorite(category, mod.id) ? " saved" : ""}`}
      data-favorite={mod.id}
      aria-label={`Favoritkan ${mod.judul}`}
      onClick={() => flipFavorite(category, mod.id)}
    >
      <WorldIcon name="star" />
    </button>
  );
}

function StageStop({ category, mod, modules, localIndex }) {
  const index = modules.indexOf(mod);
  const prog = getProgress(category, mod.id);
  const locked = isModuleLocked(category, modules, index);
  const status = locked ? "is-locked" : prog.selesai ? "is-done" : "is-open";
  return (
    <article className={`stage-stop stop-${localIndex} ${status}`}>
      <span className="stage-caption">
        {locked ? "SEGERA TERBUKA" : prog.selesai ? "SUDAH HEBAT!" : "AYO, MELANGKAH"}
      </span>
      <button
        className="stage-node"
        data-open-module={mod.id}
        disabled={locked}
        aria-label={`${mod.judul}${locked ? ", terkunci" : ""}`}
        onClick={() => openModule(category, mod.id)}
      >
        <WorldIcon name={locked ? "lock" : prog.selesai ? "check" : "play"} />
      </button>
      <Rich as="h2" html={mod.judul} />
      <Rich as="p" html={mod.deskripsi} />
      <small>
        {prog.seen.length}/{mod.kartu.length} kartu
      </small>
      {!locked && (
        <div className="stage-actions">
          <button
            className="mini-action"
            data-game-module={mod.id}
            aria-label={`Main ${mod.judul}`}
            onClick={() => openGame(category, mod.id)}
          >
            <WorldIcon name="game" /> Main
          </button>
          <FavoriteButton category={category} mod={mod} className="mini-action" />
        </div>
      )}
    </article>
  );
}

function ModuleCard({ category, mod, meta }) {
  const picking = Boolean(pendingActivity);
  return (
    <article className="topic-card module-card" style={{ "--topic-color": meta.color }}>
      <span className="module-art">
        <WorldIcon name={meta.icon} />
      </span>
      <button className="card-open" data-open-module={mod.id} onClick={() => openModule(category, mod.id)}>
        <small>{picking ? "AYO MAIN" : "BOLEH MULAI DI SINI"}</small>
        <Rich as="h2" html={mod.judul} />
        <Rich as="p" html={mod.deskripsi} />
        <span>
          {getProgress(category, mod.id).seen.length}/{mod.kartu.length} kartu <WorldIcon name="arrow" />
        </span>
      </button>
      <div className="module-actions">
        <FavoriteButton category={category} mod={mod} className="round-control" />
        {!picking && (
          <button
            className="round-control"
            data-game-module={mod.id}
            aria-label={`Main ${mod.judul}`}
            onClick={() => openGame(category, mod.id)}
          >
            <WorldIcon name="game" />
          </button>
        )}
      </div>
    </article>
  );
}

export function CategoryHome() {
  const category = state.category;
  if (category === "quran" && !pendingActivity) return <QuranHome />;
  const picking = Boolean(pendingActivity);
  const meta = TOPIC_META[category];
  const cat = APP_DATA[category];
  const isPath = meta.mode === "path" && !picking;
  const pageKey = "modules:" + category;
  const size = isPath ? Math.min(3, pageSize()) : pageSize();
  const visible = pageItems(pageKey, cat.modules, size);
  const completed = cat.modules.filter((m) => getProgress(category, m.id).selesai).length;
  const eyebrow = picking
    ? "PILIH ISI PERMAINAN"
    : isPath
      ? "LANGKAH KECIL, KEMAJUAN NYATA"
      : meta.mode === "mixed"
        ? "PELAJARI TOPIKNYA, COBA PERMAINANNYA"
        : "TAK PERLU MENUNGGU GILIRAN";
  return (
    <Screen title={meta.title}>
      <div className="section-intro">
        <span className="eyebrow">{eyebrow}</span>
        <h1>
          {picking
            ? "Mau main tentang apa?"
            : isPath
              ? "Jejak hebatmu dimulai di sini"
              : "Buka satu cerita hari ini"}
        </h1>
        {isPath ? (
          <p>
            {completed} dari {cat.modules.length} tahap selesai. Selesaikan kartu untuk membuka langkah
            berikutnya.
          </p>
        ) : (
          <Rich as="p" html={cat.heroDesc} />
        )}
      </div>
      {isPath ? (
        <section
          className={`stage-island scene-${meta.scene}`}
          data-stops={visible.length}
          aria-label={`Jalur belajar ${meta.title}`}
        >
          <div className="trail-line" aria-hidden="true"></div>
          {visible.map((mod, localIndex) => (
            <StageStop
              key={mod.id}
              category={category}
              mod={mod}
              modules={cat.modules}
              localIndex={localIndex}
            />
          ))}
        </section>
      ) : (
        <div className="topic-grid">
          {visible.map((mod) => (
            <ModuleCard key={mod.id} category={category} mod={mod} meta={meta} />
          ))}
        </div>
      )}
      <Pager id={pageKey} count={cat.modules.length} size={size} />
      <p className="quiet-note">
        {isPath
          ? "Butuh variasi? Rumah Main dan Pohon Cerita selalu terbuka."
          : "Progresmu tersimpan. Boleh kembali kapan saja."}
      </p>
    </Screen>
  );
}

export function MainPage() {
  useClearPendingActivity();
  return (
    <Screen title="Rumah main">
      <div className="section-intro">
        <span className="eyebrow">TAK ADA SATU CARA UNTUK BELAJAR</span>
        <h1>Hari ini, main apa?</h1>
        <p>Dengar, cari, ingat, susun. Pilih yang paling kamu suka.</p>
      </div>
      <div className="activity-grid">
        {pageItems("activities", ACTIVITY_TYPES).map((a) => (
          <button
            key={a.id}
            className={`activity-card activity-${a.id}`}
            data-activity={a.id}
            style={{ "--activity-color": a.color }}
            onClick={() => startActivity(a.id)}
          >
            <span className="activity-art">
              {a.id === "race" ? <RunnerSprite index={0} /> : <WorldIcon name={a.icon} />}
              <span className="art-dot dot-a"></span>
              <span className="art-dot dot-b"></span>
            </span>
            <span className="activity-copy">
              <small>PERMAINAN {String(ACTIVITY_TYPES.indexOf(a) + 1).padStart(2, "0")}</small>
              <h2>{a.title}</h2>
              <p>{a.description}</p>
            </span>
            <span className="activity-arrow">
              <WorldIcon name="arrow" />
            </span>
          </button>
        ))}
      </div>
      <Pager id="activities" count={ACTIVITY_TYPES.length} />
    </Screen>
  );
}
