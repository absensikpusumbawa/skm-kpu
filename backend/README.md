# Backend SKM KPU — 16 pertanyaan, 9 unsur, 6 layanan

Backend ini menerima jawaban dari website GitHub Pages dan menyimpannya pada Google Sheets milik pengelola. Instrumen mengikuti tiga kuesioner offline/online/hybrid dan **Template_Perhitungan_SKM_16.xlsx** yang diberikan pengguna. Periode awal adalah **SKM Triwulan IV Tahun 2026**, tanggal layanan 1 Oktober–31 Desember 2026, dengan batas tambahan tidak melewati hari ini menurut WITA.

**Status paket:** kode dan rumus telah diuji lokal. Akun Google, deployment Web app, izin anonim, sambungan lintas origin/CORS, serta penulisan spreadsheet nyata belum diuji. Mode pratinjau website tidak mengirim data. Sebelum membuka pengisian, pengelola perlu memastikan satuan kerja, mode lima layanan non-PPID, dan keputusan penggabungan subpertanyaan PPID di bawah.

## 1. Siapkan spreadsheet versi 2

1. Buat **Google Sheets baru dan khusus untuk survei ini**. Batasi akses kepada pengelola yang membutuhkan; jangan membuka spreadsheet jawaban kepada semua orang yang memiliki tautan.
2. Dari spreadsheet, buka **Extensions / Ekstensi → Apps Script**. Ganti isi `Code.gs` dengan file `backend/Code.gs`.
3. Pada **Project Settings**, aktifkan **Show “appsscript.json” manifest file in editor**. Ganti manifest dengan `backend/appsscript.json`.
4. Pilih fungsi `setup`, kemudian klik **Run / Jalankan** dan selesaikan otorisasi menggunakan akun pengelola.
5. Fungsi setup memeriksa tab **DataSistem** dengan **43 kolom** (termasuk nama di AQ) dan tab **Rekap** dengan blok terpisah untuk keenam layanan. Tab **Jawaban** adalah tampilan ringkas; DataSistem disembunyikan untuk mengurangi kolom teknis yang terlihat. Zona waktu spreadsheet disetel ke **Asia/Makassar**.
6. Periksa **Project Settings → Script properties**. Setup akan mengisi pengaturan berikut.

| Properti | Nilai awal | Kegunaan |
| --- | --- | --- |
| `SPREADSHEET_ID` | ID spreadsheet tempat script dibuat | Penyimpanan jawaban; berisi ID saja, bukan URL lengkap. |
| `SURVEY_ID` | `skm-kpu-tw4-2026` | Harus sama dengan `surveyId` pada website. |
| `PERIOD_START` | `2026-10-01` | Batas awal tanggal layanan, inklusif. |
| `PERIOD_END` | `2026-12-31` | Batas akhir tanggal layanan, inklusif. |
| `SERVICE_MODES` | JSON di bawah | Mode instrumen keenam layanan; samakan dengan `services` pada website. |

```json
{
  "ppid": "hybrid",
  "pendidikan-pemilih": "offline",
  "kerja-sama": "offline",
  "pengaduan": "offline",
  "data-pemilih": "offline",
  "data-parpol": "offline"
}
```

**PPID selalu hybrid.** Lima layanan lain memakai offline sebagai pengaturan awal; administrator dapat mengubah masing-masing menjadi `online` apabila sesuai layanan sebenarnya. Backend menolak `hybrid` untuk lima layanan tersebut. Ubah konfigurasi website dan `SERVICE_MODES` secara konsisten sebelum membuka survei.

Jangan menggunakan tabel versi 1 yang hanya memiliki sembilan pertanyaan. Setup versi 2 menolak struktur header yang berbeda dan tidak memigrasikan atau menimpa jawaban lama. Gunakan spreadsheet baru, atau arsipkan tab lama lalu periksa kembali properti proyek secara sadar. Properti `SERVICE_IDS` dari contoh versi 1 tidak digunakan pada versi 2.

