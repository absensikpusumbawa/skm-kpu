"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const data = require("../public/questionnaires.js");

function filled(mode, channel, score = 4) {
  return Object.fromEntries(data.getQuestions(mode, channel).map(q => [q.id, score]));
}
function close(actual, expected) {
  assert.ok(Math.abs(actual-expected)<1e-10, `${actual} should equal ${expected}`);
}

test("Enam layanan surat TW IV; hanya PPID menggunakan template hybrid", () => {
  assert.deepEqual(data.services.map(s=>s.id),["ppid","pendidikan-pemilih","kerja-sama","pengaduan","data-pemilih","data-parpol"]);
  assert.equal(data.services.filter(s=>s.mode==="hybrid").length,1);
  assert.equal(data.services[0].label,"Layanan Informasi/PPID");
  assert.equal(data.services[5].label,"Layanan Verifikasi dan Pemutakhiran Data Partai Politik");
});
test("Sumber Offline dan Online berisi 16 butir; Hybrid memuat 19 subbutir dalam 16 nomor", () => {
  assert.equal(data.getAllQuestions("offline").length,16);
  assert.equal(data.getAllQuestions("online").length,16);
  const hybrid=data.getAllQuestions("hybrid");
  assert.equal(hybrid.length,19);
  assert.deepEqual(hybrid.filter(q=>q.branch).map(q=>q.number),["11a","11b","12a","12b","16a","16b"]);
  assert.equal(new Set(hybrid.map(q=>q.id)).size,19);
  assert.equal(new Set(hybrid.map(q=>q.number.replace(/[ab]$/,""))).size,16);
});
test("Redaksi sumber dan arah skala dijaga; kecepatan 11b hybrid berbeda dari 11 online", () => {
  const offline=data.getAllQuestions("offline");
  assert.equal(offline.find(q=>q.id==="p1").text,"Informasi pelayanan tersedia melalui media elektronik maupun nonelektronik");
  assert.equal(offline.find(q=>q.id==="p8").text,"Tidak ada pungutan liar (pungli) dalam pelayanan");
  assert.equal(offline.find(q=>q.id==="p14").text,"Pelayanan diberikan tanpa imbalan uang, barang, atau fasilitas di luar aturan");
  assert.deepEqual(offline.find(q=>q.id==="p2").options,["Sangat tidak sesuai","Tidak sesuai","Sesuai","Sangat sesuai"]);
  assert.deepEqual(offline.find(q=>q.id==="p5").options,["Sangat tidak setuju","Tidak setuju","Setuju","Sangat setuju"]);
  assert.deepEqual(data.getAllQuestions("hybrid").find(q=>q.id==="p11b").options,["Sangat tidak cepat","Tidak cepat","Cepat","Sangat cepat"]);
  assert.deepEqual(data.getAllQuestions("online").find(q=>q.id==="p11").options,["Sangat tidak setuju","Tidak setuju","Setuju","Sangat setuju"]);
});
test("Cabang kanal tunggal menampilkan 16 butir dan menormalkan cabang lain menjadi null", () => {
  for (const channel of ["offline","online"]) {
    const visible=data.getQuestions("hybrid",channel);
    assert.equal(visible.length,16);
    assert.equal(visible.filter(q=>q.branch).every(q=>q.branch===channel),true);
    const input={...filled("hybrid",channel),[channel==="offline"?"p11b":"p11a"]:1};
    const normalized=data.normalizeAnswers("hybrid",channel,input);
    assert.equal(Object.keys(normalized).length,19);
    assert.equal(Object.values(normalized).filter(v=>v===null).length,3);
    assert.equal(normalized[channel==="offline"?"p11b":"p11a"],null);
    assert.equal(input[channel==="offline"?"p11b":"p11a"],1);
    const composite=data.compositeAnswers("hybrid",channel,normalized);
    assert.equal(Object.keys(composite).length,16);
    assert.equal(composite.p11,4);
  }
});
test("Null aktif, skor di luar batas, pecahan, dan metode yang tidak sah ditolak", () => {
  for (const invalid of [null,0,5,2.5,"4",undefined]) {
    assert.throws(()=>data.normalizeAnswers("offline","offline",{...filled("offline","offline"),p1:invalid}));
  }
  assert.throws(()=>data.getQuestions("invalid","offline"));
  assert.throws(()=>data.getQuestions("offline","online"));
  assert.throws(()=>data.aggregateResponses([{mode:"hybrid",channel:"hybrid",answers:filled("hybrid","offline")}]))
});
test("Gabungan hybrid merata-ratakan pasangan aktif sebelum agregasi per pertanyaan", () => {
  const both=filled("hybrid","hybrid");
  Object.assign(both,{p11a:1,p11b:4,p12a:2,p12b:4,p16a:1,p16b:3});
  const composite=data.compositeAnswers("hybrid","hybrid",both);
  assert.equal(composite.p11,2.5); assert.equal(composite.p12,3); assert.equal(composite.p16,2);
  const online=filled("hybrid","online",4);
  const total=data.aggregateResponses([{mode:"hybrid",channel:"hybrid",answers:both},{mode:"hybrid",channel:"online",answers:online}]);
  assert.equal(total.count,2); assert.equal(total.questionMeans.p11,3.25); assert.equal(total.questionMeans.p12,3.5); assert.equal(total.questionMeans.p16,3);
});
test("IKM menimbang sama sembilan unsur, tidak merata-ratakan 16 pertanyaan", () => {
  const answers=filled("offline","offline");
  answers.p7=1; answers.p8=1; answers.p9=1;
  const score=data.aggregateResponses([{mode:"offline",channel:"offline",answers}]);
  assert.equal(score.elementMeans.U4,1);
  assert.equal(score.elementMeans.U2,4);
  close(score.ikmScale4,33/9);
  close(score.ikm,91.66666666666667);
  assert.notEqual(score.ikm,85.9375);
  assert.equal(score.category,"A");
});
test("SPKP dan SPAK memakai 11 dan 5 item, tanpa pembalikan nilai pernyataan anti korupsi", () => {
  const answers=filled("offline","offline");
  for(const id of ["p5","p8","p9","p13","p14"]) answers[id]=1;
  const score=data.aggregateResponses([{mode:"offline",channel:"offline",answers}]);
  assert.equal(score.spkp,100); assert.equal(score.spak,25);
});
test("Kategori mengikuti presisi mentah sumber, bukan tampilan dibulatkan", () => {
  assert.equal(data.classifyScore(3.53239),"B");
  assert.equal(Number((3.53239*25).toFixed(2)),88.31);
  assert.equal(data.classifyScore(3.5324),"A");
  assert.equal(data.classifyScore(3.06439),"C");
  assert.equal(data.classifyScore(3.0644),"B");
  assert.equal(data.classifyScore(2.59999),"D");
  assert.equal(data.classifyScore(2.6),"C");
  assert.equal(data.classifyScore(1),"D"); assert.equal(data.classifyScore(4),"A");
  for(const invalid of [null,0,5,NaN,Infinity,"4"]) assert.equal(data.classifyScore(invalid),null);
});
test("Belum ada responden menghasilkan indeks kosong, bukan nilai nol atau kategori", () => {
  const result=data.aggregateResponses([]);
  assert.equal(result.count,0); assert.equal(result.ikm,null); assert.equal(result.category,null);
  assert.equal(Object.values(result.questionMeans).every(v=>v===null),true);
  assert.equal(Object.values(result.elementMeans).every(v=>v===null),true);
});
