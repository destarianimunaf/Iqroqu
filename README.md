# IqroQu

Game belajar Islam untuk anak: Iqro, Qur'an, tajwid, sholat, kisah nabi, bahasa
Arab, dan doa harian. Semua pelajaran dan delapan mini-game berjalan di browser,
tanpa akun, server aplikasi, framework, atau proses build.

## Menjalankan aplikasi

Butuh Node.js 22+. Dari folder utama proyek:

```sh
npm ci
npm run dev       # http://localhost:8790, langsung memuat ulang saat kode diubah
npm run build     # hasil produksi di dist/ (minify, tanpa source map)
npm run preview   # mencoba hasil dist/ di http://localhost:8790
```

Saat deploy, unggah isi `dist/`. Cloudflare Pages: build command `npm ci && npm run build`, output `dist`.

Di build produksi, klik kanan dan shortcut inspect (F12, Ctrl/Cmd+Shift+I/J/C, Ctrl/Cmd+U) dimatikan
lewat `src/lib/protect.js`. Ini hanya penghalang ringan: kode web tetap bisa dibuka orang yang niat,
jadi jangan simpan rahasia di kode. Data anak dijaga `firestore.rules`.

## Peta folder

```text
index.html                 Kerangka halaman; React dipasang di #app lewat src/main.jsx
public/                    assets/, manifest.webmanifest, dan sw.js (cache offline), disalin apa adanya ke dist/
package.json               Perintah npm: dev, build, preview, lint, format, test, app:sync
vite.config.js             Build Vite (dist/, tanpa source map) dan mesin pengenal ayat untuk app
capacitor.config.json      Konfigurasi aplikasi iOS/Android (Capacitor)
src/
  main.jsx                 Titik masuk React
  App.jsx                  Tabel SCREENS: nama layar → komponen di src/screens/
  app/                     store (render/refresh), aksi navigasi, aturan tombol Kembali, notif jawaban
  screens/                 Satu file per kelompok layar (World, Lesson, Games, Quran, Race, Family, ...)
  components/              Bagian tampilan yang dipakai ulang (Layout, Icons, EchoPanel, WelcomeDialog, ...)
  hooks/                   useAppVersion, useFeedback, useAudioNote
  lib/state.js             Progres, favorit, XP, streak, dan state permainan
  config/firebase-config.js  Satu-satunya tempat config Firebase (null = tanpa login)
  family/profiles.js       Profil anak, ganti pemain, gerbang orang tua
  family/cloud.js          Login Google orang tua dan sinkron Firestore
  learning.js              Usia, halaman pilihan, navigasi, dan skor tantangan
  audio.js                 Pemutaran contoh suara, fallback, dan musik latar
  effects.js               Bunyi tombol ringan dan pengaturan mute terpisah
  ui.js                    Ikon, komponen bersama, dan helper tampilan
  data/
    categories.js          Label, warna, dan pilihan game setiap kategori
    lessons.js             Semua isi pelajaran dan urutan kartu
    images.js              Jalur ilustrasi yang dipakai tampilan
    icons.js               Nama dan pemetaan atlas ikon ilustrasi
    world-icons.js         Ikon SVG ringan untuk dunia bergambar
    adventures.js          Tempat tujuan, jalur/topik, usia, dan variasi permainan
    quran.js               Enam surah utuh, arti Kemenag, dan sumber audio
    race.js                Teman lari dan pengaturan lintasan
  screens/
    menu.js                Pencapaian, favorit, dan ruang orang tua
    world.js               Peta dunia, jalur bertahap, topik, dan rumah main
    quran.js               Rak surah dan pembaca satu ayat per layar
    challenges.js          Ujian mini usia, balon bunyi, dan kata yang hilang
    race.js                Lari Bintang, lompatan, jeda, dan hasil lomba
    lessons.js             Kartu belajar dan motion lanjut kartu
    games.js               Menu game, lima mini-game, dan hasil permainan
    welcome.js             Intro promosi IqroQu
  styles/
    base.css               Gaya dasar komponen
    game.css               Tema taman bermain, responsif, dan animasi
    playful.css            Atlas ikon, bentuk tombol, dan perayaan Raqi
    world.css              Dunia ilustrasi satu layar dan layout tanpa scroll
    race.css               Lintasan dan sprite anak untuk Lari Bintang
    controls.css           Bentuk tombol pil dan pilihan membulat yang konsisten
    motion.css             Intro bergerak, perayaan, dan mode kurangi gerakan
    mobile.css             Layout HP tanpa tabrakan, tipografi, dan rotasi layar
assets/
  fonts/                   Fredoka lokal (~35 KB) dan lisensi OFL
  images/                  Ilustrasi yang sebelumnya tertanam di HTML
  audio/                   MP3, manifest.js, dan catatan sumber rekaman
scripts/
  check_mobile_layout.py   Regresi geometri HP, dock, dan pilihan tanpa tabrakan
  generate_arabic_audio.py  Membuat ulang contoh audio
  import_quran_lessons.py   Impor enam surah lengkap dan ayat Al-Husary
tests/
  audio.test.cjs           Audio, lanjut kartu, dan resume pelajaran
  effects.test.cjs         Bunyi tombol, mute, dan pembersihan node audio
  progress.test.cjs        Progres, XP, streak, timer, dan reset
  race.test.cjs            Lompatan, peringkat, jeda, dan hadiah tanpa duplikasi
  static.test.cjs          Jalur berkas tampilan dan aset
  helpers/load-app.cjs     Memuat skrip dengan urutan yang sama seperti browser
```

