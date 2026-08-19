// Background Music (BGM) bertema chiptune/retro bebas copyright
const bgm = new Howl({
  src: ["https://opengameart.org/sites/default/files/bgm_menu_0.mp3"], // Contoh link publik siap pakai
  loop: true,
  volume: 0.3,
});

export function playBGM() {
  if (!bgm.playing()) {
    bgm.play();
  }
}

// Menggunakan asset external/online
const gunshotSound = new Howl({
  src: ["https://assets.mixkit.co/active_storage/sfx/2356/2356-preview.mp3"],
  volume: 1.0,
});

// Ganti nama suara agar sesuai dengan game Bird Shot
const hitSound = new Howl({
  src: ["https://assets.mixkit.co/active_storage/sfx/2866/2866-preview.mp3"],
  volume: 0.6,
});

const reloadSound = new Howl({
  src: ["https://assets.mixkit.co/active_storage/sfx/3000/3000-preview.mp3"],
  volume: 0.7,
});

export function initAudio() {
  if (
    typeof Howler !== "undefined" &&
    Howler.ctx &&
    Howler.ctx.state === "suspended"
  ) {
    Howler.ctx.resume();
  }
}

export function playGunshotSound() {
  gunshotSound.play();
}

// Fungsi diubah namanya menjadi playHitSound
export function playHitSound() {
  hitSound.play();
}

export function playReloadSound() {
  reloadSound.play();
}
