/* Identitas satuan kerja dan metode lima layanan non-PPID perlu dipastikan sebelum mode live. */
window.SKM_CONFIG = Object.freeze({
  institution: "Unit Pelayanan KPU",
  institutionShort: "Survei Kepuasan Masyarakat",
  surveyId: "skm-kpu-tw4-2026",
  periodLabel: "Triwulan IV 2026",
  periodStart: "2026-10-01",
  periodEnd: "2026-12-31",
  timeZone: "Asia/Makassar",
  mode: "preview",
  endpoint: "",
  // Keputusan implementasi: pasangan a/b dirata-ratakan hanya untuk kanal yang digunakan.
  // Template sumber hanya mempunyai kolom P1–P16; aturan pasangan belum dinyatakan eksplisit.
  hybridAggregation: "mean-relevant",
  services: [
    { id: "ppid", label: "Layanan Informasi/PPID", mode: "hybrid" },
    { id: "pendidikan-pemilih", label: "Layanan Pendidikan Pemilih", mode: "offline" },
    { id: "kerja-sama", label: "Layanan Kerja Sama", mode: "offline" },
    { id: "pengaduan", label: "Layanan Pengaduan Masyarakat", mode: "offline" },
    { id: "data-pemilih", label: "Layanan Pemutakhiran Data Pemilih", mode: "offline" },
    { id: "data-parpol", label: "Layanan Verifikasi dan Pemutakhiran Data Partai Politik", mode: "offline" }
  ]
});
