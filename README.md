# Formulir SKM KPU — Triwulan IV 2026

Website Survei Kepuasan Masyarakat untuk **GitHub Pages**, dengan penyimpanan melalui **Google Apps Script dan Google Sheets**. Instrumen mengikuti bahan SKM KPU yang diberikan pengelola: **16 nomor pertanyaan yang dipetakan ke 9 unsur**, dengan varian offline, online, dan hybrid. Teks serta pilihan jawaban berada di [`public/questionnaires.js`](public/questionnaires.js); identitas dan pengaturan deployment berada di [`public/config.js`](public/config.js).

## Status dan keputusan yang masih diperlukan

- Paket dibuka dalam **mode pratinjau**: jawaban tidak dikirim ke server dan tidak masuk ke rekap. Formulir sekarang meminta nama responden.
- Identitas sementara adalah **Unit Pelayanan KPU**. Nama satuan kerja belum ditetapkan.
- **Pratinjau website sudah terbit di [https://eci21.github.io/skm-kpu/](https://eci21.github.io/skm-kpu/)**. Build dan deployment GitHub Actions berhasil, dan halaman enam layanan sudah dibuka untuk verifikasi. Repository publik **[eci21/skm-kpu](https://github.com/eci21/skm-kpu)** menggunakan branch `main` dengan sumber Pages **GitHub Actions**.
- Backend tersedia di `backend/`, tetapi masih harus dipasang dan diterbitkan pada akun Google pengelola. **Pengiriman ke spreadsheet sungguhan belum diuji.**
- Metode per layanan di bawah merupakan **ASUMSI AWAL yang belum dikonfirmasi pengguna**. Penggabungan pasangan pertanyaan hybrid juga perlu disepakati sebelum mode aktif digunakan.

## 1. Enam layanan dan metode awal

| ID konfigurasi | Layanan | Metode awal — belum dikonfirmasi |
| --- | --- | --- |
| `ppid` | Informasi/PPID | Hybrid |
| `pendidikan-pemilih` | Pendidikan Pemilih | Offline |
| `kerja-sama` | Kerja Sama | Offline |
| `pengaduan` | Pengaduan Masyarakat | Offline |
| `data-pemilih` | Pemutakhiran Data Pemilih | Offline |
| `data-parpol` | Verifikasi dan Pemutakhiran Data Partai Politik | Offline |

Untuk PPID, responden memilih pengalaman layanan **offline**, **online**, atau **keduanya**. Pemilihan ini menentukan subbutir hybrid yang ditampilkan; pengisian melalui website tidak dengan sendirinya berarti layanan yang dinilai adalah online.

Instrumen hybrid memisahkan nomor **11a/11b, 12a/12b, dan 16a/16b**. Jika responden hanya menggunakan satu kanal, tampil **16 isian penilaian**. Jika menggunakan kedua kanal, tampil **19 isian**, tetap mewakili **16 nomor pokok**. Varian offline dan online masing-masing mempunyai 16 nomor.

Ketentuan pada surat pelaksanaan: target sedikitnya **15 responden untuk masing-masing layanan**, kecuali **Pengaduan Masyarakat yang tidak ditetapkan jumlah minimum**. Rekap dan pemantauan jumlah responden dilakukan **terpisah untuk keenam layanan**; jumlah gabungan tidak menggantikan target per layanan.

## 2. Data yang diisi responden

Alur terdiri dari identitas layanan dan profil, penilaian, lalu pemeriksaan jawaban sebelum pengiriman. Seluruh pertanyaan yang relevan memakai **empat pilihan asli instrumen** dengan nilai **1–4**. Tidak ada tambahan pilihan umum “Tidak dapat menilai”. Teks pilihan tidak diseragamkan antarpertanyaan: misalnya pilihan kesesuaian berbeda dari persetujuan, dan nomor 11b hybrid menggunakan pilihan kecepatan.

Profil berikut wajib diisi dengan kategori sesuai sumber:

| Profil | Kategori |
| --- | --- |
| Usia | <17; 17–25; 26–34; 35–44; 45–54; 55–65; >65 tahun |
| Jenis kelamin | Laki-laki; Perempuan |
| Pendidikan | Tidak sekolah; SD/Sederajat; SMP/Sederajat; SMA/Sederajat; D1/D2/D3; D4/S1; S2; S3 |
| Pekerjaan | ASN; TNI; POLRI; Swasta; Wirausaha; Ibu Rumah Tangga; Pelajar/Mahasiswa; Petani/Nelayan; Pekerja Lepas/Freelance; Pensiunan; Lainnya |
| Penyandang/pendamping penyandang disabilitas | Ya; Tidak |
| Jenis disabilitas, hanya jika menjawab Ya | Fisik; Intelektual; Mental; Sensorik |

Formulir meminta **nama responden**, tetapi tidak meminta NIK. Nama hanya disimpan pada spreadsheet privat pengelola, bukan pada website publik. Kritik dan saran dapat diisi tanpa menyertakan data pribadi. Profil disabilitas mencakup responden yang merupakan penyandang **atau pendamping**, sesuai bunyi sumber.

Tanggal menerima layanan harus berada pada **1 Oktober–31 Desember 2026**, dan tidak boleh melewati hari ini menurut **WITA (`Asia/Makassar`)**. Karena itu, batas akhir yang dapat dipilih adalah tanggal yang lebih awal antara hari ini dan 31 Desember 2026.

Subbutir hybrid dari kanal yang tidak digunakan disimpan kosong/`null` sebagai penanda **tidak relevan**. Ini bukan pilihan jawaban responden. Semua subbutir yang tampil tetap harus berisi nilai 1–4.

## 3. Pemetaan dan perhitungan

Pemetaan mengikuti sheet **Pengolahan Data OPP 16 Pertanya** pada `Template_Perhitungan_SKM_16.xlsx`, bukan rata-rata langsung seluruh 16 pertanyaan.

| Unsur | Nomor pertanyaan |
| --- | --- |
| U1 — Persyaratan | 1, 2 |
| U2 — Prosedur | 3, 4, 5 |
| U3 — Waktu | 6 |
| U4 — Biaya | 7, 8, 9 |
| U5 — Produk | 10 |
| U6 — Kompetensi | 11 |
| U7 — Perilaku | 12, 13, 14 |
| U8 — Aduan | 15 |
| U9 — Sarana dan prasarana | 16 |

Perhitungan dilakukan untuk **satu layanan dan satu ID survei**:

1. Bentuk 16 nilai pokok untuk setiap responden. Untuk offline/online, nilai ini sama dengan 16 jawaban.
2. Untuk hybrid, gunakan nilai subbutir kanal yang dipakai. Jika kedua kanal dipakai, hitung rata-rata pasangan a/b per responden untuk nomor 11, 12, dan 16.
3. Hitung rata-rata tiap nomor pokok di seluruh responden layanan tersebut.
4. Hitung rata-rata pertanyaan dalam masing-masing unsur sesuai tabel.
5. **IKM skala 4 = rata-rata sembilan nilai unsur**; **IKM konversi = IKM skala 4 × 25**. Setiap unsur memiliki bobot sama, tepat `1/9`.

**Keputusan implementasi hybrid:** langkah 2 (`hybridAggregation: "mean-relevant"`) **tidak dijelaskan secara eksplisit oleh workbook sumber**, yang hanya mempunyai kolom P1–P16. Metode rata-rata pasangan relevan per responden ini harus disepakati dengan pengelola sebelum dipakai sebagai perhitungan aktif. Jangan menghitung 19 subbutir sebagai 19 pertanyaan dengan bobot yang sama.

Kategori memakai **nilai skala 4 dengan presisi penuh**, mengikuti formula sumber. Jangan membulatkan nilai terlebih dahulu untuk menentukan kategori.

| Kondisi nilai skala 4, diperiksa berurutan | Mutu | Kinerja |
| --- | --- | --- |
| ≥3,5324 | A | Sangat baik |
| ≥3,0644 | B | Baik |
| ≥2,6 | C | Kurang baik |
| ≥1 | D | Tidak baik |

Pembulatan hanya untuk tampilan. Akibatnya, angka tampilan dekat batas kategori dapat terlihat sama walaupun kategori berdasarkan presisi penuh berbeda. Data kosong tidak diberi indeks nol atau kategori D.

Template juga memisahkan **SPKP** pada nomor 1, 2, 3, 4, 6, 7, 10, 11, 12, 15, 16 dan **SPAK** pada nomor 5, 8, 9, 13, 14. Masing-masing dihitung dari rata-rata nomor terkait ×25, tetap per layanan. Hasil ini membantu penyusunan laporan; cakupan responden dan pemenuhan target harus diperiksa sebelum penerbitan laporan resmi.

## 4. Sesuaikan identitas dan aktifkan penyimpanan

Edit `public/config.js` setelah nama satuan kerja, metode layanan, dan metode penggabungan hybrid dipastikan:

```js
institution: "Nama satuan kerja KPU",
surveyId: "skm-kpu-tw4-2026",
periodLabel: "Triwulan IV 2026",
periodStart: "2026-10-01",
periodEnd: "2026-12-31",
timeZone: "Asia/Makassar",
mode: "preview",
endpoint: "",
hybridAggregation: "mean-relevant",
```

Samakan ID survei, periode, ID enam layanan, serta metode layanan frontend dengan pengaturan backend. Jangan memasukkan kata sandi, token GitHub, token Google, atau ID spreadsheet ke file publik. URL deployment `/exec` memang dibutuhkan browser untuk mengirim dan bukan kunci rahasia.

Ikuti [`backend/README.md`](backend/README.md) untuk langkah rinci:

1. Buat spreadsheet milik pengelola, lalu buka **Ekstensi → Apps Script**.
2. Masukkan `backend/Code.gs` dan manifest yang disediakan. Jalankan `setup()` dan periksa Script properties, termasuk `SURVEY_ID`, `PERIOD_START`, `PERIOD_END`, dan `SERVICE_MODES`.
3. Terbitkan sebagai **Web app** yang dijalankan oleh pengelola. Akses responden anonim harus diperbolehkan kebijakan akun.
4. Pasang URL `/exec` pada `endpoint`. Ubah `mode` ke `"live"` untuk uji sambungan setelah konfigurasi dan metode perhitungan dipastikan.
5. Kirim data uji dari alamat Pages tanpa login akun pengelola. Cocokkan bukti penerimaan, satu baris jawaban, cabang hybrid, dan rekap layanan terkait. Hapus hanya baris uji sebelum mulai menerima respons masyarakat.

Google Sheets memiliki tab **Jawaban** yang ringkas (nama, layanan, profil, P1–P16, dan saran) serta tab **Rekap**. Kolom ID, bukti, cap waktu, dan kunci teknis berada pada tab **DataSistem** yang disembunyikan dari tampilan biasa; jangan menghapusnya karena diperlukan untuk pengiriman dan perhitungan. Google Sheets tidak perlu dibagikan secara publik. Pengelola membaca rekap langsung dari spreadsheet dan dapat mengunduhnya melalui **File → Download → Microsoft Excel (.xlsx)**. Website tidak menyediakan halaman admin publik untuk membaca jawaban.

Layar berhasil pada mode aktif hanya boleh muncul setelah server mengonfirmasi ID kiriman yang sesuai. Saat koneksi gagal, kirim ulang dari halaman yang sama agar ID dan isi kiriman tetap sama; jangan menutup halaman sebelum ada konfirmasi. Mode pratinjau menampilkan hasil simulasi, bukan bukti penyimpanan.

## 5. Deploy melalui GitHub

Repository tujuan adalah **[eci21/skm-kpu](https://github.com/eci21/skm-kpu)**, bersifat publik, dengan branch `main`. Pengaturan **Pages → Source: GitHub Actions** sudah tersimpan dan deployment berhasil. **Pratinjau aktif tersedia di [https://eci21.github.io/skm-kpu/](https://eci21.github.io/skm-kpu/)**. Formulir tetap dalam mode **pratinjau**: menyelesaikan simulasi tidak mengirim atau menyimpan jawaban, dan backend Google Apps Script belum diterbitkan. Repository berisi kode, bukan jawaban survei atau salinan surat unggahan pengguna.

### Dengan GitHub Actions

1. Unggah isi proyek ke branch `main`, termasuk `.github/workflows/deploy.yml`.
2. Pengaturan **Settings → Pages → Build and deployment → Source** sudah menggunakan **GitHub Actions**; pertahankan pilihan ini untuk workflow yang disediakan.
3. Buka **Actions**, pilih **Deploy formulir SKM ke GitHub Pages**, lalu jalankan workflow jika belum otomatis berjalan.
4. Workflow menjalankan tes, membangun folder `dist/`, dan menerbitkan file publik ke Pages.
5. Alamat deployment saat ini adalah **https://eci21.github.io/skm-kpu/**. Untuk perubahan berikutnya, periksa keberhasilan workflow sebelum menganggap versi baru sudah terbit.

Perubahan pada `main` menjalankan workflow kembali. Alamat aset relatif mendukung project Pages di dalam subfolder repository.

### Alternatif tanpa GitHub Actions

Unggah **isi** `public/` ke root repository, lalu pilih **Deploy from a branch**, branch `main`, folder `/ (root)` pada Pages. Jalur ini tidak menjalankan tes otomatis. Jangan menerbitkan backend, data responden, atau kredensial sebagai aset website.

## 6. Mengganti email atau akun kemudian hari

**Email berubah, akun GitHub tetap:** tambahkan dan verifikasi email baru di pengaturan **Emails**, lalu jadikan email utama. Kode formulir tidak bergantung pada alamat email pemilik.

**Pindah akun GitHub:** transfer repository melalui pengaturannya atau salin kode ke repository akun baru. Periksa dukungan Pages, konfigurasi Actions, lalu deploy kembali. Pengalihan repository tidak otomatis mengalihkan alamat situs GitHub Pages. Alamat bawaan project Pages mengikuti akun dan nama repository; gunakan domain sendiri jika memerlukan alamat tetap, lalu sesuaikan pengaturan domain/DNS saat migrasi.

**Pindah akun Google:** pemilik GitHub dan pemilik Google Sheets boleh berbeda. Pindah GitHub tidak mengharuskan pindah spreadsheet selama endpoint masih aktif. Jika akun Google diganti, kelola kepemilikan/penyalinan spreadsheet dan deployment Apps Script secara terpisah sesuai kebijakan akun; perbarui `endpoint` dan uji lagi. Mengganti endpoint tidak memindahkan data lama.

## Pengembangan dan batas verifikasi

Gunakan Node.js 22 atau lebih baru:

```sh
npm test
npm run build
```

Tidak perlu `npm install`: tidak ada dependensi npm eksternal. Untuk pratinjau, buka `public/index.html` di browser modern atau layani `dist/` lewat server lokal. Aset dan font tidak memerlukan CDN.

Tes lokal memeriksa validasi, pemetaan/perhitungan, pengiriman, serta idempotensi; tes server menggunakan tiruan layanan Google. Jumlah tes dan status kelulusan mengikuti hasil pemeriksaan terakhir. **Tes lokal tidak membuktikan izin akun, CORS, kuota, atau penulisan spreadsheet nyata.** Uji akhir harus dilakukan dari alamat Pages sampai baris tersimpan. Jangan mengganti pengiriman menjadi `no-cors` lalu menganggap respons yang tidak dapat dibaca sebagai sukses.

## Referensi teknis

Instrumen mengikuti kuesioner 16 nomor untuk metode offline, online, dan hybrid serta pemetaan sembilan unsur yang disediakan pengelola.

- [Pedoman SKM, PermenPANRB 14/2017](https://peraturan.bpk.go.id/Details/132600/permen-pan-rb-no-14-tahun-2017)
- [GitHub Pages dengan custom workflows](https://docs.github.com/en/pages/getting-started-with-github-pages/using-custom-workflows-with-github-pages)
- [Mengganti email utama GitHub](https://docs.github.com/en/account-and-profile/how-tos/email-preferences/changing-your-primary-email-address)
- [Transfer repository](https://docs.github.com/en/repositories/creating-and-managing-repositories/transferring-a-repository)
- [Google Apps Script Web apps](https://developers.google.com/apps-script/guides/web)
- [Google Apps Script Content Service](https://developers.google.com/apps-script/guides/content)

Dokumentasi proyek diperbarui pada 1 Desember 2026.