### Mulai mengubah dari mana?

| Yang ingin diubah | Berkas |
| --- | --- |
| Kata Arab, arti, dan contoh pelajaran | `src/data/lessons.js` |
| Judul dunia belajar dan warna kategori | `src/data/categories.js` |
| Peta dunia, usia, jalur, topik, dan pilihan game | `src/data/adventures.js` |
| Gambar Raqi atau ilustrasi kartu | `assets/images/` dan `src/data/images.js` |
| Intro saat pertama buka | `src/screens/welcome.js` |
| Tombol “Aku bisa!” dan perpindahan kartu | `src/screens/lessons.js` |
| Dunia desktop dan komponen layar | `src/styles/world.css` |
| Layout HP, ukuran tulisan, dan rotasi | `src/styles/mobile.css` |
| Ikon ilustrasi | `src/data/icons.js` dan `src/styles/playful.css` |
| Intro dan gerak/perayaan Raqi | `src/styles/motion.css` |
| Bentuk tombol dan pilihan | `src/styles/controls.css` |
| Kredit footer seluruh layar | `setScreen()` di `src/ui.js` |
| Suara dan penanganan gagal memutar | `src/audio.js` |
| Bunyi ketika tombol ditekan | `src/effects.js` |

Skrip memakai JavaScript biasa dan dimuat berurutan dengan `defer` di
`index.html`; `src/app.js` dijalankan paling akhir setelah data dan fungsi siap.
Tidak ada bundler atau dependensi runtime baru.

Bunyi tombol adalah nada lembut 75 ms dari Web Audio, bukan berkas yang diunduh.
Efek baru dibuat setelah ketukan atau aktivasi keyboard, memakai AudioContext
musik yang sama, dan node-nya dilepas setelah selesai. Di ruang orang tua,
**Musik** dan **Tombol** bisa dimatikan terpisah; rekaman pelajaran tidak ikut mati.
Pada HP, Raqi mendapat area sendiri di samping sapaan dan pilihan memakai grid
yang tidak bertumpuk. Daftar di HP pendek menampilkan satu pilihan per halaman
agar tulisan tetap besar, tanpa membuat dokumen bisa digulir ke bawah.

**Jangan mengganti ID modul atau menyisipkan kartu di tengah modul lama.**
Progres menyimpan ID modul dan indeks kartu. Tambahkan modul baru untuk materi
tambahan agar progres pengguna lama tidak bergeser.

## Menambah layar baru

1. Buat komponen React di `src/screens/`, misalnya `export function NamaLayar() { ... }`, dan bungkus isinya dengan `<Screen>` dari `src/components/Layout.jsx`.
2. Daftarkan di tabel `SCREENS` (`src/App.jsx`) dan tulis layar tujuan tombol Kembali di `src/app/views.js`.
3. Buka layar dengan `goTo("nama-layar")`. Setelah mengubah `state`, panggil `render()` (ganti layar) atau `refresh()` (gambar ulang tanpa menghentikan audio/timer) dari `src/app/store.js`.

