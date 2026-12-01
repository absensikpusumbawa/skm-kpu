/**
 * SKM KPU v2 — 16 pertanyaan, 9 unsur, 6 layanan.
 * Script terikat ke Google Sheets. Jalankan setup() sebelum menerbitkan Web app.
 * PPID memakai instrumen hybrid; komposit a/b memakai rerata subjawaban aktif.
 * Keputusan komposit tersebut adalah pilihan implementasi, bukan rumus eksplisit sumber.
 */
const SKM_ = Object.freeze({
  version: 2,
  answersSheet: 'DataSistem',
  summarySheet: 'Rekap',
  defaultSurvey: 'skm-kpu-tw4-2026',
  periodStart: '2026-10-01',
  periodEnd: '2026-12-31',
  timezone: 'Asia/Makassar',
  services: [
    { id: 'ppid', label: 'Layanan Informasi/PPID', mode: 'hybrid', minimum: 15 },
    { id: 'pendidikan-pemilih', label: 'Layanan Pendidikan Pemilih', mode: 'offline', minimum: 15 },
    { id: 'kerja-sama', label: 'Layanan Kerja Sama', mode: 'offline', minimum: 15 },
    { id: 'pengaduan', label: 'Layanan Pengaduan Masyarakat', mode: 'offline', minimum: 0 },
    { id: 'data-pemilih', label: 'Layanan Pemutakhiran Data Pemilih', mode: 'offline', minimum: 15 },
    { id: 'data-parpol', label: 'Layanan Verifikasi dan Pemutakhiran Data Partai Politik', mode: 'offline', minimum: 15 }
  ],
  channels: ['offline', 'online', 'hybrid'],
  ages: ['under-17', '17-25', '26-34', '35-44', '45-54', '55-65', 'over-65'],
  genders: ['laki-laki', 'perempuan'],
  education: ['tidak-sekolah', 'sd', 'smp', 'sma', 'd1-d3', 'd4-s1', 's2', 's3'],
  occupations: ['asn', 'tni', 'polri', 'swasta', 'wirausaha', 'ibu-rumah-tangga',
    'pelajar-mahasiswa', 'petani-nelayan', 'freelance', 'pensiunan', 'lainnya'],
  disabilityTypes: ['fisik', 'intelektual', 'mental', 'sensorik'],
  keys: ['schemaVersion', 'surveyId', 'submissionId', 'service', 'channel',
    'serviceDate', 'respondentName', 'ageGroup', 'gender', 'education', 'occupation', 'occupationOther',
    'disability', 'disabilityTypes', 'answers', 'suggestion', 'consent', 'website',
    'startedAt', 'clientSubmittedAt'],
  groups: [
    { name: 'U1 Persyaratan', questions: [1, 2] },
    { name: 'U2 Prosedur', questions: [3, 4, 5] },
    { name: 'U3 Waktu', questions: [6] },
    { name: 'U4 Biaya', questions: [7, 8, 9] },
    { name: 'U5 Produk', questions: [10] },
    { name: 'U6 Kompetensi', questions: [11] },
    { name: 'U7 Perilaku', questions: [12, 13, 14] },
    { name: 'U8 Aduan', questions: [15] },
    { name: 'U9 Sarana dan prasarana', questions: [16] }
  ],
  spkp: [1, 2, 3, 4, 6, 7, 10, 11, 12, 15, 16],
  spak: [5, 8, 9, 13, 14],
  splitQuestions: [11, 12, 16],
  rawSubKeys: ['p11a', 'p11b', 'p12a', 'p12b', 'p16a', 'p16b'],
  headers: [
    'Diterima pada', 'ID kiriman', 'Bukti penerimaan', 'ID survei', 'ID layanan',
    'Mode kuesioner', 'Kanal layanan', 'Tanggal layanan', 'Kelompok usia',
    'Jenis kelamin', 'Pendidikan', 'Pekerjaan', 'Pekerjaan lainnya',
    'Penyandang disabilitas', 'Ragam disabilitas',
    'P1', 'P2', 'P3', 'P4', 'P5', 'P6', 'P7', 'P8', 'P9', 'P10',
    'P11 (komposit untuk PPID)', 'P12 (komposit untuk PPID)', 'P13', 'P14', 'P15',
    'P16 (komposit untuk PPID)',
    'P11a mentah', 'P11b mentah', 'P12a mentah', 'P12b mentah', 'P16a mentah', 'P16b mentah',
    'Saran', 'Persetujuan', 'Mulai pengisian (perangkat)', 'Dikirim (perangkat)', 'Sidik isi SHA-256', 'Nama responden'
  ]
});

