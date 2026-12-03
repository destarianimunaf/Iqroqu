import { GAME_ICON_ALIASES, GAME_ICON_GLYPHS, GAME_ICON_PATTERN, GAME_ICONS } from "../data/icons.js";
import { WORLD_ICON_DRAWINGS } from "../data/world-icons.js";

// Small original drawings from src/data/world-icons.js.
export function WorldIcon({ name }) {
  return (
    <svg
      className={`world-icon icon-${name}`}
      viewBox="0 0 40 40"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.3"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      dangerouslySetInnerHTML={{ __html: WORLD_ICON_DRAWINGS[name] || WORLD_ICON_DRAWINGS.star }}
    />
  );
}

// One cell of the game icon atlas (assets/images/game-icons.webp).
export function GameIcon({ name }) {
  const index = Math.max(0, GAME_ICONS.indexOf(GAME_ICON_ALIASES[name] || name));
  const style = { "--icon-x": `${(index % 5) * 25}%`, "--icon-y": `${Math.floor(index / 5) * 25}%` };
  return <span className={`game-icon icon-${name}`} style={style} aria-hidden="true" />;
}

// HTML string versions, for the lesson content in src/data (it is trusted, bundled text).
export function gameIconHtml(name) {
  const index = Math.max(0, GAME_ICONS.indexOf(GAME_ICON_ALIASES[name] || name));
  return `<span class="game-icon icon-${name}" style="--icon-x:${(index % 5) * 25}%;--icon-y:${Math.floor(index / 5) * 25}%" aria-hidden="true"></span>`;
}
// Emoji markers in lesson content become atlas icons; tags and attributes stay as they are.
export function withGameIcons(markup) {
  return String(markup)
    .split(/(<[^>]+>)/g)
    .map((part, index) =>
      index % 2 ? part : part.replace(GAME_ICON_PATTERN, (glyph) => gameIconHtml(GAME_ICON_GLYPHS[glyph])),
    )
    .join("");
}

// Renders bundled lesson text that may contain entities, <br> or emoji markers.
// Never pass text typed by a person (such as a child's name) to this component.
export function Rich({ as: Tag = "span", html, ...props }) {
  return <Tag {...props} dangerouslySetInnerHTML={{ __html: withGameIcons(html ?? "") }} />;
}
