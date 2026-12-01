const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const crypto = require('node:crypto');

const source = fs.readFileSync(path.join(__dirname, '..', 'backend', 'Code.gs'), 'utf8');
const NOW = Date.parse('2026-12-01T04:00:00.000Z');
const defaultModes = { ppid: 'hybrid', 'pendidikan-pemilih': 'offline', 'kerja-sama': 'offline',
  pengaduan: 'offline', 'data-pemilih': 'offline', 'data-parpol': 'offline' };
function samplePayload(changes = {}) {
  return {
    schemaVersion: 2, surveyId: 'skm-kpu-tw4-2026',
    submissionId: 'c4421285-8b16-488a-a87f-d0f8af7cf2c0',
    service: 'pendidikan-pemilih', channel: 'offline', serviceDate: '2026-11-25', respondentName: 'Responden Uji',
    ageGroup: '26-34', gender: 'perempuan', education: 'd4-s1', occupation: 'asn',
    occupationOther: '', disability: 'tidak', disabilityTypes: [],
    answers: Object.fromEntries(Array.from({ length: 16 }, (_, i) => ['p' + (i + 1), 4])),
    suggestion: 'Mohon tambah kursi tunggu.', consent: true, website: '',
    startedAt: new Date(NOW - 60000).toISOString(), clientSubmittedAt: new Date(NOW).toISOString(),
    ...changes
  };
}
function ppidPayload(channel = 'hybrid') {
  const payload = samplePayload({ service: 'ppid', channel });
  const pairs = { 11: [4, 2], 12: [1, 3], 16: [2, 4] };
  for (const [question, values] of Object.entries(pairs)) {
    delete payload.answers['p' + question];
    payload.answers['p' + question + 'a'] = channel === 'online' ? null : values[0];
    payload.answers['p' + question + 'b'] = channel === 'offline' ? null : values[1];
  }
  return payload;
}
function harness(options = {}) {
  const stats = { attempts: 0, releases: 0, appends: 0, flushes: 0, opens: 0 };
  const properties = { SPREADSHEET_ID: 'test-sheet-id', SURVEY_ID: 'skm-kpu-tw4-2026',
    PERIOD_START: '2026-10-01', PERIOD_END: '2026-12-31', SERVICE_MODES: JSON.stringify(defaultModes), ...options.properties };
  let locked = false;
  let remainingFlushFailures = options.flushFailures || 0;
  let rows;
  let onAppend;
  const sheet = {
    getLastRow() { return rows.length; },
    getMaxColumns() { return options.maxColumns || 43; },
    getRange(row, column, count = 1, width = 1) {
      return {
        getValues() { return rows.slice(row - 1, row - 1 + count).map(entry => entry.slice(column - 1, column - 1 + width)); },
        createTextFinder(id) {
          return {
            matchEntireCell() { return this; }, useRegularExpression() { return this; },
            findNext() {
              const index = rows.findIndex((entry, i) => i >= row - 1 && i < row - 1 + count && entry[column - 1] === id);
              return index < 0 ? null : { getRow() { return index + 1; } };
            }
          };
        }
      };
    },
    appendRow(row) {
      stats.appends++;
      if (options.appendFailure) throw new Error('SECRET_INTERNAL_STORAGE_ERROR');
      if (onAppend) onAppend();
      rows.push(Array.from(row));
    }
  };
  class FixedDate extends Date {
    constructor(...args) { super(...(args.length ? args : [options.now || NOW])); }
    static now() { return options.now || NOW; }
  }
  const sandbox = {
    Date: FixedDate,
    PropertiesService: { getScriptProperties() { return { getProperty(key) { return properties[key] ?? null; } }; } },
    ContentService: { MimeType: { JSON: 'application/json' }, createTextOutput(text) { return { text, setMimeType(mime) { this.mime = mime; return this; } }; } },
    LockService: { getScriptLock() { return {
      tryLock() { stats.attempts++; if (options.busy || locked) return false; locked = true; return true; },
      releaseLock() { stats.releases++; locked = false; }
    }; } },
    SpreadsheetApp: {
      openById(id) { assert.equal(id, 'test-sheet-id'); stats.opens++; return { getSheetByName(name) { return name === 'DataSistem' && !options.missingSheet ? sheet : null; } }; },
      flush() { stats.flushes++; if (remainingFlushFailures > 0) { remainingFlushFailures--; throw new Error('SECRET_FLUSH_FAILURE'); } }
    },
    Utilities: {
      DigestAlgorithm: { SHA_256: 'SHA_256' }, Charset: { UTF_8: 'UTF_8' },
      computeDigest(algorithm, value) { assert.equal(algorithm, 'SHA_256'); return Array.from(crypto.createHash('sha256').update(value, 'utf8').digest(), byte => byte > 127 ? byte - 256 : byte); },
      formatDate(date, timeZone) { return new Intl.DateTimeFormat('en-CA', { timeZone, year: 'numeric', month: '2-digit', day: '2-digit' }).format(date); }
    }
  };
  vm.createContext(sandbox);
  vm.runInContext(source, sandbox, { filename: 'Code.gs' });
  rows = [Array.from(vm.runInContext('SKM_.headers', sandbox))];
  return { sandbox, stats, rows, properties,
    constants: JSON.parse(vm.runInContext('JSON.stringify(SKM_)', sandbox)),
    setOnAppend(callback) { onAppend = callback; },
    post(payload) { return JSON.parse(sandbox.doPost({ parameter: { payload: typeof payload === 'string' ? payload : JSON.stringify(payload) } }).text); }
  };
}

