import assert from "node:assert/strict";
import { avisoEntrega, decidirEntrega } from "../src/lib/prospectos/rebotes.ts";
const org="direccion@example.org", email="lead@example.com", id="<sent@example.org>";
const headers=(values)=>Object.entries(values).map(([name,value])=>({name,value}));
const sent={threadId:"campaign",internalDate:"100000",payload:{headers:headers({From:org,To:email,"Message-ID":id})}};
const notice=(status, threadId="split", reply=id, recipient=email, authenticated=true)=>({
  threadId, internalDate:"102000", snippet:`Delivery notification for ${recipient}. `,
  payload:{headers:headers({From:"Mail Delivery Subsystem <mailer-daemon@googlemail.com>",
    Subject:`Delivery Status Notification (${status})`,"Content-Type":"multipart/report; report-type=delivery-status",
    "Auto-Submitted":"auto-replied","Authentication-Results":authenticated?"mx.google.com; dkim=pass header.i=@googlemail.com;":"dkim=fail",
    "In-Reply-To":reply,...(status==="Failure"?{"X-Failed-Recipients":recipient}:{})})}
});
const check=m=>avisoEntrega(m,[sent],email,org,"campaign");
assert.equal(check(notice("Failure")),"rebote"); // split-thread
assert.equal(check(notice("Failure","campaign")),"rebote"); // same-thread
assert.equal(check(notice("Delay")),"demora");
assert.equal(check(notice("Failure","split","<other@example.org>")),null);
assert.equal(check(notice("Failure","split",id,"other@example.com")),null);
assert.equal(check(notice("Failure","split",id,email,false)),null);
assert.equal(check(notice("Failure","split","")),null);
assert.equal(check(notice("Failure","campaign","")),"rebote");
assert.equal(check({...notice("Failure","campaign",""),internalDate:"500001"}),null);
assert.equal(decidirEntrega([notice("Delay"),notice("Failure")],[sent],email,org,"campaign"),"rebote");
console.log("10 DSN regression cases passed");
