function KiVoiceDraft({lang,insert,close}) {
  const zh=lang==="zh-CN";
  const recognition=_.useRef(null);
  const [text,setText]=_.useState(""),[partial,show]=_.useState("");
  const [active,listen]=_.useState(false),[issue,report]=_.useState("");
  _.useEffect(()=>()=>{const mic=recognition.current;recognition.current=null;mic?.abort();},[]);
  function start(){
    if(recognition.current) return;
    const mic=new (globalThis.SpeechRecognition || globalThis.webkitSpeechRecognition)();
    recognition.current=mic;
    mic.lang=zh?"zh-CN":navigator.language;
    mic.interimResults=true;
    mic.onresult=event=>{
      if(recognition.current!==mic) return;
      let done="",preview="";
      for(let i=event.resultIndex;i<event.results.length;i++){
        const row=event.results[i];
        if(row.isFinal)done+=row[0].transcript;else preview+=row[0].transcript;
      }
      if(done) setText(old=>[old,done].filter(Boolean).join(zh?"":" "));
      show(preview);
    };
    mic.onend=()=>{
      if(recognition.current!==mic)return;
      recognition.current=null;listen(false);show("");
    };
    mic.onerror=event=>{
      if(recognition.current!==mic)return;
      report(event.error==="not-allowed"||event.error==="service-not-allowed"
        ? zh?"请允许使用麦克风后重试。":"Allow microphone access in Chrome, then try again."
        : (zh?"听写不可用。请重试。":"Dictation unavailable. Try again.")+" ("+event.error+")");
      mic.onend();
    };
    report("");
    try{mic.start();listen(true);}catch{mic.onerror({error:"unavailable"});}
  }
  return A.jsxs(A.Fragment,{children:[
    A.jsx("h2",{id:"ki-extra-title",children:zh?"听写":"Dictate"}),
    A.jsx("p",{children:zh?"Chrome 可能在线处理语音。文字会先插入草稿。":"Chrome may process speech online. Review the text before inserting it into your draft."}),
    A.jsx("textarea",{"aria-label":zh?"听写文字":"Dictated text",dir:"auto",rows:4,value:text,readOnly:active,onChange:e=>setText(e.target.value)}),
    A.jsx("p",{role:"status",children:active?(zh?"正在听… ":"Listening… ")+partial:null}),
    issue && A.jsx("p",{role:"alert",children:issue}),
    A.jsxs("div",{className:"ki-extra-actions",children:[
      A.jsx("button",{type:"button",onClick:close,children:zh?"取消":"Cancel"}),
      A.jsx("button",{type:"button",onClick:()=>active?recognition.current?.stop():start(),
        children:active?(zh?"停止听写":"Stop dictation"):text||issue?(zh?"重试":"Try again"):(zh?"开始听写":"Start dictation")}),
      A.jsx("button",{type:"button",className:"ki-extra-main",disabled:active||!text.trim(),onClick:()=>insert(text.trim()),children:zh?"插入草稿":"Insert in draft"}),
    ]})
  ]});
}

function KiChatDialog({view,close,...props}) {
  const ref=_.useRef(null);
  _.useLayoutEffect(()=>{
    const dialog=ref.current;
    dialog.showModal();
    return ()=>dialog.close();
  },[]);
  return A.jsxs("dialog",{ref,className:"ki-chat-dialog","aria-labelledby":"ki-extra-title",
    onCancel:e=>{e.preventDefault();close();},onKeyDown:e=>e.stopPropagation(),children:[
      A.jsx("button",{type:"button",className:"ki-extra-close","aria-label":props.lang==="zh-CN"?"关闭":"Close",onClick:close,children:"×"}),
      A.jsx(view.mode==="dictate"?KiVoiceDraft:KiPromptLibrary,{...props,initial:view.text,close})
    ]});
}

function kiUseChatExtras({session,ready,text,items,change,editor,lang,models,current,connections}) {
  const [view,open]=_.useState(null);
  const close=()=>{open(null);requestAnimationFrame(()=>editor.current?.focus());};
  _.useEffect(()=>{
    const save=event=>open({session,mode:"prompts",text:event.detail});
    document.addEventListener("ki-save-prompt",save);
    return ()=>document.removeEventListener("ki-save-prompt",save);
  },[session]);
  _.useEffect(()=>open(null),[session]);
  _.useEffect(()=>{
    if(!ready)return;
    let live=true, key;
    const focus=value=>{
      if(!live || !value || !key)return;
      void chrome.storage.session.remove(key);
      // A shortcut belongs only to the panel opening now, never a future session.
      if(Date.now()-value<30000)editor.current?.focus();
    };
    const changed=(data,area)=>{if(area==="session"&&key&&data[key]) focus(data[key].newValue);};
    const command=(message,sender,respond)=>{
      if (message?.type==="KI_INSERT_QUOTE" && sender.id===chrome.runtime.id && kiReaderTabs.has(sender.tab?.id)) {
        const target=kiReadingComposer;
        if (!editor.current || target?.chat!==message.chat || !message.text?.trim()) return;
        target.insert(message.text);
        respond({inserted:true});
      }
      if (message?.type==="KI_STOP_REPLY" && key==="ki_focus:"+message.windowId && !document.hidden)
        document.querySelector(".wb-stop-button:enabled")?.click();
    };
    chrome.runtime.onMessage.addListener(command);
    chrome.storage.onChanged.addListener(changed);
    chrome.windows.getCurrent().then(async window=>{
      key="ki_focus:"+window.id;
      focus((await chrome.storage.session.get(key))[key]);
    });
    return ()=>{live=false;chrome.runtime.onMessage.removeListener(command);chrome.storage.onChanged.removeListener(changed);};
  },[ready,editor]);
  const insert=content=>{
    const next=text+(text&&!text.endsWith("\n")?"\n":"")+content;
    change(next,next.length);
    close();
    requestAnimationFrame(()=>editor.current?.setCaret(next.length));
  };
  return {
    show(mode){if(mode==="wide")void kiOpenWide(session,items);else open({session,mode});},
    dialog:view && view.session===session && A.jsx(KiChatDialog,{view,lang,close,insert,models,current,connections})
  };
}

