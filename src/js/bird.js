import { images } from "./assets.js";

/**
 * Membuat batch burung baru untuk satu spawn.
 * Jumlah dan kecepatan burung meningkat seiring round, tapi tetap dibatasi
 * agar permainan tidak terlalu kacau.
 *
 * @param {HTMLCanvasElement} canvas - Canvas tempat burung akan terbang
 * @param {number} round - Nomor round saat ini (mempengaruhi kecepatan & jumlah)
 * @returns {Array} Daftar objek burung yang siap dimasukkan ke game
 */
export function createBird(canvas, round) {
  // Semakin tinggi round, semakin cepat burung. Maksimal 2.5x kecepatan awal.
  let speedMultiplier = Math.min(1 + (round - 1) * 0.1, 2.5);
  let birdsArray = [];

  // Setiap 3 round, jumlah burung per spawn bertambah 1. Maksimal 3 burung.
  let spawnCount = Math.min(1 + Math.floor((round - 1) / 3), 3);

  for (let k = 0; k < spawnCount; k++) {
    // Arah terbang acak: kanan atau kiri
    let goingRight = Math.random() > 0.5;

    // 35% peluang muncul dari bawah layar (seperti lepas landas dari tanah)
    let isFromBottom = Math.random() < 0.35;

    let x, y, vx, vy;

    if (isFromBottom) {
      // Muncul dari bawah canvas, lalu terbang ke atas
      x = Math.random() * (canvas.width - 200) + 100;
      y = canvas.height + 60;
      vx = (goingRight ? 1 : -1) * (Math.random() * 2 + 1.5) * speedMultiplier;
      vy = -(Math.random() * 2.5 + 2) * speedMultiplier; // Negatif = ke atas
    } else {
      // Muncul dari tepi kiri/kanan di area langit atas
      x = goingRight ? -60 : canvas.width + 60;
      let minY = canvas.height * 0.05;
      let maxY = canvas.height * 0.35;
      y = Math.random() * (maxY - minY) + minY;
      vx = (goingRight ? 1 : -1) * (Math.random() * 3 + 2.5) * speedMultiplier;
      vy = (Math.random() * 0.4 - 0.2) * speedMultiplier; // Sedikit naik/turun
    }

    // Objek burung: posisi, kecepatan, hitbox, dan status animasi
    birdsArray.push({
      x: x,
      y: y,
      vx: vx, // Kecepatan horizontal (pixel per frame)
      vy: vy, // Kecepatan vertikal (pixel per frame)
      radius: 40, // Radius hitbox untuk deteksi tembakan
      state: "flying", // flying | hit | falling | dead | escaped
      fallTimer: 0, // Penghitung frame saat burung jatuh setelah kena tembak
      wingAnim: Math.random() * 10, // Offset acak agar kepakan sayap tidak seragam
    });
  }

  return birdsArray;
}

/**
 * Menggambar semua burung di canvas dan memperbarui animasi jatuh.
 * Burung yang sudah "dead" atau "escaped" dilewati.
 *
 * @param {CanvasRenderingContext2D} ctx - Context 2D canvas
 * @param {Array} birds - Daftar burung yang sedang aktif di game
 */
export function drawBirds(ctx, birds) {
  for (let bird of birds) {
    // Jangan gambar burung yang sudah hilang dari layar
    if (bird.state === "dead" || bird.state === "escaped") continue;

    // Animasi jatuh: berhenti terbang, turun ke bawah, lalu dianggap mati
    if (bird.state === "hit" || bird.state === "falling") {
      bird.fallTimer++;
      bird.y += 7;
      bird.vx = 0; // Tidak bergerak ke samping saat jatuh

      // Jika sudah keluar bawah layar, tandai sebagai mati
      if (bird.y > ctx.canvas.height + 50) {
        bird.state = "dead";
      }
    }

    ctx.save();
    ctx.translate(bird.x, bird.y); // Pindahkan origin ke posisi burung

    let frameIndex = 0;

    if (bird.state === "hit" || bird.state === "falling") {
      // Frame 6-7 = sprite burung tertembak / jatuh
      if (bird.fallTimer < 10) {
        frameIndex = 6;
      } else {
        frameIndex = 7;
      }
      ctx.rotate(Math.PI / 2); // Putar 90 derajat agar terlihat jatuh
    } else {
      // Animasi kepakan sayap: cycle 8 frame sprite
      bird.wingAnim += 0.18;
      frameIndex = Math.floor(bird.wingAnim) % 8;

      // Mirror horizontal jika terbang ke kiri
      if (bird.vx < 0) {
        ctx.scale(-1, 1);
      }
    }

    let currentBirdImage = images.birds[frameIndex] || images.birds[0];
    let size = bird.radius * 2;
    ctx.drawImage(currentBirdImage, -size / 2, -size / 2, size, size);

    ctx.restore(); // Kembalikan transform canvas ke semula
  }
}
