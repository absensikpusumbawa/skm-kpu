(function () {
  "use strict";
  const config = window.SKM_CONFIG;
  const core = window.SKMCore;
  const surveyData = window.SKMData;
  const $ = id => document.getElementById(id);
  const form = $("skm-form");
  const questionsHost = $("questions");
  const channels = {offline:"Tatap muka",online:"Online",hybrid:"Tatap muka dan online"};
  let activeQuestions = surveyData.getQuestions("offline","offline");
  let questionPage = 0;
  let questionSignature = "";
  let step = 0;
  let startedAt = new Date().toISOString();
  let submissionId = newId();
  let pendingPayload = null;
  let busy = false;
  const configReady = config && Array.isArray(config.services) && config.services.length > 0 && typeof config.institution === "string" && config.surveyId;
  const preview = !configReady || config.mode === "preview";
  const configurationError = !configReady || !["live", "preview"].includes(config.mode) || (!preview && !core.validEndpoint(config.endpoint));
  const submitText = preview ? "Selesaikan simulasi" : "Kirim penilaian";

  function newId() {
    if (globalThis.crypto && typeof globalThis.crypto.randomUUID === "function") return globalThis.crypto.randomUUID();
    const bytes = new Uint8Array(16);
    globalThis.crypto.getRandomValues(bytes);
    bytes[6] = (bytes[6] & 15) | 64;
    bytes[8] = (bytes[8] & 63) | 128;
    const h = Array.from(bytes, v => v.toString(16).padStart(2, "0")).join("");
    return `${h.slice(0,8)}-${h.slice(8,12)}-${h.slice(12,16)}-${h.slice(16,20)}-${h.slice(20)}`;
  }
  function el(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined) node.textContent = text;
    return node;
  }
  function localToday() {
    const parts = new Intl.DateTimeFormat("en-CA", {timeZone:config.timeZone || "Asia/Makassar",year:"numeric",month:"2-digit",day:"2-digit"}).formatToParts(new Date());
    const pick = type => parts.find(part => part.type === type).value;
    return `${pick("year")}-${pick("month")}-${pick("day")}`;
  }
  function message(text) {
    $("form-message").textContent = text;
    $("form-message").hidden = !text;
  }
  function getAnswers() {
    const data = new FormData(form);
    const answers = {};
    for (const q of activeQuestions) {
      if (data.has(q.id)) answers[q.id] = data.get(q.id) === "na" ? null : Number(data.get(q.id));
    }
    return answers;
  }
  function refreshCount() {
    $("answer-count").textContent = `${core.answeredCount(getAnswers(), activeQuestions)} dari ${activeQuestions.length} butir dijawab`;
  }
  function renderQuestions() {
    questionsHost.replaceChildren();
    activeQuestions.forEach((question, index) => {
      const fieldset = el("fieldset", "question");
      fieldset.id = `question-${question.id}`;
      fieldset.dataset.questionPage = String(Math.floor((parseInt(question.number,10)-1)/4));
      const legend = el("legend");
      legend.append(el("span", "question-title", `${question.number} / ${question.title}`));
      legend.append(el("span", "question-text", question.text));
      if (question.hint) legend.append(el("span", "question-hint", question.hint));
      fieldset.append(legend);
      const options = el("div", "rating-options");
      question.options.forEach((label, i) => {
        const wrapper = el("label", "rating-option");
        const input = el("input");
        input.type = "radio"; input.name = question.id; input.value = String(i + 1); input.required = true;
        input.id = `${question.id}-${i + 1}`;
        const face = el("span", "rating-face");
        const number = el("span", "rating-value", String(i + 1));
        number.setAttribute("aria-hidden", "true");
        face.append(number, el("span", "rating-label", label));
        wrapper.append(input, face);
        options.append(wrapper);
      });
      fieldset.append(options);
      fieldset.addEventListener("change", () => {
        fieldset.classList.remove("is-invalid");
        fieldset.removeAttribute("aria-invalid");
        refreshCount();
      });
      questionsHost.append(fieldset);
    });
    refreshCount();
  }
  function selectedService() { return config.services.find(item => item.id === $("service").value); }
  function selectedChannel() {
    const service = selectedService();
    if (!service) return "";
    return service.mode === "hybrid" ? (form.querySelector('input[name="channel"]:checked') || {}).value || "" : service.mode;
  }
  function prepareQuestions() {
    const service = selectedService();
    const channel = selectedChannel();
    if (!service || !channel) return;
    const signature = `${service.id}|${service.mode}|${channel}`;
    if (signature !== questionSignature) {
      activeQuestions = surveyData.getQuestions(service.mode,channel);
      questionSignature = signature; questionPage = 0;
      renderQuestions(); $("consent").checked = false;
    }
  }
  function showQuestionPage(page, scroll) {
    questionPage = Math.max(0,Math.min(3,page));
    document.querySelectorAll("[data-question-page]").forEach(fieldset => { fieldset.hidden = Number(fieldset.dataset.questionPage) !== questionPage; });
    document.querySelector(".suggestion-field").hidden = questionPage !== 3;
    $("question-page-label").textContent = `Pertanyaan ${questionPage*4+1}–${questionPage*4+4}`;
    $("question-page-caption").textContent = `Bagian ${questionPage+1} dari 4`;
    if (step === 1) $("next").textContent = questionPage === 3 ? "Periksa jawaban" : "Lanjut penilaian";
    if (scroll) { $("survey").scrollIntoView({behavior:"auto",block:"start"}); $("step-title-1").focus({preventScroll:true}); }
  }
  function updateServiceHelp() {
    const service = selectedService();
    $("channel-field").hidden = !service || service.mode !== "hybrid";
    $("service-help").textContent = !service ? "Pilih salah satu dari enam layanan KPU." : (service.mode === "hybrid" ? "PPID melayani secara tatap muka dan online. Pilih kanal yang benar-benar Anda gunakan." : `${service.label}. Penilaian untuk layanan ${service.mode === "online" ? "online" : "tatap muka"}.`);
    $("consent").checked = false;
  }
  function selectedLabel(id) {
    return $(id).selectedOptions[0] ? $(id).selectedOptions[0].textContent : "";
  }
  function dateLabel(value) {
    if (!value) return "Tanggal tidak diisi";
    const [y, m, d] = value.split("-").map(Number);
    return new Intl.DateTimeFormat("id-ID", {day:"numeric", month:"long",year:"numeric"}).format(new Date(y,m-1,d));
  }
  function buildReview() {
    const data = new FormData(form);
    const box = $("review-service");
    box.replaceChildren(el("strong", "", selectedLabel("service")), el("p", "", "Nama responden: " + $("respondentName").value.trim()), el("p", "", `${channels[selectedChannel()]} · ${dateLabel(data.get("serviceDate"))}`));
    const profiles = ["ageGroup", "gender", "education", "occupation"].filter(id => $(id).value).map(selectedLabel);
    if ($("occupation").value === "lainnya") profiles.push($("occupationOther").value.trim());
    const disability = form.querySelector('input[name="disability"]:checked');
    profiles.push(disability && disability.value === "ya" ? "Penyandang/pendamping disabilitas: " + Array.from(form.querySelectorAll('input[name="disabilityTypes"]:checked')).map(input=>input.parentElement.textContent.trim()).join(", ") : "Penyandang/pendamping disabilitas: Tidak");
    if (profiles.length) box.append(el("p", "profile-review", profiles.join(" · ")));
    const list = $("review-answers");
    list.replaceChildren();
    const answers = getAnswers();
    activeQuestions.forEach(q => {
      const row = el("div", "review-row");
      const term = el("dt", "", `${q.number}. ${q.title}`);
      const value = answers[q.id];
      const dd = el("dd");
      dd.append(el("span", "", value === null ? "Tidak dapat menilai" : q.options[value - 1]));
      if (value !== null) dd.append(el("span", "score-chip", String(value)));
      row.append(term, dd); list.append(row);
    });
    const suggestion = $("suggestion").value.trim();
    $("review-suggestion").hidden = !suggestion;
    $("review-suggestion").querySelector("p").textContent = suggestion;
  }
  function showStep(nextStep, scroll) {
    step = nextStep;
    document.querySelectorAll("[data-panel]").forEach(panel => { panel.hidden = Number(panel.dataset.panel) !== step; });
    document.querySelectorAll("[data-step-indicator]").forEach((item, i) => {
      item.classList.toggle("is-active", i === step);
      item.classList.toggle("is-done", i < step);
      if (i === step) item.setAttribute("aria-current", "step"); else item.removeAttribute("aria-current");
      item.querySelector(".step-number").textContent = i < step ? "✓" : String(i + 1);
    });
    $("step-progress").style.width = `${((step+1)/3)*100}%`;
    $("back").hidden = step === 0;
    $("back").disabled = !!pendingPayload;
    $("next").hidden = step === 2;
    $("submit").hidden = step !== 2;
    $("next").textContent = step === 0 ? "Lanjut ke penilaian" : "Periksa jawaban";
    $("step-caption").textContent = `Langkah ${step+1} dari 3`;
    message("");
    if (step === 1) { prepareQuestions(); showQuestionPage(questionPage, false); }
    if (step === 2) buildReview();
    if (scroll) {
      $("survey").scrollIntoView({behavior:"auto",block:"start"});
      $(`step-title-${step}`).focus({preventScroll:true});
    }
  }
  function validateStep() {
    if (step === 0) {
      const name = $("respondentName");
      if (name.value.trim().length < 2 || name.value.trim().length > 100 || /[\r\n]/.test(name.value)) { message("Isi nama responden dengan benar (2–100 karakter)."); name.focus(); return false; }
      const service = $("service");
      const channel = selectedChannel();
      if (!config.services.some(s => s.id === service.value)) { message("Pilih jenis layanan yang Anda gunakan terlebih dahulu."); service.focus(); return false; }
      if (!channel) { message("Pilih kanal PPID yang Anda gunakan: tatap muka, online, atau keduanya."); form.querySelector('input[name="channel"]').focus(); return false; }
      const date = $("serviceDate");
      const maxDate = localToday() < config.periodEnd ? localToday() : config.periodEnd;
      if (!date.value || !date.validity.valid || date.value < config.periodStart || date.value > maxDate) { message("Pilih tanggal layanan pada Triwulan IV 2026 yang sudah terjadi."); date.focus(); return false; }
      for (const [id,label] of [["gender","jenis kelamin"],["ageGroup","kelompok usia"],["education","pendidikan"],["occupation","pekerjaan"]]) {
        if (!$(id).value) { message(`Lengkapi ${label} pada profil responden.`); $(id).focus(); return false; }
      }
      if ($("occupation").value === "lainnya" && !$("occupationOther").value.trim()) { message("Sebutkan jenis pekerjaan Anda."); $("occupationOther").focus(); return false; }
      const disability = form.querySelector('input[name="disability"]:checked');
      if (!disability) { message("Pilih Ya atau Tidak pada pertanyaan penyandang/pendamping disabilitas."); form.querySelector('input[name="disability"]').focus(); return false; }
      if (disability.value === "ya" && !form.querySelector('input[name="disabilityTypes"]:checked')) { message("Pilih kategori disabilitas yang sesuai."); form.querySelector('input[name="disabilityTypes"]').focus(); return false; }
    }
    if (step === 1) {
      const answers = getAnswers();
      const pageQuestions = activeQuestions.filter(q => Math.floor((parseInt(q.number,10)-1)/4) === questionPage);
      const error = core.validateAnswers(answers, pageQuestions);
      if (error) {
        message(error);
        let first = null;
        pageQuestions.forEach(q => {
          const missing = !Object.prototype.hasOwnProperty.call(answers, q.id);
          const fieldset = $(`question-${q.id}`);
          fieldset.classList.toggle("is-invalid", missing);
          if (missing) { fieldset.setAttribute("aria-invalid", "true"); first = first || fieldset; }
        });
        if (first) { first.querySelector("input").focus(); first.scrollIntoView({behavior:"auto",block:"center"}); }
        else $("form-message").scrollIntoView({behavior:"auto",block:"center"});
        return false;
      }
      if ($("suggestion").value.length > 1500) { message("Saran maksimal 1.500 karakter."); $("suggestion").focus(); return false; }
    }
    return true;
  }
  function nextStep() {
    if (busy || configurationError || pendingPayload) return;
    if (!validateStep()) return;
    if (step === 1 && questionPage < 3) { message(""); showQuestionPage(questionPage+1,true); }
    else showStep(Math.min(step + 1, 2), true);
  }
  function makePayload() {
    const data = new FormData(form);
    const service = selectedService();
    const channel = selectedChannel();
    return {
      schemaVersion: 2, surveyId: config.surveyId, submissionId,
      service: service.id, channel, serviceDate: data.get("serviceDate"), respondentName: $("respondentName").value.trim(),
      ageGroup: data.get("ageGroup"), gender: data.get("gender"), education: data.get("education"),
      occupation: data.get("occupation"), occupationOther: data.get("occupation") === "lainnya" ? $("occupationOther").value.trim() : "",
      disability: data.get("disability"), disabilityTypes: data.get("disability") === "ya" ? data.getAll("disabilityTypes") : [],
      answers: surveyData.normalizeAnswers(service.mode,channel,getAnswers()), suggestion: data.get("suggestion").trim(), consent: $("consent").checked,
      website: data.get("website") || "", startedAt, clientSubmittedAt: new Date().toISOString()
    };
  }
  function setBusy(value) {
    busy = value;
    $("submit").disabled = value;
    $("submit").classList.toggle("is-busy", value);
    $("submit").textContent = value ? "Mengirim penilaian…" : (pendingPayload ? "Coba kirim ulang" : submitText);
    $("back").disabled = value || !!pendingPayload;
    $("consent").disabled = value || !!pendingPayload;
    form.setAttribute("aria-busy", String(value));
  }
  function showSuccess(result) {
    pendingPayload = null;
    setBusy(false);
    form.hidden = true;
    document.querySelector(".stepper").hidden = true;
    $("success-panel").hidden = false;
    if (preview) {
      $("success-kicker").textContent = "PRATINJAU FORMULIR";
      $("success-title").textContent = "Simulasi selesai.";
      $("success-text").textContent = "Anda sudah mencoba seluruh alur formulir. Jawaban contoh ini tidak dikirim dan tidak masuk ke rekap survei.";
      $("receipt-box").hidden = true;
    } else {
      $("success-kicker").textContent = "PENILAIAN TERSIMPAN";
      $("success-title").textContent = "Terima kasih atas suara Anda.";
      $("success-text").textContent = "Jawaban Anda sudah tersimpan. Masukan Anda akan membantu pengelola mengevaluasi dan memperbaiki pelayanan.";
      $("receipt-box").hidden = false;
      $("receipt").textContent = result.receipt;
    }
    $("survey").scrollIntoView({behavior:"auto",block:"start"});
    $("success-title").focus({preventScroll:true});
  }

  if (configReady) {
    document.title = `Survei Kepuasan Masyarakat | ${config.institution}`;
    document.querySelectorAll("[data-institution]").forEach(node => { node.textContent = config.institution; });
    $("institution-short").textContent = config.institutionShort || "Portal layanan masyarakat";
    $("period").textContent = config.periodLabel || "Survei pelayanan";
    config.services.forEach(service => { const option = el("option", "", service.label); option.value = service.id; $("service").append(option); });
  }
  if (configurationError) {
    $("mode-banner").classList.add("config-warning");
    $("mode-banner").textContent = "Formulir belum dapat menerima jawaban.";
    $("config-error").textContent = "Pengelola belum melengkapi pengaturan formulir. Silakan hubungi unit pelayanan.";
    $("config-error").hidden = false;
    $("next").disabled = true;
    $("submit").disabled = true;
  } else if (!preview) { $("mode-banner").hidden = true; }
  $("privacy-preview").hidden = !preview;
  $("submit").textContent = submitText;
  $("serviceDate").max = localToday() < config.periodEnd ? localToday() : config.periodEnd;
  $("serviceDate").min = config.periodStart;
  for (const id of ["gender","ageGroup","education","occupation"]) {
    surveyData.profileOptions[id].forEach(item => { const option = el("option","",item.label); option.value=item.id; $(id).append(option); });
  }
  surveyData.profileOptions.disabilityTypes.forEach(item => {
    const label=el("label"), input=el("input"); input.type="checkbox"; input.name="disabilityTypes"; input.value=item.id;
    label.append(input,el("span","",item.label)); $("disability-types").append(label);
  });
  $("service").addEventListener("change",updateServiceHelp);
  $("occupation").addEventListener("change",()=>{ const other=$("occupation").value === "lainnya"; $("occupation-other-field").hidden=!other; $("occupationOther").required=other; if(!other) $("occupationOther").value=""; });
  form.querySelectorAll('input[name="disability"]').forEach(input=>input.addEventListener("change",()=>{ const yes=input.checked&&input.value==="ya"; $("disability-types-field").hidden=!yes; if(!yes) form.querySelectorAll('input[name="disabilityTypes"]').forEach(item=>item.checked=false); }));
  renderQuestions();
  $("next").addEventListener("click", nextStep);
  $("back").addEventListener("click", () => {
    if (busy || pendingPayload) return;
    if (step === 1 && questionPage > 0) { message(""); showQuestionPage(questionPage-1,true); }
    else showStep(Math.max(0,step-1),true);
  });
  $("suggestion").addEventListener("input", () => { $("character-count").textContent = `${$("suggestion").value.length}/1500`; });
  form.addEventListener("submit", async event => {
    event.preventDefault();
    if (busy || configurationError) return;
    if (step !== 2) { nextStep(); return; }
    if (!$("consent").checked) { message("Centang persetujuan penggunaan jawaban sebelum melanjutkan."); $("consent").focus(); return; }
    const answerError = core.validateAnswers(getAnswers(), activeQuestions);
    if (answerError) { message(answerError); return; }
    if (preview) { showSuccess(null); return; }
    message(""); $("retry-note").hidden = true;
    pendingPayload = pendingPayload || makePayload();
    setBusy(true);
    try { const result = await core.sendSubmission(config.endpoint, pendingPayload); showSuccess(result); }
    catch (error) {
      if (!error.uncertain) pendingPayload = null;
      message(error.message || "Pengiriman belum terkonfirmasi. Silakan coba kembali.");
      $("retry-note").hidden = !pendingPayload;
      setBusy(false);
      $("form-message").scrollIntoView({behavior:"auto",block:"center"});
    }
  });
  $("restart").addEventListener("click", () => {
    form.reset(); submissionId = newId(); startedAt = new Date().toISOString(); pendingPayload = null; questionSignature=""; questionPage=0;
    $("occupation-other-field").hidden=true; $("disability-types-field").hidden=true; updateServiceHelp();
    $("retry-note").hidden = true; $("success-panel").hidden = true;
    form.hidden = false; document.querySelector(".stepper").hidden = false;
    $("character-count").textContent = "0/1500";
    $("copy-receipt").textContent = "Salin nomor";
    $("consent").disabled = false;
    document.querySelectorAll(".question").forEach(q => { q.classList.remove("is-invalid"); q.removeAttribute("aria-invalid"); });
    refreshCount(); setBusy(false); showStep(0, true);
  });
  $("copy-receipt").addEventListener("click", async () => {
    try { await navigator.clipboard.writeText($("receipt").textContent); $("copy-receipt").textContent = "Nomor tersalin"; }
    catch (_) { $("copy-receipt").textContent = "Pilih nomor di atas untuk menyalin"; }
  });
  $("privacy-open").addEventListener("click", () => $("privacy-dialog").showModal());
  $("privacy-close").addEventListener("click", () => $("privacy-dialog").close());
  $("privacy-dialog").addEventListener("click", event => { if (event.target === $("privacy-dialog")) { const r = event.target.getBoundingClientRect(); if (event.clientX < r.left || event.clientX > r.right || event.clientY < r.top || event.clientY > r.bottom) event.target.close(); } });
  window.addEventListener("beforeunload", event => { if (!preview && (busy || pendingPayload)) { event.preventDefault(); event.returnValue = ""; } });
})();