function KiSavePrompt({text,lang}) {
  if(!text?.trim() || text.includes("\uFFFC") || kiWideId) return null;
  const label=lang==="zh-CN"?"保存为提示词":"Save as prompt";
  return A.jsx("button",{type:"button",className:"wb-user-resend ki-prompt-save",title:label,"aria-label":label,
    onClick:()=>document.dispatchEvent(new CustomEvent("ki-save-prompt",{detail:text})),
    children:kiSvg("M3 1.5h8v11L7 9.5l-4 3z",14)});
}

const kiWideId = new URL(location.href).searchParams.get("reader");
const kiReaderTabs = new Set();
chrome.tabs.onRemoved.addListener(id=>kiReaderTabs.delete(id));
chrome.tabs.onUpdated.addListener((id,info)=>{
  if (info.url && !info.url.startsWith(chrome.runtime.getURL("pages/sidepanel.html?reader="))) kiReaderTabs.delete(id);
});
async function kiOpenWide(session,items){
  const anchor=[...document.querySelectorAll(".wb-stream-row[data-wb-item]")].find(row=>{
    const rect=row.getBoundingClientRect();
    return rect.bottom>60 && rect.top<window.innerHeight && row.querySelector(".wb-msg-user,.wb-assistant-body,.ki-chat-card");
  });
  const query=new URLSearchParams({reader:session});
  if(anchor){
    const live=items.find(item=>item.id===anchor.dataset.wbItem);
    if(live){
      const saved=await kiBackup("timeline",{id:session}).catch(()=>null);
      const match=row=>row.kind===live.kind && (live.kind==="tool"?row.toolCallId===live.toolCallId:row.text===live.text);
      const occurrence=items.filter(match).indexOf(live);
      const persisted=saved?.items.filter(match)[occurrence];
      query.set("message",persisted?.id||live.id);
    }
  }
  // A reader displays the chat. It must never become its controlling tab.
  const tab=await chrome.tabs.create({active:false,url:chrome.runtime.getURL("pages/sidepanel.html?"+query)});
  kiReaderTabs.add(tab.id);
  await chrome.tabs.update(tab.id,{active:true});
}
function KiWideReader() {
  const [lang,setLang]=_.useState("en"),[theme,setTheme]=_.useState("system"),[items,set]=_.useState(null),[error,fail]=_.useState(false);
  const [version,refresh]=_.useReducer(n=>n+1,0);
  const anchor=_.useRef(new URL(location.href).searchParams.get("message"));
  _.useLayoutEffect(()=>{globalThis.certXStartup?.ready();},[]);
  _.useEffect(()=>{
    let live=true;
    chrome.storage.local.get(["sidepanel_language","sidepanel_theme"]).then(data=>{
      if(live){ setLang(data.sidepanel_language||"en"); setTheme(data.sidepanel_theme||"system"); }
    });
    kiBackup("timeline",{id:kiWideId}).then(({items})=>{
      if(!live)return;
      // A reader must not repeat pending requests from an active chat.
      const rows=items.filter(row=>row.kind==="assistant" || row.kind==="user" ||
        row.kind==="notice" || (row.kind==="tool" && row.status==="success" && Object.hasOwn(kiCardLabels,row.name)));
      set(rows);fail(false);
    }).catch(()=>{if(live)fail(true);});
    return ()=>{live=false;};
  },[version]);
  _.useLayoutEffect(()=>{
    if(!items)return;
    // Resolve proposals from this reader's own transcript. Quote insertion
    // belongs to the panel that opened the reader and only to the same chat.
    kiReadingComposer={
      originals:kiWritingOriginals(kiWideId,items),
      async insert(text){
        const reply=await chrome.runtime.sendMessage({type:"KI_INSERT_QUOTE",chat:kiWideId,text}).catch(()=>null);
        if(!reply?.inserted)throw Error("panel-unavailable");
      }
    };
    return ()=>{kiReadingComposer=null;};
  },[items]);
  _.useLayoutEffect(()=>{
    if(!items || !anchor.current)return;
    const frame=requestAnimationFrame(()=>{kiJumpToHistoryMessage(anchor.current);anchor.current=null;});
    return ()=>cancelAnimationFrame(frame);
  },[items]);
  const zh=lang==="zh-CN";
  return A.jsxs("main",{className:"wb-stage ki-chat-reader","data-wb-theme":theme==="system"?(matchMedia("(prefers-color-scheme: dark)").matches?"dark":"light"):theme,children:[
    A.jsxs("header",{children:[
      A.jsx("strong",{children:"cert-x"}),
      A.jsx("span",{dir:"auto",children:items?.find(row=>row.kind==="user")?.text || (zh?"对话":"Conversation")}),
      A.jsx("button",{type:"button",onClick:refresh,children:zh?"刷新":"Refresh"}),
      A.jsx("button",{type:"button",onClick:()=>window.close(),children:zh?"关闭":"Close"})
    ]}),
    A.jsx(KiReadingReturn,{lang}),
    error?A.jsx("p",{role:"alert",children:zh?"无法打开对话。":"Couldn’t open this conversation."}):
      items?A.jsx(uO,{chat:kiWideId,items,running:false,language:lang}):
      A.jsx("p",{role:"status",children:zh?"正在加载…":"Loading…"})
  ]});
}