/** Setup v2 menolak struktur v1; gunakan spreadsheet baru atau arsipkan tab lama. */
function setup() {
  const spreadsheet = SpreadsheetApp.getActiveSpreadsheet();
  if (!spreadsheet) throw new Error('Buka Extensions > Apps Script dari spreadsheet tujuan, lalu jalankan setup kembali.');
  const properties = PropertiesService.getScriptProperties();
  const previousId = properties.getProperty('SPREADSHEET_ID');
  if (previousId && previousId !== spreadsheet.getId()) {
    throw new Error('SPREADSHEET_ID menunjuk spreadsheet lain. Periksa Script properties sebelum melanjutkan.');
  }
  const defaultModes = {};
  SKM_.services.forEach(function (service) { defaultModes[service.id] = service.mode; });
  const values = {
    SPREADSHEET_ID: spreadsheet.getId(),
    SURVEY_ID: properties.getProperty('SURVEY_ID') || SKM_.defaultSurvey,
    PERIOD_START: properties.getProperty('PERIOD_START') || SKM_.periodStart,
    PERIOD_END: properties.getProperty('PERIOD_END') || SKM_.periodEnd,
    SERVICE_MODES: properties.getProperty('SERVICE_MODES') || JSON.stringify(defaultModes)
  };
  const config = validateConfiguration_(values);
  let answers = spreadsheet.getSheetByName(SKM_.answersSheet);
  if (!answers) answers = spreadsheet.insertSheet(SKM_.answersSheet);
  ensureColumns_(answers, SKM_.headers.length);
  if (answers.getLastRow() === 0) answers.getRange(1, 1, 1, SKM_.headers.length).setValues([SKM_.headers]);
  else assertHeaders_(answers);
  let summary = spreadsheet.getSheetByName(SKM_.summarySheet);
  if (!summary) summary = spreadsheet.insertSheet(SKM_.summarySheet);
  if (summary.getLastRow() > 0 && summary.getRange('A1').getValue() !== 'REKAP SKM KPU · 16 PERTANYAAN / 9 UNSUR') {
    throw new Error('Tab Rekap telah berisi struktur lain. Arsipkan atau ubah nama tab lama; setup tidak menimpanya.');
  }
  properties.setProperties(values);
  spreadsheet.setSpreadsheetTimeZone(SKM_.timezone);
  answers.setFrozenRows(1);
  answers.getRange(1, 1, 1, SKM_.headers.length)
    .setBackground('#123f3b').setFontColor('#ffffff').setFontWeight('bold').setWrap(true);
  answers.setRowHeight(1, 50);
  answers.setColumnWidths(1, SKM_.headers.length, 155);
  answers.setColumnWidth(38, 380);
  answers.getRange('A:A').setNumberFormat('dd/MM/yyyy HH:mm:ss');
  answers.getRange('H:H').setNumberFormat('yyyy-MM-dd');
  answers.getRange('P:AE').setNumberFormat('0.0');
  answers.getRange('AF:AK').setNumberFormat('0');
  answers.getRange('M:M').setNumberFormat('@');
  answers.getRange('AL:AL').setNumberFormat('@').setWrap(true);
  answers.getRange('AN:AO').setNumberFormat('dd/MM/yyyy HH:mm:ss');
  answers.hideColumns(42);
  if (!answers.getFilter()) answers.getRange(1, 1, answers.getMaxRows(), SKM_.headers.length).createFilter();
  writeSummary_(summary, config);
  SpreadsheetApp.flush();
  return 'Siap: 43 kolom teknis dan rekap terpisah enam layanan. Terbitkan Web app lalu uji sambungan sebelum digunakan.';
}

