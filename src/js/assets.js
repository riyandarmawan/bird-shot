export const images = {
  backgrounds: [new Image(), new Image(), new Image()], // 3 Background
  birds: [
    new Image(), // frame 1
    new Image(), // frame 2
    new Image(), // frame 3
    new Image(), // frame 4
    new Image(), // frame 5
    new Image(), // frame 6
    new Image(), // frame 7
    new Image(), // frame 8
  ],
  crosshair: new Image(),
};

let assetsLoaded = 0;
// Total asset: 3 background + 8 bird frames + 1 crosshair = 12 asset
const totalAssets = 12;

export function loadAssets(onAllLoaded) {
  // 1. Memuat Background dari folder src/img/background/
  images.backgrounds[0].src = "../src/img/background/1.jpg";
  images.backgrounds[1].src = "../src/img/background/2.jpg";
  images.backgrounds[2].src = "../src/img/background/3.jpg";

  // 2. Memuat Animasi Burung dari folder src/img/bird/ (1.png sampai 8.png)
  for (let i = 0; i < 8; i++) {
    images.birds[i].src = `../src/img/bird/${i + 1}.png`;
  }

  // 3. Memuat Crosshair lokal dari folder src/img/
  images.crosshair.src = "../src/img/crosshair.svg";

  // Gabungkan semua asset ke dalam satu daftar untuk dipantau loadingnya
  const assetList = [...images.backgrounds, ...images.birds, images.crosshair];

  assetList.forEach((img) => {
    img.onload = () => {
      assetsLoaded++;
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
