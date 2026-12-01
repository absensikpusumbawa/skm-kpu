"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const core = require("../public/core.js");
const data = require("../public/questionnaires.js");
const endpoint = "https://script.google.com/macros/s/EXAMPLE_DEPLOYMENT_ID/exec";
const payload = {submissionId:"c952d8d7-7dcb-4fcf-9e7a-06056634947b", answers:Object.fromEntries(core.questions.map(q=>[q.id,4]))};
test("Semua pertanyaan aktif harus mendapat nilai bulat 1–4; null bukan jawaban", () => {
  assert.equal(core.answeredCount({p1:null,p2:4,p3:0,p4:"4",p5:2.5}),1);
  assert.notEqual(core.validateAnswers({p1:4}),"");
  assert.notEqual(core.validateAnswers(Object.fromEntries(core.questions.map(q=>[q.id,null]))),"");
  assert.notEqual(core.validateAnswers({...payload.answers,p8:null}),"");
  assert.equal(core.validateAnswers(payload.answers),"");
  assert.equal(core.answeredCount(null),0);
});
test("Validasi menghitung 16 atau 19 butir menurut kanal PPID yang aktif", () => {
  const online = data.getQuestions("hybrid", "online");
  const answers = Object.fromEntries(online.map(q=>[q.id,3]));
  assert.equal(core.answeredCount(answers,online),16);
  assert.equal(core.validateAnswers(answers,online),"");
  assert.notEqual(core.validateAnswers(answers,data.getQuestions("hybrid","hybrid")),"");
});
test("Endpoint harus deployment HTTPS Apps Script /exec, bukan URL acak atau /dev", () => {
  assert.equal(core.validEndpoint(endpoint),true);
  for (const invalid of ["", "https://script.google.com.evil.test/macros/s/a/exec", "http://script.google.com/macros/s/a/exec", "https://script.google.com/macros/s/a/dev", "javascript:alert(1)"]) assert.equal(core.validEndpoint(invalid),false);
});
test("Request dapat dibaca, dikonfirmasi dengan ID cocok, dan tidak memakai no-cors", async () => {
  let request;
  const result = await core.sendSubmission(endpoint,payload,async (url,options)=>{
    request=options; assert.equal(url,endpoint);
    return {ok:true,json:async()=>({ok:true,submissionId:payload.submissionId,receipt:"SKM-ABC123DEF456ABCD"})};
  });
  assert.equal(result.receipt,"SKM-ABC123DEF456ABCD");
  assert.equal(request.mode,"cors"); assert.equal(request.credentials,"omit");
  assert.deepEqual(JSON.parse(request.body.get("payload")),payload);
  assert.equal(request.headers,undefined);
});
test("Jawaban HTTP gagal atau respons opaque tidak pernah dianggap berhasil", async () => {
  for (const response of [{ok:false,status:503},{ok:false,status:0,type:"opaque"}]) {
    await assert.rejects(core.sendSubmission(endpoint,payload,async()=>response),error=>error.uncertain===true);
  }
});
test("Halaman login/HTML dan respons ID lain tidak boleh menampilkan sukses", async () => {
  await assert.rejects(core.sendSubmission(endpoint,payload,async()=>({ok:true,json:async()=>{throw new Error("not json");}})),error=>error.code==="RESPONSE"&&error.uncertain);
  await assert.rejects(core.sendSubmission(endpoint,payload,async()=>({ok:true,json:async()=>({ok:true,submissionId:"other",receipt:"SKM-123456ABCDEF"})})),error=>error.code==="MISMATCH"&&error.uncertain);
});
test("Timeout dan kegagalan jaringan mempertahankan payload untuk retry idempoten", async () => {
  await assert.rejects(core.sendSubmission(endpoint,payload,async()=>{throw new TypeError("Failed to fetch");}),error=>error.code==="NETWORK"&&error.uncertain);
  await assert.rejects(core.sendSubmission(endpoint,payload,(_url,{signal})=>new Promise((_resolve,reject)=>signal.addEventListener("abort",()=>reject(new Error("abort")))),10),error=>error.uncertain);
});
test("Server belum mengonfirmasi berarti gagal, sekalipun HTTP 200", async () => {
  await assert.rejects(core.sendSubmission(endpoint,payload,async()=>({ok:true,json:async()=>({ok:false,error:{code:"INTERNAL",message:"private details"}})})),error=>error.uncertain&&!error.message.includes("private details"));
  await assert.rejects(core.sendSubmission(endpoint,payload,async()=>({ok:true,json:async()=>({ok:false,error:{code:"VALIDATION"}})})),error=>!error.uncertain);
});
test("Penolakan validasi backend memungkinkan koreksi; kegagalan penulisan tetap mempertahankan ID", async () => {
  const rejected = ["INVALID_DATE","INVALID_CHOICE","INVALID_SUGGESTION","INVALID_TIMING","SURVEY_MISMATCH","SCHEMA_MISMATCH","INVALID_MODE","INVALID_CHANNEL","INVALID_PROFILE","INVALID_DISABILITY"];
  for (const code of rejected) {
    await assert.rejects(core.sendSubmission(endpoint,payload,async()=>({ok:true,json:async()=>({ok:false,error:{code}})})),error=>error.code===code&&error.uncertain===false);
  }
  for (const code of ["STORAGE_ERROR","ID_CONFLICT","BUSY"]) {
    await assert.rejects(core.sendSubmission(endpoint,payload,async()=>({ok:true,json:async()=>({ok:false,error:{code}})})),error=>error.uncertain===true);
  }
});
