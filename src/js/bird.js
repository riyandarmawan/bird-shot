import { images } from "./assets.js";

// Mengubah createDuck menjadi createBird
export function createBird(canvas, round) {
  // Batasi speedMultiplier agar tidak eksponensial.
  let speedMultiplier = Math.min(1 + (round - 1) * 0.1, 2.5);
  let birdsArray = [];

  // Batasi jumlah burung maksimal 3 saja per batch agar tidak kacau
  let spawnCount = Math.min(1 + Math.floor((round - 1) / 3), 3);

  for (let k = 0; k < spawnCount; k++) {
    let goingRight = Math.random() > 0.5;

    // Tentukan apakah burung muncul dari langit (atas) atau dari bawah layar (tanah/pohon)
    let isFromBottom = Math.random() < 0.35;

    let x, y, vx, vy;

    if (isFromBottom) {
      // Muncul dari area bawah layar (mengarah ke atas)
      x = Math.random() * (canvas.width - 200) + 100;
      y = canvas.height + 60;
      vx = (goingRight ? 1 : -1) * (Math.random() * 2 + 1.5) * speedMultiplier;
      vy = -(Math.random() * 2.5 + 2) * speedMultiplier; // Negatif agar bergerak ke atas!
    } else {
      // Muncul dari samping (di langit atas)
      x = goingRight ? -60 : canvas.width + 60;
      let minY = canvas.height * 0.05;
      let maxY = canvas.height * 0.35;
      y = Math.random() * (maxY - minY) + minY;
      vx = (goingRight ? 1 : -1) * (Math.random() * 3 + 2.5) * speedMultiplier;
      vy = (Math.random() * 0.4 - 0.2) * speedMultiplier;
    }

    birdsArray.push({
      x: x,
      y: y,
      vx: vx,
      vy: vy,
      radius: 40,
      state: "flying",
      fallTimer: 0,
      wingAnim: Math.random() * 10,
    });
  }

  return birdsArray;
}

// Mengubah drawDucks menjadi drawBirds
export function drawBirds(ctx, birds) {
  for (let bird of birds) {
    if (bird.state === "dead" || bird.state === "escaped") continue;

    if (bird.state === "hit" || bird.state === "falling") {
      bird.fallTimer++;
      bird.y += 7;
      bird.vx = 0;

      if (bird.y > ctx.canvas.height + 50) {
        bird.state = "dead";
      }
    }

    ctx.save();
    ctx.translate(bird.x, bird.y);

    let frameIndex = 0;

    if (bird.state === "hit" || bird.state === "falling") {
      if (bird.fallTimer < 10) {
        frameIndex = 6;
      } else {
        frameIndex = 7;
      }
      ctx.rotate(Math.PI / 2);
    } else {
      bird.wingAnim += 0.18;
      frameIndex = Math.floor(bird.wingAnim) % 8;

      if (bird.vx < 0) {
        ctx.scale(-1, 1);
      }
    }

    let currentBirdImage = images.birds[frameIndex] || images.birds[0];
    let size = bird.radius * 2;
    ctx.drawImage(currentBirdImage, -size / 2, -size / 2, size, size);

    ctx.restore();
  }
}