// Evaluate the numeric formulas generated for actual Rekap cells, using supplied P means.
// This covers cell references and aggregation, but is not a live Google Sheets engine.
function summaryEvaluator(formulas, supplied) {
  const cache = { ...supplied };
  const numeric = values => values.flat(Infinity).filter(value => typeof value === 'number' && Number.isFinite(value));
  const range = (from, to) => {
    const a = /^([A-Z]+)(\d+)$/.exec(from), b = /^([A-Z]+)(\d+)$/.exec(to);
    assert.equal(a[1], b[1]);
    return Array.from({ length: Number(b[2]) - Number(a[2]) + 1 }, (_, i) => value(a[1] + (Number(a[2]) + i)));
  };
  function value(cell) {
    if (Object.hasOwn(cache, cell)) return cache[cell];
    assert.ok(formulas[cell], `Missing formula ${cell}`);
    const expression = formulas[cell].slice(1)
      .replace(/([A-Z]+\d+)(?::([A-Z]+\d+))?/g, (_, from, to) => to ? `R("${from}","${to}")` : `V("${from}")`)
      .replace(/(?<![<>=!])=(?!=)/g, '===');
    cache[cell] = Function('IF', 'COUNT', 'AVERAGE', 'ISNUMBER', 'V', 'R', `return ${expression}`)(
      (condition, yes, no) => condition ? yes : no,
      (...items) => numeric(items).length,
      (...items) => { const numbers = numeric(items); return numbers.reduce((a, b) => a + b, 0) / numbers.length; },
      item => typeof item === 'number' && Number.isFinite(item), value, range);
    return cache[cell];
  }
  return value;
}

test('16 pertanyaan layanan offline disimpan sebagai 43 kolom, baru sukses setelah flush', () => {
  const h = harness(), payload = samplePayload(), response = h.post(payload);
  assert.equal(Object.keys(payload).length, 20);
  assert.equal(response.ok, true);
  assert.match(response.receipt, /^SKM-[0-9A-F]{16}$/);
  assert.equal(h.rows.length, 2);
  assert.equal(h.rows[1].length, 43);
  assert.equal(h.rows[1][42], 'Responden Uji');
  assert.equal(h.rows[1][5], 'offline');
  assert.deepEqual(h.rows[1].slice(15, 31), Array(16).fill(4));
  assert.deepEqual(h.rows[1].slice(31, 37), Array(6).fill(''));
  assert.equal(h.rows[1][7].toISOString(), '2026-11-25T00:00:00.000Z');
  assert.deepEqual(h.stats, { attempts: 1, releases: 1, appends: 1, flushes: 1, opens: 1 });
});