function doGet() {
  return json_({ ok: true, service: 'skm', schemaVersion: SKM_.version });
}

function doPost(e) {
  let lock;
  let acquired = false;
  try {
    const config = configuration_();
    const payload = parseRequest_(e, config, new Date());
    const fingerprint = digest_(payload);
    lock = LockService.getScriptLock();
    acquired = lock.tryLock(10000);
    if (!acquired) fail_('BUSY', 'Layanan sedang sibuk. Tunggu sebentar, lalu kirim ulang jawaban yang sama.');
    const spreadsheet = SpreadsheetApp.openById(config.spreadsheetId);
    const sheet = spreadsheet.getSheetByName(SKM_.answersSheet);
    if (!sheet) fail_('NOT_CONFIGURED', 'Penyimpanan survei belum siap. Hubungi pengelola layanan.');
    assertHeaders_(sheet);
    const existing = findSubmission_(sheet, payload.submissionId);
    if (existing) {
      if (existing[41] !== fingerprint) fail_('ID_CONFLICT', 'ID pengiriman telah digunakan untuk jawaban berbeda. Hubungi pengelola sebelum mengisi ulang.');
      SpreadsheetApp.flush();
      return json_({ ok: true, submissionId: payload.submissionId, receipt: String(existing[2]), duplicate: true });
    }
    const receipt = 'SKM-' + fingerprint.slice(0, 16).toUpperCase();
    sheet.appendRow(toRow_(payload, config, new Date(), receipt, fingerprint));
    SpreadsheetApp.flush();
    return json_({ ok: true, submissionId: payload.submissionId, receipt: receipt, duplicate: false });
  } catch (error) {
    return json_({ ok: false, error: {
      code: error && error.skmCode ? error.skmCode : 'STORAGE_ERROR',
      message: error && error.skmCode ? error.message : 'Belum ada konfirmasi penyimpanan. Tunggu sebentar, lalu kirim ulang jawaban yang sama.'
    } });
  } finally {
    if (lock && acquired) {
      try { lock.releaseLock(); } catch (ignored) { /* Tidak menimpa hasil penyimpanan. */ }
    }
  }
}

function configuration_() {
  const properties = PropertiesService.getScriptProperties();
  const values = {};
  ['SPREADSHEET_ID', 'SURVEY_ID', 'PERIOD_START', 'PERIOD_END', 'SERVICE_MODES'].forEach(function (key) {
    values[key] = properties.getProperty(key);
  });
  return validateConfiguration_(values);
}

function validateConfiguration_(values) {
  let modes;
  try { modes = JSON.parse(values.SERVICE_MODES); } catch (error) { modes = null; }
  const modesValid = isObject_(modes) && Object.keys(modes).length === SKM_.services.length &&
    SKM_.services.every(function (service) {
      return service.id === 'ppid' ? modes[service.id] === 'hybrid' : ['offline', 'online'].indexOf(modes[service.id]) !== -1;
    });
  if (!values.SPREADSHEET_ID || !isId_(values.SURVEY_ID) ||
      !isDate_(values.PERIOD_START) || !isDate_(values.PERIOD_END) || values.PERIOD_START > values.PERIOD_END || !modesValid) {
    fail_('NOT_CONFIGURED', 'Pengaturan survei belum lengkap atau tidak sesuai. Hubungi pengelola layanan.');
  }
  return { spreadsheetId: values.SPREADSHEET_ID, surveyId: values.SURVEY_ID,
    periodStart: values.PERIOD_START, periodEnd: values.PERIOD_END, modes: modes };
}