## 2. Terbitkan dan sambungkan website

1. Di editor Apps Script, klik **Deploy → New deployment**, pilih **Web app**.
2. Isi deskripsi, misalnya `SKM KPU TW IV 2026 — v2`.
3. Pada **Execute as**, pilih akun pengelola (**Me**), agar responden tidak memerlukan akses ke spreadsheet.
4. Pada **Who has access**, pilih **Anyone** apabila tersedia dan diizinkan kebijakan akun. Jika organisasi membatasi akses anonim, minta dukungan administrator atau gunakan backend yang sesuai; jangan mengubah kebijakan organisasi tanpa otorisasi.
5. Klik **Deploy** dan salin URL yang berakhiran `/exec`. URL `/dev` ditujukan untuk pengujian oleh editor dan tidak dipakai sebagai endpoint publik.
6. Pasang URL itu pada `endpoint` di `public/config.js`. Samakan ID survei, periode, zona waktu, dan mode layanan. Aktifkan mode pengiriman sesudah keputusan metode dan sambungan telah diperiksa.
7. Jika kode Apps Script diubah, lakukan **Deploy → Manage deployments → Edit → New version → Deploy**. Menyimpan kode di editor saja tidak memperbarui versi `/exec` yang sudah diterbitkan.

URL endpoint harus tersedia di browser agar formulir dapat mengirim; URL tersebut bukan kata sandi. Jangan menyimpan token GitHub, OAuth token, atau kredensial Google dalam repositori. Endpoint publik hanya menerima kiriman dan mengembalikan bukti penerimaan; tidak tersedia endpoint pembacaan jawaban maupun dashboard publik.

## 3. Enam layanan dan aturan kanal

| ID layanan | Label sumber | Mode awal | Kanal jawaban yang diterima | Target kelengkapan |
| --- | --- | --- | --- | --- |
| `ppid` | Layanan Informasi/PPID | hybrid | `offline`, `online`, atau `hybrid` sesuai pengalaman | Minimal 15 responden |
| `pendidikan-pemilih` | Layanan Pendidikan Pemilih | offline | `offline`; menjadi `online` bila admin mengubah mode | Minimal 15 responden |
| `kerja-sama` | Layanan Kerja Sama | offline | Sesuai mode layanan | Minimal 15 responden |
| `pengaduan` | Layanan Pengaduan Masyarakat | offline | Sesuai mode layanan | Tidak ditetapkan minimum |
| `data-pemilih` | Layanan Pemutakhiran Data Pemilih | offline | Sesuai mode layanan | Minimal 15 responden |
| `data-parpol` | Layanan Verifikasi dan Pemutakhiran Data Partai Politik | offline | Sesuai mode layanan | Minimal 15 responden |

Target responden ditampilkan sebagai **status kelengkapan**. Target ini tidak menghalangi pengiriman jawaban pertama dan tidak digunakan sebagai syarat backend menerima kiriman. Label “Minimum terpenuhi” hanya menyatakan jumlah minimum, bukan pengesahan atau kelayakan statistik hasil resmi.

## 4. Profil dan kontrak kiriman

Payload memakai **`schemaVersion: 2`** dan tepat **20 field**:

```text
schemaVersion, surveyId, submissionId, service, channel, serviceDate, respondentName,
ageGroup, gender, education, occupation, occupationOther,
disability, disabilityTypes, answers, suggestion, consent, website,
startedAt, clientSubmittedAt
```

Ada **nama responden** untuk administrasi SKM, namun tidak ada NIK, nomor telepon, alamat, atau email. Nama, profil, dan disabilitas hanya tersedia bagi pengelola spreadsheet yang berwenang.

