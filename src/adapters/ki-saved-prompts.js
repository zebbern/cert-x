async function kiPromptApi(op,item) {
  const reply=await chrome.runtime.sendMessage({type:"KI_SAVED_PROMPT",op,item});
  if (!reply || reply.error) throw Error(reply?.error || "unavailable");
  return reply.value;
}

function KiPromptLibrary({lang,initial,insert,models,current,connections,close}) {
  const zh=lang==="zh-CN";
  const blank = text=>({id:crypto.randomUUID(),title:"",text});
  const [edit,change]=_.useState(()=>initial!=null?blank(initial):null);
  const [items,load]=_.useState(null), [busy,setBusy]=_.useState(false);
  const [error,fail]=_.useState(""), [deleting,confirm]=_.useState(null);
  const [search,filter]=_.useState("");
  const t=(en,cn)=>zh?cn:en;
  const schedule=edit?.schedule;
  const patch=values=>change(old=>({...old,...values}));
  const setSchedule=values=>patch({schedule:{...schedule,...values}});
  const modelKey=m=>JSON.stringify([m.connectionId,m.modelId]);
  const modelLabel=m=>[connections.find(c=>c.id===m.connectionId)?.label,m.modelId].filter(Boolean).join(" · ");
  const days=Array.from({length:7},(_,i)=>new Intl.DateTimeFormat(lang,{weekday:"long"}).format(new Date(2023,0,1+i)));
  _.useEffect(()=>{
    let live=true, seq=0;
    function read(){
      const n=++seq;
      kiPromptApi("list").then(rows=>{if(live&&seq===n)load(rows);})
        .catch(()=>{if(live)fail(t("Couldn’t load saved prompts.","无法加载提示词。"));});
    }
    function changed(data,area){
      if(area==="local" && Object.keys(data).some(k=>k.startsWith("ki_prompt:"))) read();
    }
    read();chrome.storage.onChanged.addListener(changed);
    return ()=>{live=false;chrome.storage.onChanged.removeListener(changed);};
  },[]);
  async function update(op,item){
    if(busy) return;
    setBusy(true);fail("");
    try {
      const result=await kiPromptApi(op,item);
      if(op==="save" && initial!=null){close();return;}
      change(null);confirm(null);
      if(op==="run" && result?.error) fail(t("No result returned. Check the selected provider and try again.","未返回结果，请检查提供方并重试。"));
    } catch(e) {
      fail(e.message==="changed" ? t("This prompt changed elsewhere. Reopen it before saving.","提示词已在别处更新，请重新打开。")
        : t("Couldn’t complete this action. Your changes are still here.","操作失败。你的更改仍然保留。"));
    } finally {setBusy(false);}
  }
  const btn=(title,click,disabled=false)=>A.jsx("button",{type:"button",onClick:click,disabled:busy||disabled,children:title});
  const label=(title,child)=>A.jsxs("label",{children:[title,child]});
  const matches=items?.filter(r=>(r.title+" "+r.text).toLowerCase().includes(search.trim().toLowerCase()));
  return A.jsxs(A.Fragment,{children:[
    A.jsx("h2",{id:"ki-extra-title",children:edit?edit.version?t("Edit prompt","编辑提示词"):t("Save prompt","保存提示词"):t("Saved prompts","我的提示词")}),
    edit ? A.jsxs("form",{onSubmit:event=>{event.preventDefault();void update("save",edit);},children:[
      label(t("Name","名称"),A.jsx("input",{required:true,autoFocus:true,value:edit.title,onChange:e=>patch({title:e.target.value})})),
      label(t("Prompt text","提示词文本"),A.jsx("textarea",{rows:5,required:true,value:edit.text,onChange:e=>patch({text:e.target.value})})),
      label(t("Schedule","定时"),A.jsx("select",{value:schedule?.frequency||"",onChange:e=>{
        const frequency=e.target.value;
        if(!frequency) return patch({schedule:null});
        const pick=current||models[0];
        setSchedule({modelId:pick?.modelId,connectionId:pick?.connectionId,time:"09:00",weekday:new Date().getDay(),...schedule,frequency});
      },children:[["",t("Off","关闭")],["daily",t("Daily","每天")],["weekly",t("Weekly","每周")]].map(([value,text])=>A.jsx("option",{value,children:text},value))})),
      schedule && A.jsxs(A.Fragment,{children:[
        schedule.frequency==="weekly" && label(t("Day","星期"),A.jsx("select",{value:schedule.weekday,onChange:e=>setSchedule({weekday:Number(e.target.value)}),children:days.map((name,i)=>A.jsx("option",{value:i,children:name},i))})),
        label(t("Local time","本地时间"),A.jsx("input",{type:"time",required:true,value:schedule.time,onChange:e=>setSchedule({time:e.target.value})})),
        label(t("Writing model","写作模型"),A.jsxs("select",{value:modelKey(schedule),required:true,onChange:e=>{
          const [connectionId,modelId]=JSON.parse(e.target.value);setSchedule({connectionId,modelId});
        },children:[
          !models.some(m=>modelKey(m)===modelKey(schedule)) && A.jsx("option",{value:modelKey(schedule),disabled:true,children:t("Choose a model","请选择模型")}),
          ...models.map(m=>A.jsx("option",{value:modelKey(m),children:modelLabel(m)},modelKey(m)))
        ]})),
        A.jsx("p",{children:t("Only this text goes to the chosen model. Scheduled runs may incur charges. Chrome keeps the latest result here. No tools, files or chat history are sent.","仅向所选模型发送这段文字。定时运行可能产生费用。此处保留最新结果，不发送工具、文件或聊天记录。")})
      ]}),
      A.jsxs("div",{className:"ki-extra-actions",children:[
        btn(t("Cancel","取消"),()=>{if(initial!=null)close();else change(null);}),
        A.jsx("button",{className:"ki-extra-main",type:"submit",disabled:busy||!edit.title.trim()||!edit.text.trim()||
          (!!schedule&&!models.some(m=>modelKey(m)===modelKey(schedule))),children:schedule?t("Save schedule","保存定时"):t("Save prompt","保存提示词")})
      ]}),
    ]}) : A.jsxs(A.Fragment,{children:[
      A.jsxs("div",{className:"ki-extra-actions",children:[
        A.jsx("input",{type:"search","aria-label":t("Search prompts","搜索提示词"),placeholder:t("Search prompts","搜索提示词"),value:search,onChange:e=>filter(e.target.value)}),
        btn(t("New prompt","新建提示词"),()=>change(blank("")))
      ]}),
      A.jsx("p",{role:"status",children:items?matches.length?matches.length+t(matches.length===1?" prompt":" prompts"," 条提示词"):t("No matching prompts. Create one or save a message from chat.","没有匹配的提示词。新建或从对话中保存。"):t("Loading…","加载中…")}),
      matches?.map(item=>A.jsxs("article",{children:[
        A.jsx("strong",{children:item.title}),
        item.schedule && A.jsx("small",{children:[item.schedule.frequency==="daily"?t("Daily","每天"):days[item.schedule.weekday],item.schedule.time,modelLabel(item.schedule)].join(" · ")}),
        A.jsx("pre",{children:item.text}),
        item.output && A.jsxs("details",{children:[
          A.jsx("summary",{children:(item.output.error?t("Run failed","运行失败"):item.output.partial?t("Partial result","部分结果"):t("Latest result","最新结果"))+" · "+new Date(item.output.at).toLocaleString(lang)}),
          item.output.text?A.jsxs(A.Fragment,{children:[A.jsx("pre",{children:item.output.text}),btn(t("Insert result","插入结果"),()=>insert(item.output.text))]})
            : A.jsx("p",{children:t("Check the model and connection, then try again.","检查模型和连接后重试。")}),
        ]}),
        A.jsxs("div",{className:"ki-extra-actions",children:[
          btn(t("Insert","插入"),()=>insert(item.text)),btn(t("Edit","编辑"),()=>{change(item);fail("");}),
          item.schedule && btn(t("Run now","立即运行"),()=>update("run",item)),
          btn(deleting===item.id?t("Confirm delete","确认删除"):t("Delete","删除"),()=>deleting===item.id?update("delete",item):confirm(item.id)),
          deleting===item.id&&btn(t("Keep","保留"),()=>confirm(null)),
        ]})
      ]},item.id)),
    ]}),
    busy && A.jsx("p",{role:"status",children:t("Working…","处理中…")}),
    error && A.jsx("p",{role:"alert",children:error}),
  ]});
}