function parseRequest_(e, config, now) {
  const raw = e && e.parameter && e.parameter.payload;
  if (typeof raw !== 'string' || raw.length > 12000 || raw.length < 2) fail_('INVALID_PAYLOAD', 'Format kiriman tidak dikenali. Muat ulang formulir.');
  let input;
  try { input = JSON.parse(raw); } catch (error) { fail_('INVALID_PAYLOAD', 'Format kiriman tidak dikenali. Muat ulang formulir.'); }
  if (!isObject_(input) || Object.keys(input).length !== SKM_.keys.length ||
      !SKM_.keys.every(function (key) { return Object.prototype.hasOwnProperty.call(input, key); })) {
    fail_('INVALID_PAYLOAD', 'Format formulir berubah. Muat ulang halaman sebelum mengisi.');
  }
  if (input.schemaVersion !== SKM_.version || input.surveyId !== config.surveyId) {
    fail_('SURVEY_MISMATCH', 'Survei ini belum cocok dengan penyimpanannya. Hubungi pengelola layanan.');
  }
  if (typeof input.submissionId !== 'string' || !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(input.submissionId)) {
    fail_('INVALID_PAYLOAD', 'ID pengiriman tidak valid. Muat ulang formulir.');
  }
  if (typeof input.service !== 'string' || !SKM_.services.some(function (service) { return service.id === input.service; })) {
    fail_('INVALID_SERVICE', 'Pilih salah satu dari enam layanan yang tersedia.');
  }
  if (typeof input.respondentName !== 'string' || input.respondentName.trim().length < 2 || input.respondentName.trim().length > 100 || /[\r\n\u0000]/.test(input.respondentName)) {
    fail_('INVALID_PROFILE', 'Isi nama responden dengan 2–100 karakter tanpa baris baru.');
  }
  const mode = config.modes[input.service];
  if (SKM_.channels.indexOf(input.channel) === -1 || (mode !== 'hybrid' && input.channel !== mode)) {
    fail_('INVALID_CHANNEL', 'Kanal layanan tidak sesuai dengan kuesioner layanan yang dipilih.');
  }
  assertProfileChoice_(input.ageGroup, SKM_.ages);
  assertProfileChoice_(input.gender, SKM_.genders);
  assertProfileChoice_(input.education, SKM_.education);
  assertProfileChoice_(input.occupation, SKM_.occupations);
  if (typeof input.occupationOther !== 'string' || input.occupationOther.length > 100 || input.occupationOther.indexOf('\u0000') !== -1 ||
      (input.occupation === 'lainnya' ? input.occupationOther.trim().length === 0 : input.occupationOther !== '')) {
    fail_('INVALID_PROFILE', 'Isi keterangan pekerjaan hanya untuk pilihan Lainnya, maksimal 100 karakter.');
  }
  if (['ya', 'tidak'].indexOf(input.disability) === -1 || !Array.isArray(input.disabilityTypes) ||
      input.disabilityTypes.length > SKM_.disabilityTypes.length ||
      !input.disabilityTypes.every(function (value, index) { return SKM_.disabilityTypes.indexOf(value) !== -1 && input.disabilityTypes.indexOf(value) === index; }) ||
      (input.disability === 'ya' ? input.disabilityTypes.length < 1 : input.disabilityTypes.length !== 0)) {
    fail_('INVALID_DISABILITY', 'Pilih ragam disabilitas bila menjawab Ya; kosongkan ragam bila menjawab Tidak.');
  }
  const today = Utilities.formatDate(now, SKM_.timezone, 'yyyy-MM-dd');
  if (!isDate_(input.serviceDate) || input.serviceDate < config.periodStart || input.serviceDate > config.periodEnd || input.serviceDate > today) {
    fail_('INVALID_DATE', 'Tanggal layanan harus berada dalam periode survei dan tidak boleh melewati hari ini.');
  }
  if (input.consent !== true) fail_('CONSENT_REQUIRED', 'Persetujuan penggunaan jawaban diperlukan sebelum mengirim.');
  if (input.website !== '') fail_('INVALID_PAYLOAD', 'Kiriman tidak dapat diproses. Muat ulang formulir.');
  if (typeof input.suggestion !== 'string' || input.suggestion.length > 1500 || input.suggestion.indexOf('\u0000') !== -1) {
    fail_('INVALID_SUGGESTION', 'Saran dibatasi sampai 1.500 karakter dan tidak boleh memuat karakter tidak valid.');
  }
  const startedAt = parseIso_(input.startedAt);
  const submittedAt = parseIso_(input.clientSubmittedAt);
  if (!startedAt || !submittedAt || submittedAt.getTime() - startedAt.getTime() < 1000) {
    fail_('INVALID_TIMING', 'Periksa jawaban Anda, lalu kirim kembali.');
  }
  const keys = answerKeys_(mode);
  if (!isObject_(input.answers) || Object.keys(input.answers).length !== keys.length ||
      !keys.every(function (key) { return Object.prototype.hasOwnProperty.call(input.answers, key); })) {
    fail_('INVALID_ANSWERS', 'Daftar jawaban tidak sesuai dengan kuesioner layanan.');
  }
  const answers = {};
  keys.forEach(function (key) {
    const value = input.answers[key];
    const inactive = mode === 'hybrid' && ((input.channel === 'offline' && /b$/.test(key)) || (input.channel === 'online' && /a$/.test(key)));
    if (inactive ? value !== null : !isRating_(value)) {
      fail_('INVALID_ANSWERS', 'Isi setiap pertanyaan aktif dengan nilai 1–4; subpertanyaan di luar kanal layanan harus kosong.');
    }
    answers[key] = value;
  });
  const disabilityTypes = SKM_.disabilityTypes.filter(function (type) { return input.disabilityTypes.indexOf(type) !== -1; });
  return {
    schemaVersion: SKM_.version, surveyId: input.surveyId, submissionId: input.submissionId.toLowerCase(),
    service: input.service, channel: input.channel, serviceDate: input.serviceDate, respondentName: input.respondentName.trim(),
    ageGroup: input.ageGroup, gender: input.gender, education: input.education,
    occupation: input.occupation, occupationOther: input.occupationOther.trim(),
    disability: input.disability, disabilityTypes: disabilityTypes, answers: answers,
    suggestion: input.suggestion.trim(), consent: true, website: '',
    startedAt: startedAt.toISOString(), clientSubmittedAt: submittedAt.toISOString()
  };
}

