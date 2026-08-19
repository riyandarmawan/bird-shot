/**
 * Modul audio game.
 * Menggunakan Howler.js agar BGM dan efek suara bisa diputar dengan andal di browser.
 */

// Musik latar (loop terus selama game berjalan)
const bgm = new Howl({
  src: ["https://actions.google.com/sounds/v1/ambiences/arcade_room.ogg"],
  loop: true,
  volume: 0.2, // Volume rendah agar tidak mengalahkan efek tembakan
  html5: true, // Mode HTML5 membantu menghindari batasan audio pool
});

/** Memutar BGM jika belum sedang diputar */
export function playBGM() {
  if (!bgm.playing()) {
    bgm.play();
  }
}

// Efek suara tembakan senjata
const gunshotSound = new Howl({
  src: ["https://assets.mixkit.co/active_storage/sfx/2356/2356-preview.mp3"],
  volume: 1.0,
});

// Efek suara ketika burung terkena tembakan
const hitSound = new Howl({
  src: ["https://assets.mixkit.co/active_storage/sfx/2866/2866-preview.mp3"],
  volume: 0.6,
});

// Efek suara reload magasin
const reloadSound = new Howl({
  src: ["https://assets.mixkit.co/active_storage/sfx/3000/3000-preview.mp3"],
  volume: 0.7,
});

/**
 * Mengaktifkan AudioContext browser.
 * Browser memblokir audio sampai ada interaksi pengguna (klik/tombol),
 * jadi fungsi ini dipanggil saat pemain mulai berinteraksi.
 */
export function initAudio() {
  if (
    typeof Howler !== "undefined" &&
    Howler.ctx &&
    Howler.ctx.state === "suspended"
  ) {
    Howler.ctx.resume();
  }
}

/** Memutar suara tembakan */
export function playGunshotSound() {
  gunshotSound.play();
}

/** Memutar suara hit (burung kena) */
export function playHitSound() {
  hitSound.play();
}

/** Memutar suara reload */
export function playReloadSound() {
  reloadSound.play();
}