test('PPID hybrid menyimpan 19 subjawaban, 16 P turunan, serta enam nilai mentah', () => {
  const h = harness(), payload = ppidPayload();
  assert.equal(Object.keys(payload.answers).length, 19);
  assert.equal(h.post(payload).ok, true);
  const row = h.rows[1];
  assert.equal(row[5], 'hybrid');
  assert.equal(row[25], 3); // P11 = (4 + 2) / 2
  assert.equal(row[26], 2); // P12 = (1 + 3) / 2
  assert.equal(row[30], 3); // P16 = (2 + 4) / 2
  assert.deepEqual(row.slice(31, 37), [4, 2, 1, 3, 2, 4]);
});

test('PPID offline hanya sub a aktif; online hanya sub b aktif; null tidak menjadi nol', () => {
  for (const [channel, expected, raw] of [
    ['offline', [4, 1, 2], [4, '', 1, '', 2, '']],
    ['online', [2, 3, 4], ['', 2, '', 3, '', 4]]
  ]) {
    const h = harness();
    assert.equal(h.post(ppidPayload(channel)).ok, true);
    assert.deepEqual([h.rows[1][25], h.rows[1][26], h.rows[1][30]], expected);
    assert.deepEqual(h.rows[1].slice(31, 37), raw);
  }
});

test('PPID harus memakai 19 kunci tepat dan setiap sub tidak aktif wajib null', () => {
  const invalid = [samplePayload({ service: 'ppid' })];
  const missing = ppidPayload('offline'); delete missing.answers.p12b; invalid.push(missing);
  const activeNull = ppidPayload('online'); activeNull.answers.p11b = null; invalid.push(activeNull);
  const inactiveFilled = ppidPayload('offline'); inactiveFilled.answers.p16b = 4; invalid.push(inactiveFilled);
  const genericExtra = ppidPayload(); genericExtra.answers.p11 = 4; invalid.push(genericExtra);
  for (const payload of invalid) assert.equal(harness().post(payload).error.code, 'INVALID_ANSWERS');
});

test('lima layanan non-PPID menolak kanal yang tidak sama dengan mode; online dapat dikonfigurasi', () => {
  for (const service of Object.keys(defaultModes).filter(id => id !== 'ppid')) {
    for (const channel of ['online', 'hybrid']) assert.equal(harness().post(samplePayload({ service, channel })).error.code, 'INVALID_CHANNEL');
  }
  const online = harness({ properties: { SERVICE_MODES: JSON.stringify({ ...defaultModes, 'kerja-sama': 'online' }) } });
  assert.equal(online.post(samplePayload({ service: 'kerja-sama', channel: 'online' })).ok, true);
  assert.equal(online.rows[1][5], 'online');
  assert.equal(online.post(samplePayload({ service: 'kerja-sama', channel: 'offline' })).error.code, 'INVALID_CHANNEL');
  for (const modes of [{ ...defaultModes, ppid: 'offline' }, { ...defaultModes, pengaduan: 'hybrid' }]) {
    assert.equal(harness({ properties: { SERVICE_MODES: JSON.stringify(modes) } }).post(samplePayload()).error.code, 'NOT_CONFIGURED');
  }
});

test('nilai mentah harus integer 1–4; tidak ada NA umum, null umum, atau kunci tambahan', () => {
  for (const invalid of [null, 0, 5, 2.5, '4', 'na', true]) {
    const payload = samplePayload(); payload.answers.p1 = invalid;
    assert.equal(harness().post(payload).error.code, 'INVALID_ANSWERS');
  }
  const missing = samplePayload(); delete missing.answers.p16;
  assert.equal(harness().post(missing).error.code, 'INVALID_ANSWERS');
  const extra = samplePayload(); extra.answers.p17 = 4;
  assert.equal(harness().post(extra).error.code, 'INVALID_ANSWERS');
});

