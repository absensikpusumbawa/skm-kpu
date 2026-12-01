/*
 * Pernyataan dan pilihan mengikuti Kuesioner Offline, Online, dan Hybrid
 * pada folder materi SKM KPU 2026 yang diberikan pengelola.
 * Pemetaan 16 pertanyaan ke 9 unsur mengikuti Template Perhitungan SKM.
 * Penggabungan subbutir hybrid a/b merupakan keputusan implementasi:
 * rata-rata subbutir relevan per responden, lalu rata-rata per pertanyaan.
 */
(function (root, factory) {
  const api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  else root.SKMData = api;
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  "use strict";

  function freezeEntries(entries) {
    return Object.freeze(entries.map(entry => Object.freeze(entry)));
  }
  const services = freezeEntries([
    { id: "ppid", label: "Layanan Informasi/PPID", mode: "hybrid" },
    { id: "pendidikan-pemilih", label: "Layanan Pendidikan Pemilih", mode: "offline" },
    { id: "kerja-sama", label: "Layanan Kerja Sama", mode: "offline" },
    { id: "pengaduan", label: "Layanan Pengaduan Masyarakat", mode: "offline" },
    { id: "data-pemilih", label: "Layanan Pemutakhiran Data Pemilih", mode: "offline" },
    { id: "data-parpol", label: "Layanan Verifikasi dan Pemutakhiran Data Partai Politik", mode: "offline" }
  ]);
  const agreement = Object.freeze(["Sangat tidak setuju", "Tidak setuju", "Setuju", "Sangat setuju"]);
  const suitability = Object.freeze(["Sangat tidak sesuai", "Tidak sesuai", "Sesuai", "Sangat sesuai"]);
  const speed = Object.freeze(["Sangat tidak cepat", "Tidak cepat", "Cepat", "Sangat cepat"]);
  const elementGroups = freezeEntries([
    { id: "U1", label: "Persyaratan", questions: Object.freeze(["p1", "p2"]) },
    { id: "U2", label: "Prosedur", questions: Object.freeze(["p3", "p4", "p5"]) },
    { id: "U3", label: "Waktu", questions: Object.freeze(["p6"]) },
    { id: "U4", label: "Biaya", questions: Object.freeze(["p7", "p8", "p9"]) },
    { id: "U5", label: "Produk", questions: Object.freeze(["p10"]) },
    { id: "U6", label: "Kompetensi", questions: Object.freeze(["p11"]) },
    { id: "U7", label: "Perilaku", questions: Object.freeze(["p12", "p13", "p14"]) },
    { id: "U8", label: "Aduan", questions: Object.freeze(["p15"]) },
    { id: "U9", label: "Sarana dan prasarana", questions: Object.freeze(["p16"]) }
  ]);
  const elementByQuestion = Object.fromEntries(elementGroups.flatMap(group => group.questions.map(id => [id, group.id])));
  const spkpQuestions = Object.freeze(["p1", "p2", "p3", "p4", "p6", "p7", "p10", "p11", "p12", "p15", "p16"]);
  const spakQuestions = Object.freeze(["p5", "p8", "p9", "p13", "p14"]);

  function question(number, title, text, options, branch) {
    const baseId = "p" + String(number).replace(/[ab]$/, "");
    return Object.freeze({
      id: "p" + number, number: String(number), title, text,
      options: options || agreement, element: elementByQuestion[baseId],
      ...(branch ? { branch } : {})
    });
  }
  const offline = Object.freeze([
    question(1, "Informasi pelayanan", "Informasi pelayanan tersedia melalui media elektronik maupun nonelektronik"),
    question(2, "Persyaratan layanan", "Kesesuaian persyaratan dengan informasi yang diberikan", suitability),
    question(3, "Standar dan prosedur", "Standar dan prosedur layanan diinformasikan dengan jelas"),
    question(4, "Kemudahan prosedur", "Prosedur/Alur layanan mudah dipahami dan dilakukan"),
    question(5, "Pelayanan sesuai prosedur", "Layanan diberikan sesuai prosedur tanpa kecurangan"),
    question(6, "Jangka waktu layanan", "Jangka waktu layanan sesuai dengan yang diinformasikan", suitability),
    question(7, "Biaya pelayanan", "Biaya layanan sesuai dengan yang diinformasikan", suitability),
    question(8, "Bebas pungutan liar", "Tidak ada pungutan liar (pungli) dalam pelayanan"),
    question(9, "Bebas percaloan", "Tidak ada percaloan/perantara tidak resmi dalam pelayanan"),
    question(10, "Produk layanan", "Produk layanan yang diterima sesuai dengan yang dipublikasikan", suitability),
    question(11, "Respons petugas", "Petugas merespon kebutuhan dengan cepat"),
    question(12, "Keramahan petugas", "Petugas melayani saya dengan ramah"),
    question(13, "Pelayanan yang adil", "Seluruh pengguna layanan dilayani secara adil tanpa diskriminasi"),
    question(14, "Tanpa imbalan di luar aturan", "Pelayanan diberikan tanpa imbalan uang, barang, atau fasilitas di luar aturan"),
    question(15, "Konsultasi dan pengaduan", "Layanan konsultasi dan pengaduan mudah diakses"),
    question(16, "Sarana dan prasarana", "Sarana prasarana nyaman dan mudah digunakan")
  ]);
  const onlineReplacements = {
    p11: question(11, "Respons aplikasi", "Aplikasi sistem pelayanan merespon kebutuhan dengan cepat (membuka halaman, konten, pencarian informasi, unduh/unggah)"),
    p12: question(12, "Kemudahan fitur aplikasi", "Fitur pada aplikasi sistem layanan mudah digunakan"),
    p16: question(16, "Kenyamanan layanan online", "Sistem layanan online nyaman dan mudah digunakan")
  };
  const online = Object.freeze(offline.map(item => onlineReplacements[item.id] || item));
  const splitQuestions = Object.freeze(["p11", "p12", "p16"]);
  const hybrid = Object.freeze(offline.flatMap(item => {
    if (!splitQuestions.includes(item.id)) return [item];
    const other = onlineReplacements[item.id];
    return [
      question(item.number + "a", item.title, item.text, item.options, "offline"),
      question(item.number + "b", other.title, other.text, item.id === "p11" ? speed : other.options, "online")
    ];
  }));
  const questionnaires = Object.freeze({ offline, online, hybrid });

  const profileOptions = Object.freeze({
    ageGroup: freezeEntries([
      { id: "under-17", label: "< 17 tahun" },
      { id: "17-25", label: "17–25 tahun" },
      { id: "26-34", label: "26–34 tahun" },
      { id: "35-44", label: "35–44 tahun" },
      { id: "45-54", label: "45–54 tahun" },
      { id: "55-65", label: "55–65 tahun" },
      { id: "over-65", label: "> 65 tahun" }
    ]),
    gender: freezeEntries([
      { id: "laki-laki", label: "Laki-laki" },
      { id: "perempuan", label: "Perempuan" }
    ]),
    education: freezeEntries([
      { id: "tidak-sekolah", label: "Tidak sekolah" },
      { id: "sd", label: "SD/Sederajat" },
      { id: "smp", label: "SMP/Sederajat" },
      { id: "sma", label: "SMA/Sederajat" },
      { id: "d1-d3", label: "D1/D2/D3" },
      { id: "d4-s1", label: "D4/S1" },
      { id: "s2", label: "S2" },
      { id: "s3", label: "S3" }
    ]),
    occupation: freezeEntries([
      { id: "asn", label: "ASN" },
      { id: "tni", label: "TNI" },
      { id: "polri", label: "POLRI" },
      { id: "swasta", label: "Swasta" },
      { id: "wirausaha", label: "Wirausaha" },
      { id: "ibu-rumah-tangga", label: "Ibu Rumah Tangga" },
      { id: "pelajar-mahasiswa", label: "Pelajar/Mahasiswa" },
      { id: "petani-nelayan", label: "Petani/Nelayan" },
      { id: "freelance", label: "Pekerja Lepas/Freelance" },
      { id: "pensiunan", label: "Pensiunan" },
      { id: "lainnya", label: "Lainnya" }
    ]),
    disabilityTypes: freezeEntries([
      { id: "fisik", label: "Disabilitas Fisik" },
      { id: "intelektual", label: "Disabilitas Intelektual" },
      { id: "mental", label: "Disabilitas Mental" },
      { id: "sensorik", label: "Disabilitas Sensorik" }
    ])
  });

  function getAllQuestions(mode) {
    if (!Object.prototype.hasOwnProperty.call(questionnaires, mode)) throw new RangeError("Metode kuesioner tidak dikenal.");
    return questionnaires[mode];
  }
  function getQuestions(mode, channel) {
    const all = getAllQuestions(mode);
    const selectedChannel = channel || mode;
    if (!["offline", "online", "hybrid"].includes(selectedChannel) || (mode !== "hybrid" && selectedChannel !== mode)) {
      throw new RangeError("Kanal layanan tidak sesuai dengan metode kuesioner.");
    }
    if (mode !== "hybrid" || selectedChannel === "hybrid") return all;
    return Object.freeze(all.filter(item => !item.branch || item.branch === selectedChannel));
  }
  function validRating(value) {
    return Number.isInteger(value) && value >= 1 && value <= 4;
  }
  function normalizeAnswers(mode, channel, visibleAnswers) {
    if (!visibleAnswers || typeof visibleAnswers !== "object" || Array.isArray(visibleAnswers)) {
      throw new TypeError("Jawaban harus berupa objek penilaian.");
    }
    const active = new Set(getQuestions(mode, channel).map(item => item.id));
    const answers = {};
    for (const item of getAllQuestions(mode)) {
      if (!active.has(item.id)) { answers[item.id] = null; continue; }
      if (!Object.prototype.hasOwnProperty.call(visibleAnswers, item.id) || !validRating(visibleAnswers[item.id])) {
        throw new RangeError("Lengkapi penilaian 1–4 untuk pertanyaan " + item.number + ".");
      }
      answers[item.id] = visibleAnswers[item.id];
    }
    return answers;
  }
  const average = values => values.reduce((sum, value) => sum + value, 0) / values.length;
  function compositeAnswers(mode, channel, answers) {
    const normalized = normalizeAnswers(mode, channel, answers);
    const composite = {};
    for (let i = 1; i <= 16; i++) {
      const id = "p" + i;
      if (mode === "hybrid" && splitQuestions.includes(id)) {
        const relevant = [normalized[id + "a"], normalized[id + "b"]].filter(value => value !== null);
        composite[id] = average(relevant);
      } else composite[id] = normalized[id];
    }
    return composite;
  }
  function classifyScore(score) {
    if (typeof score !== "number" || !Number.isFinite(score) || score < 1 || score > 4) return null;
    if (score >= 3.5324) return "A";
    if (score >= 3.0644) return "B";
    if (score >= 2.6) return "C";
    return "D";
  }
  function aggregateResponses(responses) {
    if (!Array.isArray(responses)) throw new TypeError("Daftar respons harus berupa array.");
    const questionMeans = Object.fromEntries(offline.map(item => [item.id, null]));
    const elementMeans = Object.fromEntries(elementGroups.map(group => [group.id, null]));
    if (!responses.length) return { count: 0, questionMeans, elementMeans, ikmScale4: null, ikm: null, category: null, spkp: null, spak: null };
    const composites = responses.map(response => compositeAnswers(response.mode, response.channel, response.answers));
    for (const item of offline) questionMeans[item.id] = average(composites.map(composite => composite[item.id]));
    for (const group of elementGroups) elementMeans[group.id] = average(group.questions.map(id => questionMeans[id]));
    const ikmScale4 = average(Object.values(elementMeans));
    return {
      count: responses.length, questionMeans, elementMeans, ikmScale4,
      ikm: ikmScale4 * 25, category: classifyScore(ikmScale4),
      spkp: average(spkpQuestions.map(id => questionMeans[id])) * 25,
      spak: average(spakQuestions.map(id => questionMeans[id])) * 25
    };
  }

  return Object.freeze({
    services, profileOptions, elementGroups, spkpQuestions, spakQuestions,
    getQuestions, getAllQuestions, normalizeAnswers, compositeAnswers,
    aggregateResponses, classifyScore
  });
});
