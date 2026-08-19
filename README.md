# Bird Shot

Game tembak burung retro arcade berbasis HTML5 Canvas, terinspirasi Duck Hunt dan game NES klasik.

Tembak burung yang terbang di layar sebelum waktu habis. Semakin tinggi round, semakin cepat dan banyak burunya. Bisa dimainkan dengan mouse, atau dengan ESP32 + MPU6050 sebagai pengontrol gerak.

## Fitur

- Mode arcade 60 detik dengan round yang semakin sulit
- Magasin 6 peluru dan reload otomatis
- Streak hit untuk bonus skor
- High score tersimpan di `localStorage`
- Background acak setiap sesi
- Kontrol opsional via ESP32 (sensor kemiringan + tombol tembak)

## Cara menjalankan

Karena game memakai ES Modules, buka lewat server HTTP (bukan `file://`).

```bash
# Contoh dengan Python
python -m http.server 8080
```

Lalu buka [http://localhost:8080](http://localhost:8080) di Chrome atau Edge.

Bisa juga memakai Live Server di VS Code / Cursor.

## Kontrol

### Menu

| Input | Aksi |
| --- | --- |
| Panah atas / bawah | Pilih menu |
| Enter | Konfirmasi |
| Klik tombol | PLAY / CREDITS / sambungkan ESP32 |

### Saat bermain

| Input | Aksi |
| --- | --- |
| Klik kiri | Tembak |
| Gerakkan mouse | Geser crosshair |
| ESP32 (opsional) | Aim dengan kemiringan, tembak dengan tombol fisik |

Klik di layar **Game Over** untuk main lagi.

## Skor

- Setiap hit: `round × 100` + bonus streak (`25` poin per hit beruntun)
- Meleset mereset streak
- Tembak 6 burung di round 1 untuk naik round; kuota naik seiring round
- Waktu habis = Game Over

## Struktur proyek

```
bird-shot/
├── index.html          # Halaman utama
├── src/
│   ├── css/style.css   # Layout fullscreen
│   ├── img/            # Background, sprite burung, crosshair
│   └── js/
│       ├── game.js     # Loop, input, HUD, state machine
│       ├── bird.js     # Spawn dan animasi burung
│       ├── assets.js   # Pemuat gambar
│       └── audio.js    # BGM dan efek suara
└── README.md
```

## Hardware ESP32 (opsional)

Tombol **SAMBUNGKAN ESP32** di menu memakai [Web Serial API](https://developer.mozilla.org/en-US/docs/Web/API/Web_Serial_API) (Chrome/Edge).

ESP32 diharapkan mengirim data serial **115200 baud** dengan format:

- `x,y` — nilai kemiringan MPU6050 untuk menggerakkan crosshair
- `SHOOT` — satu baris untuk menembak

Jika ESP32 sudah tersambung, tembakan mouse dinonaktifkan; tembak hanya dari tombol fisik.

## Teknologi

- HTML5 Canvas
- JavaScript (ES Modules)
- [Howler.js](https://howlerjs.com/) untuk audio
- Web Serial API untuk ESP32
