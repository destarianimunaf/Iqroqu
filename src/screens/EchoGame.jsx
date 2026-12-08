// Gema Raqi: five syllables, one sticker each for the best attempt.
import { refresh, render } from "../app/store.js";
import EchoStage from "../components/EchoStage.jsx";
import { WorldIcon } from "../components/Icons.jsx";
import { Screen, SuccessScene } from "../components/Layout.jsx";
import { goTo } from "../lib/learning.js";
import { state } from "../lib/state.js";
import { startEchoGame } from "../voice/echo-game.js";
import { VOICE_RANK } from "../voice/recorder.js";

function StickerStrip({ game }) {
  return (
    <div className="scrapbook-strip" aria-label="Stiker terkumpul">
      {game.cards.map((card, i) => {
        const level = game.stickers[i];
        return (
          <span
            key={i}
            className={`sticker-slot ${level ? "sticker-" + level : ""} ${i === game.index ? "is-current" : ""}`}
            lang={level ? "ar" : undefined}
          >
            {level ? card.arab : i + 1}
          </span>
        );
      })}
    </div>
  );
}

export default function EchoGame() {
  const game = state.echo;
  const done = game.index >= game.cards.length;
  const card = game.cards[game.index];
  const good = game.stickers.filter((level) => level === "benar" || level === "hampir").length;
  return (
    <Screen title="Gema Raqi">
      <section className="echo-game">
        <StickerStrip game={game} />
        {done ? (
          <div className="echo-card scrap-paper echo-finish">
            <SuccessScene />
            <strong>Halaman stikermu penuh!</strong>
            <p>
              {good} dari {game.cards.length} bunyi sudah mirip Raqi.
            </p>
            <div className="echo-actions">
              <button className="btn btn-primary" id="echoAgain" onClick={startEchoGame}>
                <WorldIcon name="repeat" /> Main lagi
              </button>
              <button className="btn btn-secondary" id="echoBack" onClick={() => goTo(game.returnTo)}>
                Selesai
              </button>
            </div>
          </div>
        ) : (
          <div className="echo-card scrap-paper echo-inline">
            <span className="eyebrow">
              BUNYI {game.index + 1} DARI {game.cards.length}
            </span>
            <div className="echo-target" lang="ar" dir="rtl">
              {card.arab}
            </div>
            <p className="echo-latin">{card.latin}</p>
            <EchoStage
              key={game.index}
              target={{
                text: card.arab,
                key: "latihan:" + card.arab,
                onClose: () => goTo(game.returnTo),
                nextLabel: game.index + 1 < game.cards.length ? "Bunyi berikutnya" : "Lihat stiker",
                onResult(result) {
                  const best = game.stickers[game.index];
                  if (!best || VOICE_RANK[result.level] > VOICE_RANK[best])
                    game.stickers[game.index] = result.level;
                  refresh();
                },
                onNext() {
                  game.index += 1;
                  render();
                },
              }}
            />
          </div>
        )}
      </section>
    </Screen>
  );
}