| Field | Pilihan/aturan |
| --- | --- |
| `respondentName` | Nama responden wajib 2–100 karakter; tidak boleh mengandung baris baru. |
| `ageGroup` | `under-17`, `17-25`, `26-34`, `35-44`, `45-54`, `55-65`, `over-65` |
| `gender` | `laki-laki`, `perempuan` |
| `education` | `tidak-sekolah`, `sd`, `smp`, `sma`, `d1-d3`, `d4-s1`, `s2`, `s3` |
| `occupation` | `asn`, `tni`, `polri`, `swasta`, `wirausaha`, `ibu-rumah-tangga`, `pelajar-mahasiswa`, `petani-nelayan`, `freelance`, `pensiunan`, `lainnya` |
| `occupationOther` | Wajib 1–100 karakter bila pekerjaan `lainnya`; string kosong untuk pilihan lain. |
| `disability` | `ya` atau `tidak` |
| `disabilityTypes` | Array berisi satu atau lebih `fisik`, `intelektual`, `mental`, `sensorik` bila `ya`; `[]` bila `tidak`. Tidak boleh duplikat. |
| `serviceDate` | Wajib `YYYY-MM-DD`, tanggal nyata, berada dalam periode survei dan tidak melewati hari ini WITA. |
| `suggestion` | String opsional, maksimal 1.500 karakter. |
| `consent` | Harus boolean `true`. |
| `website` | Honeypot; harus string kosong. |
| `startedAt`, `clientSubmittedAt` | Timestamp ISO UTC, jarak minimal satu detik. Waktu penerimaan utama tetap dicatat server. |

### Jawaban layanan offline/online

Untuk lima layanan non-PPID, `answers` berisi tepat `p1` sampai `p16`. Seluruhnya wajib integer 1–4. Tidak ada pilihan NA umum, nilai nol, jawaban kosong, atau pembalikan nilai pada backend. Nilai mengikuti pilihan 1–4 pada instrumen sumber.

### Jawaban PPID hybrid

PPID memakai 19 kunci berikut:

```text
p1, p2, p3, p4, p5, p6, p7, p8, p9, p10,
p11a, p11b, p12a, p12b, p13, p14, p15, p16a, p16b
```

- Kanal `offline`: subpertanyaan `a` wajib integer 1–4; subpertanyaan `b` harus `null`.
- Kanal `online`: subpertanyaan `b` wajib integer 1–4; subpertanyaan `a` harus `null`.
- Kanal `hybrid`: kedua subpertanyaan `a` dan `b` wajib integer 1–4.
- Pertanyaan yang tidak bercabang tetap wajib integer 1–4 di semua kanal.

**Keputusan penggabungan yang perlu dikonfirmasi pengelola:** template hitung hanya mempunyai P1–P16 dan tidak menjelaskan agregasi pasangan hybrid secara eksplisit. Implementasi ini menggunakan rerata subjawaban aktif **per responden** untuk P11, P12, dan P16. Satu kanal menghasilkan nilai subjawaban yang dipakai; dua kanal menghasilkan rerata `a` dan `b`. Contoh: P11a = 4 dan P11b = 2 menjadi P11 = 3. Nilai raw keenam subjawaban tetap disimpan sehingga metode dapat ditinjau atau dihitung ulang. Pengiriman nyata sebaiknya belum dibuka sebelum keputusan ini disepakati pengelola.

## 5. Struktur 42 kolom dan rekap

| Kolom | Isi |
| --- | --- |
| A:G | Waktu server, ID kiriman, bukti, ID survei, ID layanan, mode instrumen, kanal layanan |
| H:O | Tanggal layanan dan profil responden |
| P:AE | 16 nilai pertanyaan P1–P16, termasuk tiga komposit PPID |
| AF:AK | P11a, P11b, P12a, P12b, P16a, P16b mentah; nonaktif/non-PPID kosong |
| AL | Saran |
| AM | Persetujuan |
| AN:AO | Waktu mulai/kirim dari perangkat |
| AP | Sidik isi SHA-256 untuk idempotensi, disembunyikan dari tampilan awal |
| AQ | Nama responden, ditampilkan pada tab Jawaban ringkas |