function answerKeys_(mode) {
  const keys = [];
  for (let i = 1; i <= 16; i++) {
    if (mode === 'hybrid' && SKM_.splitQuestions.indexOf(i) !== -1) keys.push('p' + i + 'a', 'p' + i + 'b');
    else keys.push('p' + i);
  }
  return keys;
}

/** Seluruh nilai aktif sudah tervalidasi. Tiga pasangan PPID menjadi rerata aktif per responden. */
function deriveQuestions_(answers, mode) {
  const values = [];
  for (let i = 1; i <= 16; i++) {
    if (mode === 'hybrid' && SKM_.splitQuestions.indexOf(i) !== -1) {
      const active = [answers['p' + i + 'a'], answers['p' + i + 'b']].filter(function (value) { return value !== null; });
      values.push(active.reduce(function (sum, value) { return sum + value; }, 0) / active.length);
    } else values.push(answers['p' + i]);
  }
  return values;
}

function isObject_(value) { return value !== null && typeof value === 'object' && !Array.isArray(value); }
function isId_(value) { return typeof value === 'string' && /^[a-zA-Z0-9][a-zA-Z0-9_-]{0,79}$/.test(value); }
function isRating_(value) { return typeof value === 'number' && Number.isInteger(value) && value >= 1 && value <= 4; }
function assertProfileChoice_(value, choices) {
  if (typeof value !== 'string' || choices.indexOf(value) === -1) fail_('INVALID_PROFILE', 'Lengkapi profil responden menggunakan pilihan yang tersedia.');
}
function isDate_(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(value + 'T00:00:00Z');
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value;
}
function parseIso_(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d{1,3})?Z$/.test(value)) return null;
  const date = new Date(value);
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 19) === value.slice(0, 19) ? date : null;
}
function digest_(value) {
  return Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, JSON.stringify(value), Utilities.Charset.UTF_8)
    .map(function (byte) { return ('0' + (byte & 255).toString(16)).slice(-2); }).join('');
}
function sheetText_(value) {
  const text = String(value);
  return /^[\s\uFEFF]*[=+@-]/.test(text) ? "'" + text : text;
}
function toRow_(payload, config, received, receipt, fingerprint) {
  const mode = config.modes[payload.service];
  const row = [received, payload.submissionId, receipt, sheetText_(payload.surveyId), payload.service,
    mode, payload.channel, new Date(payload.serviceDate + 'T00:00:00Z'), payload.ageGroup,
    payload.gender, payload.education, payload.occupation, sheetText_(payload.occupationOther),
    payload.disability, payload.disabilityTypes.join(', ')];
  deriveQuestions_(payload.answers, mode).forEach(function (value) { row.push(value); });
  SKM_.rawSubKeys.forEach(function (key) {
    row.push(mode === 'hybrid' && payload.answers[key] !== null ? payload.answers[key] : '');
  });
  return row.concat([sheetText_(payload.suggestion), true, new Date(payload.startedAt), new Date(payload.clientSubmittedAt), fingerprint, sheetText_(payload.respondentName)]);
}
function ensureColumns_(sheet, needed) {
  if (sheet.getMaxColumns() < needed) sheet.insertColumnsAfter(sheet.getMaxColumns(), needed - sheet.getMaxColumns());
}
function assertHeaders_(sheet) {
  if (sheet.getMaxColumns() < SKM_.headers.length) fail_('SCHEMA_MISMATCH', 'Penyimpanan belum memakai 43 kolom versi 2. Hubungi pengelola layanan.');
  const headers = sheet.getRange(1, 1, 1, SKM_.headers.length).getValues()[0];
  if (!headers || !SKM_.headers.every(function (value, index) { return headers[index] === value; })) {
    fail_('SCHEMA_MISMATCH', 'Struktur penyimpanan tidak sesuai versi 2. Pengelola perlu menyiapkan spreadsheet yang benar.');
  }
}
function findSubmission_(sheet, submissionId) {
  if (sheet.getLastRow() < 2) return null;
  const match = sheet.getRange(2, 2, sheet.getLastRow() - 1, 1)
    .createTextFinder(submissionId).matchEntireCell(true).useRegularExpression(false).findNext();
  return match ? sheet.getRange(match.getRow(), 1, 1, SKM_.headers.length).getValues()[0] : null;
}
function columnName_(number) {
  let name = '';
  while (number > 0) { number--; name = String.fromCharCode(65 + number % 26) + name; number = Math.floor(number / 26); }
  return name;
}