test('profil wajib mengikuti pilihan sumber; pekerjaan lainnya hanya diisi bila relevan', () => {
  for (const changes of [
    { ageGroup: '' }, { ageGroup: '26-35' }, { gender: 'tidak-menyebutkan' },
    { education: 'sarjana' }, { occupation: '' }, { occupation: 'lainnya' },
    { occupation: 'lainnya', occupationOther: ' '.repeat(3) },
    { occupation: 'lainnya', occupationOther: 'x'.repeat(101) }, { occupationOther: 'Tidak relevan' }
  ]) assert.equal(harness().post(samplePayload(changes)).error.code, 'INVALID_PROFILE');
  const h = harness();
  assert.equal(h.post(samplePayload({ occupation: 'lainnya', occupationOther: ' Pekerja seni ' })).ok, true);
  assert.equal(h.rows[1][12], 'Pekerja seni');
});

test('ragam disabilitas wajib bila ya, kosong bila tidak, tidak boleh duplikat atau tidak dikenal', () => {
  for (const changes of [
    { disability: '' }, { disability: 'ya' }, { disabilityTypes: ['fisik'] },
    { disability: 'ya', disabilityTypes: ['fisik', 'fisik'] },
    { disability: 'ya', disabilityTypes: ['lainnya'] }, { disability: 'ya', disabilityTypes: 'fisik' }
  ]) assert.equal(harness().post(samplePayload(changes)).error.code, 'INVALID_DISABILITY');
  const h = harness();
  assert.equal(h.post(samplePayload({ disability: 'ya', disabilityTypes: ['sensorik', 'fisik'] })).ok, true);
  assert.equal(h.rows[1][14], 'fisik, sensorik');
});

test('tanggal wajib dalam TW4, valid, dan tidak melewati hari ini menurut WITA', () => {
  for (const serviceDate of ['', '2026-09-30', '2027-01-01', '2026-12-02', '2026-11-31', '25/11/2026']) {
    assert.equal(harness().post(samplePayload({ serviceDate })).error.code, 'INVALID_DATE');
  }
  for (const serviceDate of ['2026-10-01', '2026-12-01']) assert.equal(harness().post(samplePayload({ serviceDate })).ok, true);
  const boundary = harness({ now: Date.parse('2026-11-30T20:00:00Z') }); // 1 Desember 04:00 WITA
  assert.equal(boundary.post(samplePayload({ serviceDate: '2026-12-01' })).ok, true);
  const alteredPeriod = harness({ properties: { PERIOD_START: '2026-11-01', PERIOD_END: '2026-11-30' } });
  assert.equal(alteredPeriod.post(samplePayload({ serviceDate: '2026-10-31' })).error.code, 'INVALID_DATE');
  assert.equal(alteredPeriod.post(samplePayload({ serviceDate: '2026-11-25' })).ok, true);
});

test('retry identik termasuk urutan kunci/ragam berbeda tidak membuat duplikasi', () => {
  const h = harness(), payload = ppidPayload();
  payload.disability = 'ya'; payload.disabilityTypes = ['fisik', 'sensorik'];
  const first = h.post(payload);
  const reordered = Object.fromEntries(Object.entries(payload).reverse());
  reordered.answers = Object.fromEntries(Object.entries(payload.answers).reverse());
  reordered.disabilityTypes = ['sensorik', 'fisik'];
  const second = h.post(reordered);
  assert.equal(second.ok, true); assert.equal(second.duplicate, true);
  assert.equal(second.receipt, first.receipt);
  assert.equal(h.rows.length, 2); assert.equal(h.stats.appends, 1); assert.equal(h.stats.flushes, 2);
});

