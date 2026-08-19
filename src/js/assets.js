/**
 * Modul pemuat gambar (background, sprite burung, dan crosshair).
 * Game menunggu semua asset selesai dimuat sebelum masuk ke menu START.
 */

// Objek penampung semua gambar yang dipakai di game
export const images = {
  backgrounds: [new Image(), new Image(), new Image()], // 3 background bergantian
  birds: [
    new Image(), // frame 1 - kepakan sayap
    new Image(), // frame 2
    new Image(), // frame 3
    new Image(), // frame 4
    new Image(), // frame 5
    new Image(), // frame 6
    new Image(), // frame 7 - tertembak
    new Image(), // frame 8 - jatuh
  ],
  crosshair: new Image(), // Bidik senjata pemain
};

let assetsLoaded = 0; // Penghitung berapa asset yang sudah berhasil dimuat
// Total: 3 background + 8 frame burung + 1 crosshair
const totalAssets = 12;

/**
 * Memuat semua gambar game. Memanggil onAllLoaded() setelah semuanya siap.
 * @param {Function} onAllLoaded - Callback yang dijalankan saat loading selesai
 */
export function loadAssets(onAllLoaded) {
  // 1. Background dari folder src/img/background/
  images.backgrounds[0].src = "../src/img/background/1.jpg";
  images.backgrounds[1].src = "../src/img/background/2.jpg";
  images.backgrounds[2].src = "../src/img/background/3.jpg";

  // 2. Sprite animasi burung (1.png sampai 8.png)
  for (let i = 0; i < 8; i++) {
    images.birds[i].src = `../src/img/bird/${i + 1}.png`;
  }

  // 3. Gambar crosshair / bidikan
  images.crosshair.src = "../src/img/crosshair.svg";

  // Satukan semua gambar agar loading-nya bisa dipantau bersama
  const assetList = [...images.backgrounds, ...images.birds, images.crosshair];

  assetList.forEach((img) => {
    img.onload = () => {
      assetsLoaded++;
      // Baru lanjut ke menu jika SEMUA asset sudah ter-load
      if (assetsLoaded === totalAssets) {
        console.log("Semua asset Bird Shot berhasil dimuat!");
        if (onAllLoaded) onAllLoaded();
      }
    };
    img.onerror = () => {
      console.error(
        "Gagal memuat asset! Pastikan file asset ada di folder yang benar.",
      );
    };
  });
}