/** Rumus sel dapat diperiksa tanpa mengakses akun Google; digunakan langsung oleh writeSummary_. */
function serviceSummaryFormulas_(start, service) {
  const formulas = {};
  const firstQuestion = start + 5;
  const firstElement = firstQuestion;
  const common = 'DataSistem!$D$2:$D,$B$3,DataSistem!$E$2:$E,$B$' + (start + 1) +
    ',DataSistem!$H$2:$H,">="&$B$4,DataSistem!$H$2:$H,"<="&$E$4';
  formulas['B' + (start + 2)] = '=COUNTIFS(' + common + ')';
  formulas['E' + (start + 2)] = service.minimum ?
    '=IF(B' + (start + 2) + '=0,"Belum ada jawaban",IF(B' + (start + 2) + '>=' + service.minimum + ',"Minimum terpenuhi","Belum mencapai ' + service.minimum + '"))' :
    '=IF(B' + (start + 2) + '=0,"Belum ada jawaban","Tidak ditetapkan minimum")';
  for (let p = 1; p <= 16; p++) {
    const row = firstQuestion + p - 1;
    const column = columnName_(15 + p);
    const range = 'DataSistem!$' + column + '$2:$' + column;
    formulas['B' + row] = '=COUNTIFS(' + common + ',' + range + ',">=1",' + range + ',"<=4")';
    formulas['C' + row] = '=IF(B' + row + '=0,"",AVERAGEIFS(' + range + ',' + common + ',' + range + ',">=1",' + range + ',"<=4"))';
  }
  SKM_.groups.forEach(function (group, index) {
    const refs = group.questions.map(function (p) { return 'C' + (firstQuestion + p - 1); }).join(',');
    formulas['G' + (firstElement + index)] = '=IF(COUNT(' + refs + ')=' + group.questions.length + ',AVERAGE(' + refs + '),"")';
  });
  const elementRange = 'G' + firstElement + ':G' + (firstElement + 8);
  const raw = 'B' + (start + 22);
  formulas[raw] = '=IF(COUNT(' + elementRange + ')=9,AVERAGE(' + elementRange + '),"")';
  formulas['B' + (start + 23)] = '=IF(ISNUMBER(' + raw + '),' + raw + '*25,"")';
  formulas['B' + (start + 24)] = '=IF(ISNUMBER(' + raw + '),IF(' + raw + '>=3.5324,"A",IF(' + raw + '>=3.0644,"B",IF(' + raw + '>=2.6,"C",IF(' + raw + '>=1,"D","")))),"")';
  formulas['B' + (start + 25)] = '=IF(ISNUMBER(' + raw + '),IF(' + raw + '>=3.5324,"Sangat baik",IF(' + raw + '>=3.0644,"Baik",IF(' + raw + '>=2.6,"Kurang baik",IF(' + raw + '>=1,"Tidak baik","")))),"")';
  [SKM_.spkp, SKM_.spak].forEach(function (questions, index) {
    const refs = questions.map(function (p) { return 'C' + (firstQuestion + p - 1); }).join(',');
    formulas['B' + (start + 27 + index)] = '=IF(COUNT(' + refs + ')=' + questions.length + ',AVERAGE(' + refs + ')*25,"")';
  });
  return formulas;
}