## Web, iOS, dan Android

Kode yang sama dipakai untuk ketiganya. `npm ci && npm run build` membangun aplikasi dengan Vite ke `dist/`, ditambah mesin pengenal ayat (`@huggingface/transformers` 4.3.2, Apache-2.0, dan ONNX Runtime Web, MIT) dari `node_modules` ke `dist/vendor/transformers/`. Versi web memuat versi yang sama dari jsDelivr. Untuk memperbarui, ganti versi di `package.json` dan `RECITER_CDN` di `src/voice/recitation.js` bersamaan.

| Target | Cara |
| --- | --- |
| Web | Cloudflare Pages menayangkan root repo. `manifest.webmanifest` + `sw.js` membuat IqroQu bisa dipasang ke layar utama dan tetap jalan offline untuk halaman yang pernah dibuka. |
| iOS / Android | Pakai [Capacitor](https://capacitorjs.com) 8 (butuh Node 22+; Capacitor 9 butuh Node 24): `npm i -D @capacitor/cli@8 && npm i @capacitor/core@8 @capacitor/ios@8 @capacitor/android@8`, lalu `npx cap add ios` / `npx cap add android`, dan `npm run app:sync` setiap kali kode berubah. iOS perlu Mac dengan Xcode. |

Catatan untuk aplikasi toko:
- Tambahkan `NSMicrophoneUsageDescription` di `ios/App/App/Info.plist` (contoh: "IqroQu merekam suara anak untuk latihan membaca; rekaman tidak dikirim") dan izin `RECORD_AUDIO` serta `MODIFY_AUDIO_SETTINGS` di `AndroidManifest.xml` (tanpa keduanya Capacitor menolak akses mikrofon).
- Semua kode berjalan dari dalam aplikasi; tidak ada skrip yang diunduh saat aplikasi berjalan (aturan App Store 2.5.2). Hanya bobot model pengenal ayat (~40 MB, data) yang diunduh sekali dari Hugging Face.
- Aplikasi anak: ikuti kategori Kids (Apple) dan Families (Google), tanpa iklan pihak ketiga dan dengan kebijakan privasi.

## Progres pemain

## Dunia satu layar

Beranda adalah dunia ilustrasi orisinal dengan lima tempat: **Jejak Iqro**,
**Taman Qur’an**, **Pohon Cerita**, **Rumah Main**, dan **Pulau Tantangan**.
Iqro/tajwid memakai jalur bertahap; kisah nabi dan kosakata boleh dibuka bebas;
sholat/doa menggabungkan topik dengan latihan. Tidak semuanya diubah menjadi stage.
Daftar panjang memakai tombol halaman. Lembar latihan juga hanya menampilkan
satu soal setiap layar. Dokumen tidak membutuhkan scroll vertikal.
Layar pendek memakai susunan mendatar yang lebih ringkas. Dock disembunyikan
saat bermain di layar pendek; tombol **Kembali** tetap tersedia. Pilihan doa
panjang memakai nama topik, dan kartu memori memberi potongan bacaan bertanda
elipsis, bukan teks lengkap yang terpotong oleh kotak. Bacaan serta audio lengkap
tetap tersedia di pelajaran dan pembaca ayat.

### Lari Bintang

Pilih Adam, Zahra, atau Alya, lalu berlomba dengan dua teman virtual. Tap lintasan,
tombol **Lompat**, atau Spasi untuk melewati empat pagar dan mengumpulkan huruf.
Huruf yang terkumpul dibacakan memakai audio Iqro yang sudah ada dan bisa didengar
lagi di hasil lomba. Pagar yang terlewat hanya memperlambat, tidak mengakhiri game.
Ada jeda manual, dan pindah tab menjeda otomatis. Tombol Kembali menghentikan timer.

Raqi tetap memakai berkas maskot asli, `assets/images/mascot.webp`. Tiga anak adalah
ilustrasi orisinal dalam satu sprite WebP sekitar 135 KB, bukan pengganti Raqi atau
karakter dari game lain. Gerak memakai dua frame CSS dan satu timer 100 ms; tidak
ada video, canvas, pustaka game, atau permintaan API baru. Mode kurangi gerakan
mematikan animasi sprite. XP hanya diberikan untuk peningkatan huruf yang berhasil
dikumpulkan; permainan tidak membuka tahap atau mengubah progres kartu belajar.

Ujian mini usia **3–5**, **6–8**, dan **9–12** mencampur kategori dan bentuk soal.
Usia hanya rekomendasi, dapat diganti di **Ruang orang tua**. Hasil disimpan lokal;
XP tantangan hanya bertambah ketika skor terbaik meningkat. Membuka topik atau
mendengarkan audio tidak menandai pelajaran selesai. Lima game lama ditambah
**Balon Bunyi** dan **Kata yang Hilang**, dengan feedback yang sama.

Taman Qur’an berisi Al-Fatihah serta Ad-Duha sampai An-Nas secara utuh
(**23 surah, 164 ayat**). Enam surah sebelumnya tetap di posisi yang sama.
Satu ayat ditampilkan setiap layar beserta
arti Kemenag RI dan rekaman Al-Husary. **Coba hafalan** menyembunyikan teks.
Pada layar pendek, **Arti** membuka terjemahan per halaman agar ayat tetap
utuh dan tulisan tidak dipaksa mengecil atau terpotong.
**Aku hafal** menandai progres secara eksplisit. Ini bukan mushaf 30 juz penuh.
Untuk mengimpor ulang, jalankan `python3 scripts/import_quran_lessons.py`.
Teks sumber tidak dipotong; file audio yang sudah ada dipakai ulang. Setiap
rekaman menyimpan referensi ayat, URL sumber, dan SHA-256 di `src/data/quran.js`.

Ilustrasi dunia dan Raqi baru memakai WebP (bersama-sama sekitar 252 KB).
Tidak ada framework, video, canvas loop, runtime API, atau dependensi baru.

### Latihan Iqro dan permainan tambahan

**Pohon Cerita → Latihan Iqro** berisi enam topik bebas: 28 huruf fathah,
kasrah, dan dhammah, ditambah tujuh rangkaian per harakat (**105 kartu**).
Rangkaian adalah empat huruf **terpisah**, bukan kata bersambung atau ayat.
Audio memakai rekaman manusia CC0 yang sama; setiap suku kata diputar berurutan.
Data ini ada di `src/data/practice.js`, terpisah dari Jilid 1–6 sehingga ID dan
urutan kartu/progres lama tetap utuh. Saat mengubah matriks huruf, samakan bagian
latihan pada `scripts/generate_arabic_audio.py`, lalu regenerasi manifest audio.

**Rumah Main** kini memiliki 11 variasi. Tiga tambahan khusus huruf tersedia
langsung tanpa memilih modul: **Lampu Harakat** (bunyi a/i/u),
**Kunang-Kunang** (cari harakat berbeda), dan **Jejak Ingatan** (ingat tiga
huruf lalu susun dari kanan ke kiri). Jejak Ingatan dibuka pelan-pelan melalui
tombol, bukan batas waktu; koreksi boleh diulang. XP hanya bertambah saat
memperbaiki skor terbaik, dan tidak menandai pelajaran atau membuka jalur.
Implementasi ada di `src/screens/playlab.js` dan `src/styles/playlab.css`;
tidak ada timer/loop animasi baru. Ketiganya tetap memakai feedback Raqi,
rekaman huruf, serta aturan game tanpa zoom.

### Video promosi

Sumber video sosial portrait **9:16** (bukan 16:9 landscape) tersedia di
[`marketing/`](marketing/README.md): ekspor 24 detik, 1080×1920, musik original
yang disintesis lokal, Raqi asli, dan ilustrasi anak. Renderer terpisah dari
aplikasi; aplikasi tidak mengunduh video atau memuat dependensi render.

## Akun keluarga

Anak tidak punya akun. Orang tua masuk dengan Google, lalu membuat profil anak
yang hanya berisi nama panggilan, kelompok usia, dan avatar. Alurnya:

1. Pertama kali dibuka: layar `family-start` (masuk Google atau coba tanpa akun).
2. Lebih dari satu anak: tiap kali aplikasi dibuka, layar `profiles` menanyakan siapa yang main.
3. Dunia menyapa anak aktif: "Selamat datang, <nama>!".
4. Ruang orang tua (`parent`), tambah anak, dan login Google selalu lewat
   gerbang orang tua (soal perkalian), berlaku 10 menit.

Progres anak aktif tetap di kunci localStorage lama (lihat `CHILD_KEYS` di
`src/family/profiles.js`). Saat ganti anak, kunci itu disalin ke profilnya dan
diganti dengan milik anak berikutnya. Anak pertama mewarisi progres yang sudah
ada di perangkat.

### Menyambungkan Firebase

1. Isi `FIREBASE_CONFIG` di `src/config/firebase-config.js` dengan config web app dari
   Firebase console. Nilainya bukan rahasia.
2. Aktifkan Google di Authentication → Sign-in method, lalu tambahkan
   `iqroqu.pages.dev` di Authentication → Settings → Authorized domains.
3. Pasang aturan `firestore.rules` (Firestore → Rules). Tiap akun hanya bisa
   membaca dan menulis dokumen `families/{uid}` miliknya.

Selama config masih `null`, tombol Google tidak muncul dan profil hanya ada di
perangkat. Untuk aplikasi iOS/Android, login Google perlu plugin native
Capacitor dan iOS juga perlu Sign in with Apple; itu belum dikerjakan.

Kebijakan privasi ada di `privacy.html` dan masih berstatus draf.

## Penyimpanan progres

Progres, favorit, XP, musik, dan streak tersimpan di localStorage perangkat.
Semua kunci penyimpanan lama tetap dipakai. Setiap 100 XP menaikkan level;
misi harian menghitung 20 XP pada hari kalender yang sama. Reset di Pengaturan
juga menghapus progres misi harian.

## Motion

Intro promosi tanpa suara muncul sekali per versi/tab, bisa dilewati atau diputar
ulang lewat tombol **Intro** di beranda. Ilustrasi mengambang dan Raqi memakai
aset lokal serta CSS, bukan unduhan video. Huruf antarmuka memakai **Fredoka**
berlisensi OFL yang disimpan lokal; tulisan Arab tetap memakai **Amiri**.
Pengaturan perangkat “kurangi
gerakan” menonaktifkan animasi tanpa menyembunyikan isinya.

**Aku bisa!** menyimpan kartu lalu otomatis berpindah dengan sapuan seperti air
dan slide. Kartu terakhir membuka menu game. Ketukan cepat tidak melompati
kartu; keluar dari pelajaran membatalkan perpindahan yang masih menunggu.
Saat “kurangi gerakan” aktif, kartu langsung berlanjut tanpa animasi.
Suara kartu berikutnya diputar otomatis setelah kartu baru tampil. Pemutar
diaktifkan saat ketukan **Aku bisa!**, sehingga animasi tidak menghilangkan
izin suara; bila perangkat masih memblokirnya, tombol dengarkan tetap tersedia.

Raqi bergerak memakai gambar yang sudah dimuat dan CSS `transform`, tanpa
video, library animasi, atau loop JavaScript per frame. Popup **Hebat! Kamu
bisa!** tampil sekitar satu detik sebelum kartu mengalir ke langkah berikutnya. Hasil
game juga menampilkan perayaan Raqi dan tombol **Lanjut petualangan** untuk
membuka materi yang belum selesai, tanpa melewati kunci modul.

Dock ringkas berada di bawah pada HP dan desktop. Area konten menyisakan ruang
dock, safe area, dan footer agar tidak menutupi tombol. Tombol **Kembali** tetap tersedia.

Selama pelajaran dan permainan, pinch/double-tap serta pintasan zoom browser
dinonaktifkan agar ketukan bermain tidak memperbesar layar. Zoom kembali normal
saat keluar ke peta atau menu utama. Semua game memakai notifikasi Raqi, gerak benar/salah, dan ikon ilustrasi yang
sama. Lembar latihan menampilkan koreksi setelah **Periksa Jawaban** ditekan;
jawaban tidak dibocorkan saat memilih. Semua motion ini mengikuti “kurangi gerakan”.
Di **Cocok Kartu**, pasangan yang belum cocok tetap terbuka sampai tombol
**Coba pasangan lain** ditekan, supaya doa panjang bisa dibaca tanpa dikejar waktu.
Bacaan panjang memakai tiga pasang kartu yang lebih besar. Pasangan benar tetap tersimpan otomatis.

## Pelafalan dan audio

Bahasa Arab memiliki sembilan unit, termasuk 48 kata tambahan tentang hewan,
makanan, tubuh, dan alam. ID serta posisi kartu unit lama tetap sama.

Ayat lengkap (27 ayat) memakai rekaman **Mahmoud Khalil Al-Husary** dari API
**Al Quran Cloud**. Lima doa yang teksnya cocok memakai rekaman **Muhammad Jumah**
dari API **OpenDua / Hisn al-Muslim**, berlisensi CC BY 4.0. Rekaman disimpan utuh
di situs sendiri agar pemutaran normal tidak bergantung API pihak ketiga.
Ayat pembuka surat yang diawali basmalah diberi keterangan di layar.

Sepuluh doa lain belum memiliki rekaman dengan redaksi persis sama di sumber
tersebut; bersama kosakata, contoh itu masih memakai suara sintetis Arab Saudi
Microsoft `ar-SA-HamedNeural`, berlabel **Bukan acuan tajwid**. Redaksi pelajaran
tidak diubah diam-diam agar menyerupai rekaman lain. Huruf berharakat memakai rekaman manusia dari
**Marked Hijaiyah Letters' Pronunciation Dataset** berlisensi CC0. Latihan
beberapa huruf memutar suku kata berurutan, bukan mengeja nama huruf.
**Pelan-pelan** memperlambat suara tanpa mengubah nadanya.

Kartu pertama, **Sebelumnya**, **Selanjutnya**, dan **Aku bisa!** otomatis memutar
suara. Kuis dengar memutar soal pertama langsung saat tombol game disentuh, bukan
dari timer. Pemutar memakai ulang satu elemen audio; intro dan jawaban kuis
mengaktifkannya lewat ketukan. Bila browser memblokir autoplay, tombol tetap
**Aktifkan suara** muncul—izin browser tidak bisa dilewati tanpa ketukan.

Rekaman manusia mencoba ulang lokal lalu URL penyedia saat koneksi gagal; tidak
diganti diam-diam dengan TTS. Contoh sintetis tetap bisa memakai suara perangkat
sebagai cadangan. Pindah layar atau contoh baru menghentikan audio lama.
File diambil sesuai kebutuhan dari situs yang sama, tanpa API key atau layanan
TTS saat bermain. Musik latar bersifat opsional.
Doa panjang memakai batas waktu sesuai durasi, bukan diputus setelah sepuluh
detik. `assets/audio/unlock.wav` hanya 50 ms audio hening untuk aktivasi pemutar,
bukan rekaman pelajaran.

Potongan ayat yang belum memiliki rekaman utuh cocok, tajwid dan materi lain
yang belum tercakup masih memakai suara perangkat, bukan acuan tajwid.
Audio ini bukan pengganti bimbingan guru untuk makhraj/tajwid. Sumber, lisensi,
dan keterbatasan pelafalan dijelaskan di [catatan sumber audio](assets/audio/SOURCES.md).

### Membuat ulang contoh audio

MP3 yang sudah tersedia tidak perlu dibuat ulang untuk menjalankan aplikasi.
Untuk regenerasi, pasang `edge-tts==7.2.3` dan `ffmpeg`, lalu jalankan:

```sh
python3 scripts/generate_arabic_audio.py
```

Skrip membaca `src/data/lessons.js` dan menulis `assets/audio/manifest.js`.
MP3 yang sudah ada dipakai ulang; hapus satu MP3 jika ingin membuat ulang
contoh tersebut. Jangan mengedit manifest hasil generator secara manual.

Untuk mengimpor ulang rekaman manusia dari API (Python 3, tanpa dependensi):

```sh
python3 scripts/import_recitations.py
```

Hasilnya adalah `assets/audio/recordings.js` dan MP3 `husary-*` / `opendua-*`.
Manifest terpisah ini tidak tertimpa generator suara sintetis. Impor tidak
memotong ayat, menggabung kata, atau mengganti doa dengan redaksi berbeda.

## Pemeriksaan

Dengan Node.js:

```sh
npm run lint
npm test          # Vitest + jsdom
```

Mencakup ketersediaan aset, audio tanpa suara Arab perangkat, urutan suku kata,
pemutaran pelan, retry/fallback, interupsi navigasi, lanjut kartu, resume,
localStorage, XP, streak, unlock modul, reset, bunyi tombol, dan mute terpisah.

Untuk pemeriksaan geometri berbagai ukuran layar (server lokal tetap berjalan):

```sh
python3 -m pip install playwright
python3 -m playwright install chromium
python3 scripts/check_mobile_layout.py
```

Playwright hanya alat pemeriksaan, tidak dikirim ke aplikasi. Opsi `--url`
mengarahkan pemeriksaan ke hasil deploy dan `--cdp` memakai browser yang sudah
berjalan. Pemeriksaan mencakup ponsel pendek sampai 320×460, semua kelompok
ujian, serta jalur belajar. Kontrol tertutup, panel terpotong, dock keluar layar,
tabrakan tujuan/Raqi, pergeseran saat hover, dan tulisan utama terlalu kecil
dianggap gagal; ini bukan penilaian kualitas ilustrasi.

## Ilustrasi dan font

Taman bermain dan ikon adalah ilustrasi yang dibuat untuk IqroQu, bukan salinan
referensi. Semua kontrol memakai satu atlas WebP 25 ikon di
`assets/images/game-icons.webp` (sekitar 157 KB, dimuat sekali dan dipakai ulang),
bukan emoji sistem. Pemetaan nama ikon dan penanda pada teks lama tersedia di
`src/data/icons.js`; atribut aksesibilitas dan tulisan Arab tidak diubah.
Footer seluruh layar memakai kredit **destalabs**.

Google Fonts opsional; font sistem dipakai saat jaringan tidak tersedia.
Subset lokal Noto Color Emoji (`IqroQu Symbols`) dipertahankan sebagai fallback
untuk simbol di luar atlas. Lisensi SIL Open Font License tersedia di
`assets/Noto-Emoji-LICENSE.txt`.

## Alur belajar dan Tirukan Raqi

Alur utama setiap topik: **Dengar → Tirukan → Main → Ujian usia**. Kartu belajar dan ayat memutar contoh, tombol **Tirukan** merekam anak, lalu kartu terakhir membuka Rumah Main dan Ujian usia.

- `src/voice/recitation.js` menilai **ayat**: model pengenal bacaan Quran `Sharjeelbaig/whisper-tiny-ar-quran-onnx` (Whisper tiny dari Tarteel, Apache-2.0, ±40 MB, diunduh sekali lalu disimpan browser) mengubah suara anak menjadi teks Arab di perangkat, lalu `matchRecitation()` mencocokkan per kata dengan teks ayat tanpa memedulikan harakat. Basmalah di awal surah boleh dibaca atau tidak. Kata yang belum terdengar ditandai jingga.
- `src/voice/analysis.js` menilai **suku kata Iqro**: membandingkan suara anak dengan rekaman contoh (MFCC + DTW + panjang bacaan), juga dipakai untuk mendeteksi rekaman diam. Hasil keduanya `benar`, `hampir` (sedikit lagi benar), `ulang`, atau `diam` (tidak terdengar suara).
- `src/voice/recorder.js` membuka mikrofon, merekam, dan menyimpan hanya tingkat terbaik per kartu (`iqroqu-voice-v1`) serta izin orang tua (`iqroqu-voice-consent-v1`). Audio anak tidak dikirim dan tidak disimpan.
- `src/voice/echo.js` berisi panel Tirukan dan permainan **Gema Raqi** (lima bunyi, stiker scrapbook).
- `src/styles/scrapbook.css` membuat sampul surah terbuka dan lembar ayat berganti; mati otomatis saat "kurangi gerakan" aktif.

Penilaian ini perkiraan latihan, bukan penilaian makhraj atau tajwid. Uji ayat: 84 rekaman Alafasy, Abdul Basit, dan Minshawi untuk 28 ayat semuanya `benar`; dicocokkan dengan ayat lain, tidak ada yang `benar`; separuh ayat menjadi `hampir`. Ambang `VOICE_LIMITS` dikalibrasi dengan `node scripts/calibrate_voice_check.cjs` (butuh ffmpeg) memakai rekaman bawaan yang diubah nada, kecepatan, dan derau; perlu dikalibrasi ulang dengan rekaman anak sungguhan.
