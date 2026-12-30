// One independently editable record per reusable prompt. Each schedule
// produces only a plain writing result. It never sends the panel's draft,
// attachments or conversation, and never invokes an action.
const kiPromptPrefix = "ki_prompt:";
function kiNextWriting(schedule, now = new Date()) {
  if (!/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(schedule.time) ||
      !["daily","weekly"].includes(schedule.frequency)) throw Error("Invalid schedule");
  const weekly = schedule.frequency === "weekly", day = schedule.weekday;
  if (weekly && !(Number.isInteger(day) && day >= 0 && day <= 6)) throw Error("Invalid weekday");
  const [h,m] = schedule.time.split(":").map(Number);
  const next = new Date(now);
  if (weekly) next.setDate(next.getDate() + (day - now.getDay() + 7) % 7);
  next.setHours(h,m,0,0);
  if (next <= now) next.setDate(next.getDate() + (weekly ? 7 : 1));
  return next.getTime();
}

async function kiScheduleWriting(key, record) {
  if (!record?.schedule) return chrome.alarms.clear(key);
  return chrome.alarms.create(key, {when:kiNextWriting(record.schedule)});
}
async function kiPromptRecords() {
  const keys = (await chrome.storage.local.getKeys()).filter(key => key.startsWith(kiPromptPrefix));
  const values = await chrome.storage.local.get(keys);
  return Object.values(values).sort((a,b)=>b.modified-a.modified);
}

async function kiGenerateWriting(record) {
  const {connectionId, modelId} = record.schedule;
  const conn = (await readConnections()).find(c => c.id === connectionId);
  if (!conn) throw Error("missing");
  const model = (await discoverModels(conn)).find(m => m.modelId === modelId);
  if (!model) throw Error("missing");
  const {llm} = await prepareChat(modelSelection({...model,connectionId,catalogRevision:conn.catalogRevision}), null, "scheduled-writing");
  let text = "";
  const reply = await llm.chat({
    messages:[{role:"user",content:[{type:"text",text:record.text}],toolCalls:[]}],
    tools:[], signal:new AbortController().signal, onTextDelta:part=>{text+=part;}
  });
  if (!text.trim() || reply.toolCalls?.length) throw Error("empty");
  return { text, partial:["length","max_tokens"].includes(reply.rawFinishReason || reply.providerFinishReason) };
}

async function kiRunWriting(key, expected) {
  return navigator.locks.request(key+":run", {ifAvailable:true}, async lock => {
    if (!lock) throw Error("running");
    const item = (await chrome.storage.local.get(key))[key];
    if (!item?.schedule || (expected && item.version !== expected)) return;
    const output = {at:Date.now()};
    try { Object.assign(output,await kiGenerateWriting(item)); }
    catch(error) { output.error=error.message==="missing"?"missing":"failed"; }
    await navigator.locks.request(key,async()=>{
      const current = (await chrome.storage.local.get(key))[key];
      if (current?.version !== item.version) return; // A late result cannot undo an edit or deletion.
      await chrome.storage.local.set({[key]:{...current,output}});
    });
    return output;
  });
}

async function kiPromptRequest({op,item}) {
  if (op==="list") return kiPromptRecords();
  if (!item || typeof item.id!=="string" || !/^[\da-f-]{36}$/i.test(item.id)) throw Error("invalid");
  const key=kiPromptPrefix+item.id;
  if (op==="run") return kiRunWriting(key,item.version);
  return navigator.locks.request(key,async()=>{
    const previous=(await chrome.storage.local.get(key))[key];
    if (previous?.version !== item.version) throw Error("changed");
    if (op==="delete") {
      await chrome.storage.local.remove(key);
      await chrome.alarms.clear(key);
      return true;
    }
    if (op!=="save" || !item.text?.trim() || !item.title?.trim()) throw Error("invalid");
    const record = {id:item.id, version:crypto.randomUUID(), title:item.title.trim(), text:item.text, modified:Date.now()};
    if (item.schedule) {
      const {frequency,time,weekday,modelId,connectionId}=item.schedule;
      if (!modelId || !connectionId) throw Error("missing");
      record.schedule={frequency,time,weekday,modelId,connectionId};
      kiNextWriting(record.schedule);
    }
    if (previous?.text===record.text && previous.output) record.output=previous.output;
    await chrome.storage.local.set({[key]:record});
    try { await kiScheduleWriting(key,record); }
    catch(error) {
      if(previous) await chrome.storage.local.set({[key]:previous});
      else await chrome.storage.local.remove(key);
      throw error;
    }
    return record;
  });
}
if (typeof chrome === "object" && chrome.alarms?.onAlarm) {
  chrome.alarms.onAlarm.addListener(alarm=>{
    if (!alarm.name.startsWith(kiPromptPrefix)) return;
    const key=alarm.name;
    void navigator.locks.request(key,async()=>{
      const record=(await chrome.storage.local.get(key))[key];
      if(!record?.schedule) return;
      await kiScheduleWriting(key,record);
      return record.version;
    }).then(version=>version && kiRunWriting(key,version));
  });
  const restore = async () => {
    for (const item of await kiPromptRecords()) if (item.schedule) {
      const key=kiPromptPrefix+item.id;
      if (!await chrome.alarms.get(key)) await kiScheduleWriting(key,item);
    }
  };
  chrome.runtime.onStartup.addListener(restore);
  chrome.runtime.onInstalled.addListener(restore);
}