function writeSummary_(sheet, config) {
  ensureColumns_(sheet, 7);
  sheet.getRange('A1:G1').merge().setValue('REKAP SKM KPU · 16 PERTANYAAN / 9 UNSUR')
    .setBackground('#123f3b').setFontColor('#ffffff').setFontWeight('bold');
  sheet.getRange('A3').setValue('ID survei');
  sheet.getRange('B3').setValue(config.surveyId);
  sheet.getRange('A4').setValue('Periode awal');
  sheet.getRange('B4').setValue(new Date(config.periodStart + 'T00:00:00Z')).setNumberFormat('yyyy-MM-dd');
  sheet.getRange('D4').setValue('Periode akhir');
  sheet.getRange('E4').setValue(new Date(config.periodEnd + 'T00:00:00Z')).setNumberFormat('yyyy-MM-dd');
  sheet.getRange('A6:G6').merge().setValue('Kategori memakai indeks skala 4 berpresisi penuh. Tampilan 2 desimal tidak membulatkan dasar kategori.').setWrap(true);
  sheet.getRange('A7:G7').setValues([['Layanan', 'Jawaban', 'Minimum', 'Kelengkapan', 'IKM 25–100', 'Mutu', 'Kinerja']])
    .setBackground('#dcece8').setFontWeight('bold').setWrap(true);
  SKM_.services.forEach(function (service, index) {
    const start = 18 + 36 * index;
    const overview = 8 + index;
    const firstQuestion = start + 5;
    sheet.getRange(start, 1, 1, 7).merge().setValue(service.label)
      .setBackground('#123f3b').setFontColor('#ffffff').setFontWeight('bold');
    sheet.getRange(start + 1, 1).setValue('ID layanan');
    sheet.getRange(start + 1, 2).setValue(service.id);
    sheet.getRange(start + 1, 4).setValue('Mode kuesioner');
    sheet.getRange(start + 1, 5).setValue(config.modes[service.id]);
    sheet.getRange(start + 2, 1).setValue('Jumlah jawaban');
    sheet.getRange(start + 2, 4).setValue('Kelengkapan target');
    sheet.getRange(start + 4, 1, 1, 3).setValues([['Pertanyaan', 'Jumlah bernilai', 'NRR 1–4']]).setBackground('#dcece8').setFontWeight('bold');
    sheet.getRange(start + 4, 5, 1, 3).setValues([['Unsur', 'Jumlah pertanyaan', 'NRR unsur 1–4']]).setBackground('#dcece8').setFontWeight('bold');
    for (let p = 1; p <= 16; p++) sheet.getRange(firstQuestion + p - 1, 1).setValue('P' + p);
    SKM_.groups.forEach(function (group, i) {
      sheet.getRange(firstQuestion + i, 5).setValue(group.name);
      sheet.getRange(firstQuestion + i, 6).setValue(group.questions.length);
    });
    const labels = { 22: 'Indeks SKM skala 1–4', 23: 'IKM konversi 25–100', 24: 'Mutu pelayanan',
      25: 'Kinerja pelayanan', 27: 'SPKP konversi 25–100', 28: 'SPAK konversi 25–100' };
    Object.keys(labels).forEach(function (offset) { sheet.getRange(start + Number(offset), 1).setValue(labels[offset]); });
    const formulas = serviceSummaryFormulas_(start, service);
    Object.keys(formulas).forEach(function (cell) { sheet.getRange(cell).setFormula(formulas[cell]); });
    sheet.getRange(firstQuestion, 3, 16, 1).setNumberFormat('0.000000');
    sheet.getRange(firstQuestion, 7, 9, 1).setNumberFormat('0.000000');
    sheet.getRange(start + 22, 2).setNumberFormat('0.000000');
    sheet.getRange(start + 23, 2).setNumberFormat('0.00');
    sheet.getRange(start + 27, 2, 2, 1).setNumberFormat('0.00');
    sheet.getRange(start + 22, 1, 4, 2).setBackground('#edf6f3').setFontWeight('bold');
    sheet.getRange(start + 30, 1, 1, 7).merge().setValue('PPID: P11/P12/P16 = rerata subjawaban a/b yang aktif per responden; enam nilai mentah tetap disimpan. Ini keputusan implementasi.').setWrap(true);
    sheet.getRange(start + 31, 1, 1, 7).merge().setValue('Target kelengkapan tidak menghalangi pengiriman. IKM kosong bila data belum lengkap; nilai dengan sedikit responden tetap perlu ditinjau pengelola.').setWrap(true);
    sheet.getRange(start + 32, 1, 1, 7).merge().setValue('NRR 16 pertanyaan → NRR sembilan unsur → rerata sembilan unsur × 25. Rekap administratif, bukan penetapan hasil resmi.').setWrap(true);
    sheet.setRowHeights(start + 30, 3, 40);
    sheet.getRange(overview, 1).setValue(service.label).setWrap(true);
    sheet.getRange(overview, 2).setFormula('=B' + (start + 2));
    sheet.getRange(overview, 3).setValue(service.minimum || 'Tidak ditetapkan');
    sheet.getRange(overview, 4).setFormula('=E' + (start + 2));
    sheet.getRange(overview, 5).setFormula('=IF(ISNUMBER(B' + (start + 23) + '),B' + (start + 23) + ',"")').setNumberFormat('0.00');
    sheet.getRange(overview, 6).setFormula('=B' + (start + 24));
    sheet.getRange(overview, 7).setFormula('=B' + (start + 25));
  });
  sheet.setColumnWidth(1, 340);
  sheet.setColumnWidths(2, 2, 155);
  sheet.setColumnWidth(4, 220);
  sheet.setColumnWidth(5, 300);
  sheet.setColumnWidths(6, 2, 170);
  sheet.getRange('A7:G13').setWrap(true);
  sheet.setRowHeights(8, 6, 48);
  sheet.setFrozenRows(7);
}

function fail_(code, message) {
  const error = new Error(message);
  error.skmCode = code;
  throw error;
}
function json_(value) { return ContentService.createTextOutput(JSON.stringify(value)).setMimeType(ContentService.MimeType.JSON); }
