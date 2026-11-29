import test from "node:test";
import assert from "node:assert/strict";
import { createHmac } from "node:crypto";
import { hasEmailEncryptionKey, sealEmailPayload, openEmailPayload, verifyResendSignature, classifyEmailResponse } from "../../src/server/email/transport-security.mjs";
const key = Buffer.alloc(32, 7).toString("base64");
const payload = { token: "a".repeat(64), fullName: "Learner <name>", note: "Unicode: \u09ac\u09be\u0982\u09b2\u09be" };
const context = "recovery:00000000-0000-4000-8000-000000000001";
test("private payload round trips with unicode", () => assert.deepEqual(openEmailPayload(sealEmailPayload(payload, key, context), key, context), payload));
test("ciphertext does not contain token or personal data", () => { const enc = sealEmailPayload(payload,key,context); assert.ok(!enc.includes(payload.token)); assert.ok(!enc.includes("Learner")); });
test("random nonce changes ciphertext", () => assert.notEqual(sealEmailPayload(payload,key,context),sealEmailPayload(payload,key,context)));
test("cannot swap payload between intents", () => assert.throws(() => openEmailPayload(sealEmailPayload(payload,key,context),key,"recovery:another-intent")));
test("wrong encryption key rejected", () => assert.throws(() => openEmailPayload(sealEmailPayload(payload,key,context),Buffer.alloc(32,8).toString("base64"),context)));
test("tampering rejected", () => { const parts=sealEmailPayload(payload,key,context).split("."); parts[3]=(parts[3][0]==="a"?"b":"a")+parts[3].slice(1); assert.throws(()=>openEmailPayload(parts.join("."),key,context)); });
for (const invalid of [undefined,"","abc",Buffer.alloc(31).toString("base64"),key+"x"]) test(`invalid key ${String(invalid).length}`,()=>assert.equal(hasEmailEncryptionKey(invalid),false));
test("rejects oversized message",()=>assert.throws(()=>sealEmailPayload("x".repeat(262145),key,context)));
const body='{"type":"email.delivered","data":{"email_id":"provider-1"}}';
const now=1795900000, id="msg_fixture_1", timestamp=String(now), secret=`whsec_${key}`;
const sign=(raw=body,ts=timestamp)=>"v1,"+createHmac("sha256",Buffer.from(key,"base64")).update(`${id}.${ts}.${raw}`).digest("base64");
const headers={id,timestamp,signature:sign()};
test("signed raw webhook accepted",()=>assert.equal(verifyResendSignature(body,headers,secret,now),true));
test("reformatted body rejected",()=>assert.equal(verifyResendSignature(JSON.stringify(JSON.parse(body),null,2),headers,secret,now),false));
test("rotation includes valid signature",()=>assert.equal(verifyResendSignature(body,{...headers,signature:`v1,${Buffer.alloc(32).toString("base64")} ${sign()}`},secret,now),true));
test("expired webhook rejected",()=>assert.equal(verifyResendSignature(body,headers,secret,now+301),false));
test("future webhook rejected",()=>assert.equal(verifyResendSignature(body,headers,secret,now-301),false));
test("missing header rejected",()=>assert.equal(verifyResendSignature(body,{...headers,id:null},secret,now),false));
test("wrong key rejected",()=>assert.equal(verifyResendSignature(body,headers,`whsec_${Buffer.alloc(32,8).toString("base64")}`,now),false));
test("unknown signature version rejected",()=>assert.equal(verifyResendSignature(body,{...headers,signature:sign().replace("v1,","v2,")},secret,now),false));
test("oversized webhook rejected",()=>assert.equal(verifyResendSignature("x".repeat(65537),headers,secret,now),false));
test("acceptance requires provider id",()=>assert.equal(classifyEmailResponse(200,{id:"provider-1"}).outcome,"accepted"));
for (const status of [200,201,408,409,500,502,503]) test(`uncertain response ${status} never auto retries`,()=>{const result=classifyEmailResponse(status,{});assert.equal(result.outcome,"unknown");assert.equal(result.retryable,false);});
for (const status of [400,401,403,422]) test(`definitive rejection ${status} is held for correction`,()=>{const result=classifyEmailResponse(status,{});assert.equal(result.outcome,"failed");assert.equal(result.retryable,false);});
test("explicit rate rejection permits bounded retry",()=>{const result=classifyEmailResponse(429,{});assert.equal(result.outcome,"failed");assert.equal(result.retryable,true);});
test("verifies independent published Svix test vector",()=>assert.equal(verifyResendSignature('{"event_type":"ping","data":{"success":true}}',{
  id:"msg_loFOjxBNrRLzqYUf",timestamp:"1731705121",signature:"v1,rAvfW3dJ/X/qxhsaXPOyyCGmRKsaKWcsNccKXlIktD0="
},"whsec_plJ3nmyCDGBKInavdOK15jsl",1731705121),true));

test("provider signing key gate rejects missing or malformed material", async () => {
  const { hasResendSigningKey } = await import("../../src/server/email/transport-security.mjs");
  assert.equal(hasResendSigningKey("whsec_placeholder"), false);
  assert.equal(hasResendSigningKey(undefined), false);
  assert.equal(hasResendSigningKey("whsec_YQ=="), false);
});
test("provider signing key gate accepts documented base64 signing material", async () => {
  const { hasResendSigningKey } = await import("../../src/server/email/transport-security.mjs");
  assert.equal(hasResendSigningKey("whsec_plJ3nmyCDGBKInavdOK15jsl"), true);
});