test('ID sama dengan isi berbeda ditolak tanpa menimpa jawaban', () => {
  const h = harness(), payload = samplePayload();
  assert.equal(h.post(payload).ok, true);
  assert.equal(h.post({ ...payload, suggestion: 'Isi diubah' }).error.code, 'ID_CONFLICT');
  assert.equal(h.rows.length, 2); assert.equal(h.rows[1][37], payload.suggestion);
});

test('lock menghalangi penulisan bersamaan; retry sesudahnya tetap idempoten', () => {
  const h = harness(), payload = samplePayload(); let competing;
  h.setOnAppend(() => { competing = h.post(payload); });
  assert.equal(h.post(payload).ok, true);
  assert.equal(competing.error.code, 'BUSY');
  assert.equal(h.post(payload).duplicate, true);
  assert.equal(h.rows.length, 2);
});

test('append gagal tidak menghasilkan sukses; error internal tidak dibocorkan dan lock dilepas', () => {
  const h = harness({ appendFailure: true }), response = h.post(samplePayload());
  assert.equal(response.ok, false); assert.equal(response.error.code, 'STORAGE_ERROR');
  assert.equal(h.rows.length, 1); assert.equal(h.stats.releases, 1);
  assert.equal(JSON.stringify(response).includes('SECRET'), false);
});

test('flush gagal sesudah append: retry mengonfirmasi tanpa baris tambahan', () => {
  const h = harness({ flushFailures: 1 }), payload = samplePayload();
  assert.equal(h.post(payload).error.code, 'STORAGE_ERROR');
  assert.equal(h.rows.length, 2);
  const retry = h.post(payload);
  assert.equal(retry.ok, true); assert.equal(retry.duplicate, true);
  assert.equal(h.rows.length, 2); assert.equal(h.stats.appends, 1);
});

test('saran dan pekerjaan lainnya yang menyerupai formula dinetralkan', () => {
  for (const text of ['=IMPORTXML("https://example.com","//x")', '+SUM(1,2)', '-1+2', '@SUM(A1:A2)', '\t =1+1']) {
    const h = harness();
    assert.equal(h.post(samplePayload({ suggestion: text, occupation: 'lainnya', occupationOther: text })).ok, true);
    assert.equal(h.rows[1][12], "'" + text.trim());
    assert.equal(h.rows[1][37], "'" + text.trim());
  }
});

test('payload rusak, schema lama, consent/honeypot/timing/saran tidak valid ditolak tanpa write', () => {
  const payload = samplePayload();
  for (const invalid of [
    '{', 'null', '[]', 'x'.repeat(12001),
    { ...payload, schemaVersion: 1 }, { ...payload, respondentName: '' }, { ...payload, respondentName: 'a\nb' }, { ...payload, surveyId: 'skm-2026' },
    { ...payload, consent: false }, { ...payload, website: 'spam' },
    { ...payload, service: 'informasi' }, { ...payload, suggestion: 'x'.repeat(1501) },
    { ...payload, startedAt: payload.clientSubmittedAt }, { ...payload, tambahan: 'x' }
  ]) {
    const h = harness(); assert.equal(h.post(invalid).ok, false); assert.equal(h.stats.appends, 0);
  }
});

test('struktur lama, tab hilang, dan konfigurasi tidak lengkap diblokir tanpa overwrite', () => {
  for (const options of [{ maxColumns: 26 }, { missingSheet: true }, { properties: { SPREADSHEET_ID: '' } },
    { properties: { PERIOD_START: '2026-12-31', PERIOD_END: '2026-10-01' } }]) {
    const h = harness(options); assert.equal(h.post(samplePayload()).ok, false); assert.equal(h.rows.length, 1);
  }
  const h = harness(); h.rows[0][25] = 'Kolom berubah';
  assert.equal(h.post(samplePayload()).error.code, 'SCHEMA_MISMATCH');
});

