(function (root, factory) {
  if (typeof module === "object" && module.exports) module.exports = factory(require("./questionnaires.js"));
  else root.SKMCore = factory(root.SKMData);
})(typeof globalThis !== "undefined" ? globalThis : this, function (data) {
  "use strict";
  if (!data) throw new Error("Data kuesioner belum dimuat.");
  const questions = data.getQuestions("offline", "offline");
  const validRating = value => Number.isInteger(value) && value >= 1 && value <= 4;
  function answeredCount(answers, activeQuestions = questions) {
    if (!answers || typeof answers !== "object" || Array.isArray(answers) || !Array.isArray(activeQuestions)) return 0;
    return activeQuestions.filter(q => Object.prototype.hasOwnProperty.call(answers, q.id) && validRating(answers[q.id])).length;
  }
  function validateAnswers(answers, activeQuestions = questions) {
    if (!Array.isArray(activeQuestions) || !activeQuestions.length) return "Pilih jenis dan cara menerima layanan terlebih dahulu.";
    if (!answers || typeof answers !== "object" || Array.isArray(answers)) return "Pilih jawaban untuk setiap pertanyaan terlebih dahulu.";
    if (answeredCount(answers, activeQuestions) !== activeQuestions.length) return "Masih ada pertanyaan yang belum dijawab. Pilih penilaian 1–4 untuk setiap pertanyaan.";
    return "";
  }
  function validEndpoint(endpoint) {
    return typeof endpoint === "string" && /^https:\/\/script\.google\.com\/macros\/s\/[A-Za-z0-9_-]+\/exec$/.test(endpoint);
  }
  class SubmissionError extends Error {
    constructor(message, code, uncertain) {
      super(message);
      this.name = "SubmissionError";
      this.code = code;
      this.uncertain = uncertain;
    }
  }
  async function sendSubmission(endpoint, payload, fetchImpl, timeoutMs) {
    if (!validEndpoint(endpoint)) throw new SubmissionError("Penyimpanan jawaban belum dikonfigurasi. Hubungi pengelola layanan.", "CONFIG", false);
    const doFetch = fetchImpl || globalThis.fetch.bind(globalThis);
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), timeoutMs || 25000);
    try {
      const response = await doFetch(endpoint, {
        method: "POST", mode: "cors", credentials: "omit", redirect: "follow",
        body: new URLSearchParams({ payload: JSON.stringify(payload) }), signal: controller.signal
      });
      if (!response.ok) throw new SubmissionError("Belum ada konfirmasi penyimpanan dari server. Coba kirim ulang.", "HTTP", true);
      let result;
      try { result = await response.json(); }
      catch (_) { throw new SubmissionError("Konfirmasi server belum dapat dibaca. Coba kirim ulang; jawaban tidak akan digandakan.", "RESPONSE", true); }
      if (!result || result.ok !== true) {
        // INTERNAL/BUSY failures may follow an ambiguous write. Retain the ID and payload.
        const code = result && result.error && typeof result.error.code === "string" ? result.error.code : "SERVER";
        const rejections = {
          VALIDATION: "Ada isian yang perlu diperbaiki. Tekan Kembali dan periksa jawaban Anda.",
          INVALID_INPUT: "Ada isian yang perlu diperbaiki. Tekan Kembali dan periksa jawaban Anda.",
          INVALID_PAYLOAD: "Format pengiriman tidak sesuai. Periksa isian atau hubungi pengelola layanan.",
          INVALID_JSON: "Format pengiriman tidak sesuai. Hubungi pengelola layanan.",
          CONSENT_REQUIRED: "Persetujuan penggunaan jawaban diperlukan sebelum mengirim.",
          INVALID_SURVEY: "Pengaturan survei belum cocok. Hubungi pengelola layanan.",
          SURVEY_MISMATCH: "Pengaturan survei belum cocok dengan penyimpanannya. Hubungi pengelola layanan.",
          INVALID_SERVICE: "Jenis layanan belum sesuai. Kembali dan pilih layanan yang tersedia.",
          INVALID_CHOICE: "Ada pilihan yang tidak sesuai. Kembali dan periksa pilihan layanan serta profil Anda.",
          INVALID_ANSWERS: "Lengkapi seluruh pertanyaan yang ditampilkan dengan penilaian 1–4.",
          INVALID_MODE: "Metode kuesioner belum sesuai. Kembali dan periksa jenis layanan Anda.",
          INVALID_CHANNEL: "Cara menerima layanan belum sesuai. Kembali dan pilih kanal layanan Anda.",
          INVALID_PROFILE: "Periksa kembali isian profil responden.",
          INVALID_DISABILITY: "Periksa isian penyandang atau pendamping disabilitas dan jenis disabilitasnya.",
          INVALID_DATE: "Tanggal layanan tidak valid. Kembali dan pilih tanggal yang sudah terjadi, mulai 1 Januari 2000.",
          INVALID_SUGGESTION: "Periksa kolom saran. Gunakan teks biasa dengan panjang maksimal 1.500 karakter.",
          INVALID_TIMING: "Periksa jawaban Anda, tunggu sebentar, lalu kirim kembali.",
          TOO_FAST: "Periksa jawaban Anda, tunggu sebentar, lalu kirim kembali.",
          HONEYPOT: "Kiriman belum dapat diterima. Hubungi pengelola layanan jika kendala berulang.",
          PAYLOAD_TOO_LARGE: "Isian terlalu panjang. Kembali dan persingkat kolom saran.",
          CONFIG: "Penyimpanan jawaban belum siap. Hubungi pengelola layanan.",
          NOT_CONFIGURED: "Penyimpanan jawaban belum siap. Hubungi pengelola layanan.",
          SCHEMA_MISMATCH: "Pengaturan penyimpanan berubah. Hubungi pengelola layanan sebelum mengirim lagi."
        };
        const definitelyRejected = Object.prototype.hasOwnProperty.call(rejections, code);
        const explanation = definitelyRejected ? rejections[code] : "Server belum mengonfirmasi penyimpanan. Coba kirim ulang dengan jawaban yang sama. Jika berulang, hubungi pengelola.";
        throw new SubmissionError(explanation, code, !definitelyRejected);
      }
      if (result.submissionId !== payload.submissionId || typeof result.receipt !== "string" || !/^SKM-[A-Z0-9-]{6,48}$/.test(result.receipt)) {
        throw new SubmissionError("Konfirmasi pengiriman tidak cocok. Coba kirim ulang dengan jawaban yang sama.", "MISMATCH", true);
      }
      return result;
    } catch (error) {
      if (error instanceof SubmissionError) throw error;
      throw new SubmissionError("Belum menerima konfirmasi. Periksa koneksi lalu coba kirim ulang; jawaban yang sama tidak akan digandakan.", "NETWORK", true);
    } finally { clearTimeout(timeout); }
  }
  return { questions, answeredCount, validateAnswers, validEndpoint, sendSubmission, SubmissionError };
});
