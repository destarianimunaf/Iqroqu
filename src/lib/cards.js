// Long prayers use their topic label in games, never a clipped transcription.
// The complete text and pronunciation remain on the lesson/verse reader.
export function learningLabel(card) {
  // Quran cards already have a concise surah/ayah reference. Their meaning
  // belongs in the reader, not on a small game tile.
  if (card.ayah) return card.latin;
  return card.arab.length > 35 || card.latin.length > 30
    ? card.ket.split(/[:.]/)[0]
    : card.latin;
}

export function pick(arr) {
  return arr[Math.floor(Math.random() * arr.length)];
}

export function shuffle(arr) {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

// Ambil pilihan pengecoh (distractor) yang "gayanya" mirip dengan jawaban benar —
// supaya huruf tunggal tidak tercampur dengan kartu latihan gabungan huruf (yang
// berisi " - "), sehingga pilihan ganda terlihat rapi dan setara.
export function gameCardIndices(cards) {
  const seen = new Set();
  return cards.flatMap((card, index) => {
    // A sound/text game cannot ask which of two identically worded ayahs it is.
    // Deduplicate only game pools; both ayahs remain in the complete reader.
    const key = card.arab.normalize("NFC");
    if (card.ayah && seen.has(key)) return [];
    if (card.ayah) seen.add(key);
    return [index];
  });
}

export function pickDistractors(kartuArr, correctIdx, count) {
  const target = kartuArr[correctIdx];
  const isDrill = target.latin.includes(" - ");
  const available = gameCardIndices(kartuArr).filter(
    (i) =>
      i !== correctIdx && (!target.ayah || kartuArr[i].arab !== target.arab),
  );
  let pool = available.filter(
    (i) => kartuArr[i].latin.includes(" - ") === isDrill,
  );
  if (pool.length < count) pool = available;
  return shuffle(pool).slice(0, count);
}

export function arabSizeClass(text) {
  const len = (text || "").length;
  if (len > 40) return "small extra-long";
  if (len > 16) return "medium long";
  return "";
}