test('rumus Rekap memakai 16 NRR P menuju 9 NRR unsur: contoh pembeda memberi 91,6667', () => {
  const h = harness(), start = 18;
  const formulas = h.sandbox.serviceSummaryFormulas_(start, h.constants.services[0]);
  const supplied = Object.fromEntries(Array.from({ length: 16 }, (_, i) => ['C' + (start + 5 + i), i >= 6 && i <= 8 ? 1 : 4]));
  const evaluate = summaryEvaluator(formulas, supplied);
  assert.ok(Math.abs(evaluate('B40') - 11 / 3) < 1e-12);
  assert.ok(Math.abs(evaluate('B41') - 91.66666666666667) < 1e-10);
  assert.notEqual(evaluate('B41'), 85.9375);
  assert.equal(evaluate('B42'), 'A');
  assert.ok(Math.abs(evaluate('B45') - (41 / 11) * 25) < 1e-10); // SPKP: 1 rendah dari 11.
  assert.equal(evaluate('B46'), 70); // SPAK: P8 dan P9 rendah dari 5.
  assert.match(formulas.C23, /DataSistem!\$D\$2:\$D,\$B\$3/);
  assert.match(formulas.C23, /DataSistem!\$E\$2:\$E,\$B\$19/);
  assert.match(formulas.C23, /DataSistem!\$H\$2:\$H/);
});

test('kategori memakai raw4 full precision, tanpa pembulatan sebelum batas', () => {
  const h = harness(), formulas = h.sandbox.serviceSummaryFormulas_(18, h.constants.services[0]);
  for (const [raw, category] of [[4, 'A'], [3.5324, 'A'], [3.532399999, 'B'], [3.0644, 'B'], [3.064399999, 'C'], [2.6, 'C'], [2.599999999, 'D'], [1, 'D']]) {
    assert.equal(summaryEvaluator(formulas, { B40: raw })('B42'), category, String(raw));
  }
  assert.equal(Object.values(formulas).some(formula => formula.includes('ROUND(')), false);
});

test('rekap kosong atau satu P belum lengkap tidak menampilkan IKM/kategori palsu', () => {
  const h = harness(), formulas = h.sandbox.serviceSummaryFormulas_(18, h.constants.services[0]);
  for (const supplied of [Object.fromEntries(Array.from({ length: 16 }, (_, i) => ['C' + (23 + i), ''])),
    Object.fromEntries(Array.from({ length: 16 }, (_, i) => ['C' + (23 + i), i === 15 ? '' : 4]))]) {
    const evaluate = summaryEvaluator(formulas, supplied);
    assert.equal(evaluate('B40'), ''); assert.equal(evaluate('B41'), ''); assert.equal(evaluate('B42'), '');
  }
});

test('minimum 15 hanya status kelengkapan, pengaduan tanpa minimum, kiriman pertama tetap diterima', () => {
  const h = harness();
  assert.deepEqual(h.constants.services.map(service => service.minimum), [15, 15, 15, 0, 15, 15]);
  for (const service of h.constants.services) {
    const formulas = h.sandbox.serviceSummaryFormulas_(18, service);
    assert.equal(summaryEvaluator(formulas, { B20: 0 })('E20'), 'Belum ada jawaban');
    assert.equal(summaryEvaluator(formulas, { B20: 1 })('E20'), service.id === 'pengaduan' ? 'Tidak ditetapkan minimum' : 'Belum mencapai 15');
    if (service.minimum) assert.equal(summaryEvaluator(formulas, { B20: 15 })('E20'), 'Minimum terpenuhi');
  }
  assert.equal(h.post(samplePayload()).ok, true);
});

test('doGet hanya status schema v2; tidak membaca atau membeberkan jawaban', () => {
  const h = harness();
  assert.deepEqual(JSON.parse(h.sandbox.doGet().text), { ok: true, service: 'skm', schemaVersion: 2 });
  assert.equal(h.stats.opens, 0);
});