Rekap memiliki ringkasan enam layanan di atas dan satu blok rinci per layanan di bawah. Perhitungan dibatasi oleh ID survei di `B3`, periode di `B4`/`E4`, dan ID layanan pada blok masing-masing. Setiap blok menampilkan jumlah bernilai dan nilai rata-rata (NRR) 16 pertanyaan, diikuti NRR sembilan unsur.

| Unsur | Pertanyaan pembentuk |
| --- | --- |
| U1 Persyaratan | P1, P2 |
| U2 Prosedur | P3, P4, P5 |
| U3 Waktu | P6 |
| U4 Biaya | P7, P8, P9 |
| U5 Produk | P10 |
| U6 Kompetensi | P11 |
| U7 Perilaku | P12, P13, P14 |
| U8 Aduan | P15 |
| U9 Sarana dan prasarana | P16 |

```text
NRR pertanyaan = rata-rata nilai pertanyaan pada layanan dan periode terkait
NRR unsur = rata-rata NRR pertanyaan yang membentuk unsur tersebut
Indeks SKM skala 4 = rata-rata sembilan NRR unsur
IKM konversi = Indeks SKM skala 4 × 25
```

Sembilan unsur berbobot sama. IKM bukan rata-rata langsung seluruh 16 pertanyaan. Contoh uji: seluruh P bernilai 4, kecuali P7–P9 bernilai 1, menghasilkan **IKM 91,6666667**, bukan 85,9375.

Kategori mengikuti formula asli template dengan **nilai skala 4 berpresisi penuh**:

| Batas indeks skala 4 | Mutu | Kinerja |
| --- | --- | --- |
| ≥ 3,5324 | A | Sangat baik |
| ≥ 3,0644 dan < 3,5324 | B | Baik |
| ≥ 2,6 dan < 3,0644 | C | Kurang baik |
| ≥ 1 dan < 2,6 | D | Tidak baik |

Angka konversi ditampilkan dua desimal, tetapi pembulatan tampilan **tidak digunakan untuk menentukan kategori**. Nilai sangat dekat dengan batas dapat memiliki tampilan dua desimal yang sama, tetapi kategori berbeda karena presisi penuhnya. Jika satu pertanyaan/unsur belum memiliki nilai, indeks dan kategori tetap kosong; tidak diisi nol atau nilai kelulusan semu.

Rekap juga menyediakan dua indeks tambahan persis berdasarkan pengelompokan template:

- **SPKP:** rerata NRR P1, P2, P3, P4, P6, P7, P10, P11, P12, P15, P16, dikali 25.
- **SPAK:** rerata NRR P5, P8, P9, P13, P14, dikali 25.

Tidak ada pembalikan skor otomatis. Pengambilan sampel, kelengkapan, pembahasan temuan, dan pengesahan laporan tetap merupakan tugas pengelola. Rekap ini membantu administrasi dan bukan penetapan hasil resmi.

## 6. Uji sambungan sebelum membagikan formulir

1. Buka URL `/exec` langsung. Respons hanya menampilkan status dan `schemaVersion: 2`; ini tidak membuktikan spreadsheet telah siap.
2. Buka website dari browser tanpa login akun pengelola. Isi dan kirim satu jawaban uji.
3. Pastikan bukti penerimaan muncul dan **satu baris** dengan **43 kolom** masuk ke `Jawaban`.
4. Uji PPID pada ketiga kanal. Periksa komposit P11/P12/P16 dan raw AF:AK; sel subjawaban nonaktif harus kosong.
5. Uji layanan non-PPID. Pastikan tepat 16 P tercatat dan raw AF:AK kosong.
6. Kirim ulang payload dengan ID dan isi sama; jumlah baris tidak boleh bertambah. Ubah isi dengan ID yang sama; backend harus menolak konflik.
7. Periksa rekap layanan terkait, angka contoh perhitungan, kategori, dan status minimum. Layanan lain yang kosong tidak boleh mendapat IKM atau mutu semu.
8. Sesudah pengujian, hapus hanya baris jawaban uji. Jangan mengubah header, susunan kolom, ID kiriman, atau sidik isi jawaban nyata.

