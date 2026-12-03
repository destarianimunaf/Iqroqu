import { render } from "../app/store.js";
import { FOCUSED_VIEWS } from "../app/views.js";
import { setPendingActivity } from "../lib/learning.js";
import { state } from "../lib/state.js";
import { GameIcon, WorldIcon } from "./Icons.jsx";

const TABS = [
  { view: "dashboard", icon: "compass", label: "Dunia" },
  { view: "category-home", icon: "trail", label: "Jejak" },
  { view: "main", icon: "game", label: "Main" },
  { view: "quran", icon: "book", label: "Qur’an" },
  { view: "progres", icon: "star", label: "Bintang" },
];

function openTab(view) {
  setPendingActivity(null);
  state.view = view;
  if (view === "category-home") state.category = "iqro";
  render();
  window.scrollTo({ top: 0 });
}

export default function BottomNav() {
  const active =
    state.view === "reader"
      ? "quran"
      : TABS.some((tab) => tab.view === state.view)
        ? state.view
        : "dashboard";
  return (
    <nav
      className={`bottom-nav${FOCUSED_VIEWS.includes(state.view) ? " focus-mode" : ""}`}
      id="bottomNav"
      aria-label="Navigasi utama"
    >
      <a className="nav-brand" href="./" aria-label="IqroQu beranda">
        <span className="brand-book">ق</span>
        <span>
          iqro<span>qu</span>
          <small>BELAJAR JADI PETUALANGAN</small>
        </span>
      </a>
      <div className="nav-caption">RUANG PETUALANG</div>
      {TABS.map((tab) => (
        <button
          key={tab.view}
          className={`bn-item${tab.view === active ? " active" : ""}`}
          data-nav={tab.view}
          aria-current={tab.view === active ? "page" : undefined}
          onClick={() => openTab(tab.view)}
        >
          <span className="bn-icon" aria-hidden="true">
            <WorldIcon name={tab.icon} />
          </span>
          <span className="bn-label">{tab.label}</span>
        </button>
      ))}
      <div className="nav-bottom">
        <span className="nav-bottom-star">
          <GameIcon name="star" />
        </span>
        <strong>
          Sedikit setiap hari,
          <br />
          hebat di kemudian hari.
        </strong>
        <small>Progres tersimpan di perangkatmu</small>
      </div>
    </nav>
  );
}
