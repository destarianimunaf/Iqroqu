import { TOPIC_META } from "./adventures.js";
import { CATEGORY_META } from "./categories.js";
import { IMG_CARD_IQRO } from "./images.js";
import { APP_DATA } from "./lessons.js";

// Latihan bebas tambahan. ID/indeks kartu Jilid 1–6 tidak diubah.
export const PRACTICE_LETTERS = [..."أبتثجحخدذرزسشصضطظعغفقكلمنوهي"];
export const PRACTICE_NAMES = [
  "Hamzah",
  "Ba",
  "Ta",
  "Tsa",
  "Jim",
  "Ha tenggorokan",
  "Kha",
  "Dal",
  "Dzal",
  "Ra",
  "Zai",
  "Sin",
  "Syin",
  "Shad",
  "Dhad",
  "Tha",
  "Zha",
  "Ain",
  "Ghain",
  "Fa",
  "Qaf",
  "Kaf",
  "Lam",
  "Mim",
  "Nun",
  "Wau",
  "Ha",
  "Ya",
];
export const PRACTICE_LATIN = [
  "",
  "B",
  "T",
  "TS",
  "J",
  "Ḥ",
  "KH",
  "D",
  "DZ",
  "R",
  "Z",
  "S",
  "SY",
  "SH",
  "DH",
  "TH",
  "ZH",
  "'",
  "GH",
  "F",
  "Q",
  "K",
  "L",
  "M",
  "N",
  "W",
  "H",
  "Y",
];
export const PRACTICE_VOWELS = [
  { id: "a", mark: "َ", name: "Fathah", color: "#ca8456" },
  { id: "i", mark: "ِ", name: "Kasrah", color: "#638faa" },
  { id: "u", mark: "ُ", name: "Dhammah", color: "#819a68" },
];
export const PRACTICE_SYLLABLES = PRACTICE_VOWELS.flatMap((vowel) =>
  PRACTICE_LETTERS.map((letter, index) => ({
    arab: (index === 0 && vowel.id === "i" ? "إ" : letter) + vowel.mark,
    latin: PRACTICE_LATIN[index] + vowel.id.toUpperCase(),
    ket: `${PRACTICE_NAMES[index]} ${vowel.name.toLowerCase()} · bunyi ${vowel.id}`,
    vowel: vowel.id,
    letter: index,
  })),
);
CATEGORY_META.latihan = {
  label: "Latihan Iqro",
  desc: "105 kartu huruf dan rangkaian terpisah",
  heroTitle: "Sedikit demi sedikit, makin lancar",
  heroDesc: "Huruf a, i, u dan rangkaian latihan bebas.",
  intro: "Dengar, tirukan, lalu coba lagi bersama guru.",
  quizMode: "audio",
  quizLabel: "Tebak Bunyi Huruf",
  quizDesc: "Dengarkan rekaman, pilih hurufnya.",
  matchDesc: "Pasangkan huruf dengan bunyinya.",
  badgeImg: IMG_CARD_IQRO,
};
TOPIC_META.latihan = {
  title: "Latihan Iqro",
  mode: "topic",
  scene: "library",
  icon: "pencil",
  color: "#648d85",
};
APP_DATA.latihan = {
  ...CATEGORY_META.latihan,
  modules: PRACTICE_VOWELS.flatMap((vowel) => {
    const kartu = PRACTICE_SYLLABLES.filter((card) => card.vowel === vowel.id);
    const shared = {
      warna: vowel.color,
      tujuan:
        "Latihan huruf terpisah dengan rekaman manusia. Baca satu-satu; bukan kata bersambung.",
    };
    return [
      {
        ...shared,
        id: `huruf-${vowel.id}`,
        judul: `${vowel.name} · ${vowel.id}`,
        deskripsi: `28 huruf · Bunyi ${vowel.id}`,
        kartu,
      },
      {
        ...shared,
        id: `rangkaian-${vowel.id}`,
        judul: `Rangkaian ${vowel.id}`,
        deskripsi: "7 rangkaian · Baca huruf satu-satu",
        kartu: Array.from({ length: 7 }, (_, i) => {
          const group = kartu.slice(i * 4, i * 4 + 4);
          return {
            arab: group.map((c) => c.arab).join(" "),
            latin: group.map((c) => c.latin).join(" – "),
            ket: "Baca empat huruf terpisah, bukan satu kata.",
          };
        }),
      },
    ];
  }),
};