Pengiriman memakai `POST` sederhana `URLSearchParams({payload: JSON.stringify(payload)})`, `credentials: 'omit'`, dan mengikuti redirect. Google Apps Script Content Service mengalihkan respons ke `script.googleusercontent.com`. Browser harus bisa membaca JSON konfirmasi. Bila CORS, izin, atau redirect menghalangi pembacaan, periksa deployment dan kebijakan akun; **jangan menggunakan `no-cors` lalu menampilkan pengiriman berhasil tanpa konfirmasi**. Jika tidak dapat diatasi pada akun tersebut, gunakan backend yang mendukung origin website secara eksplisit.

## 7. Retry, pembatasan, dan pemeliharaan

`LockService` mengurutkan penulisan. ID kiriman sama dengan isi kanonis yang sama mendapatkan bukti sama tanpa baris baru; urutan kunci JSON atau urutan pilihan ragam disabilitas tidak memengaruhi hasil. ID sama dengan isi berbeda ditolak. Sukses dikembalikan hanya sesudah `SpreadsheetApp.flush()` selesai. Jika jaringan terputus atau terjadi `STORAGE_ERROR`, pertahankan payload dan ID yang sama saat mencoba ulang, karena penulisan mungkin telah terjadi.

Honeypot dan durasi minimal satu detik hanya penyaringan dasar. Keduanya tidak membuktikan pengirim manusia dan tidak mencegah seseorang membuat ID baru lalu mengisi berkali-kali. Kapasitas mengikuti kuota Google Apps Script/Sheets. Pencarian ID memeriksa kolom yang telah terisi; pantau waktu eksekusi jika data membesar. Untuk penggunaan skala besar atau rawan spam, pertimbangkan backend dengan pembatasan laju dan validasi anti bot yang sesuai.

Saran dan pekerjaan lainnya yang menyerupai formula dinetralkan saat disimpan. Backend tidak mengembalikan pesan internal spreadsheet pada kegagalan. Kerahasiaan profil, termasuk data disabilitas, tetap bergantung pada akses spreadsheet dan akun pengelola. Pengelola perlu menentukan hak akses dan masa simpan sesuai kebutuhan penyelenggaraan survei.

Untuk periode baru, gunakan ID survei baru, samakan periode website dan Script properties, lalu jalankan `setup()` untuk memperbarui rekap. Jawaban lama tetap tersimpan. Hindari mengganti mode instrumen atau metode agregasi di tengah satu periode tanpa keputusan metodologis dan pencatatan perubahan.

## 8. Tes lokal dan sumber

```sh
node --test tests/backend.test.cjs
```

Tes mencakup 16/19 kunci, tiga kanal PPID, komposit dan raw, pembatasan kanal layanan, profil/disabilitas, batas tanggal WITA, penetralan formula, lock, idempotensi, konflik, kegagalan append/flush, serta rumus agregasi/kategori. Tes menggunakan layanan Google tiruan dan evaluator terbatas untuk rumus numerik Rekap yang dibangun kode. Tes tersebut tidak menggantikan uji live spreadsheet, formula locale, izin akun, dan CORS.

Instrumen dan pemetaan mengikuti kuesioner 16 nomor serta template perhitungan sembilan unsur yang disediakan pengelola.

Referensi teknis resmi:

- [Google Apps Script — Web apps](https://developers.google.com/apps-script/guides/web)
- [Google Apps Script — Content Service dan redirect](https://developers.google.com/apps-script/guides/content)
- [Google Apps Script — SpreadsheetApp dan flush](https://developers.google.com/apps-script/reference/spreadsheet/spreadsheet-app)
- [Google Apps Script — LockService](https://developers.google.com/apps-script/reference/lock/lock-service)
- [Google Apps Script — Quotas](https://developers.google.com/apps-script/guides/services/quotas)
