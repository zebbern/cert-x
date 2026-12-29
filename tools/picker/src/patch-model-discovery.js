const path=require("node:path"),fs=require("node:fs");
const common=fs.readFileSync(path.join(__dirname,"ki-model-discovery.js"),"utf8");

module.exports=function patchDiscovery(panel,worker,swap,replaceSpan){
  // Both generated catalogs have the same behavior but different adapter
  // names. Supply each bundle's native discovery, cache and error handling.
  panel=replaceSpan(panel,"async function Lj(){let e=await Ij()", "var Uj={twitter:",common+
    "\nconst kiPanelModels=kiModelDiscovery({read:Pj,store:kj,cached:Oj,classify:tj,report:Dw});\n");
  worker=replaceSpan(worker,"async function pu(){let e=await fu()", "async function mu(){return(await pu()).models}",common+
    "\nconst kiWorkerModels=kiModelDiscovery({read:uu,store:yl,cached:vl,classify:Rc,report:Cl});\n"+
    "async function pu(options){return kiWorkerModels(await fu(),options)}\n");
  // The storage helper skips an undefined merge. A fresh install previously
  // wrote [] even when there was no legacy entry, racing the first user save.
  worker=swap(worker,'merge:e=>kc(e).filter(e=>e.presetId!==`zebbern-code`)',
    'merge:rows=>Array.isArray(rows)&&rows.some(row=>row?.presetId==="zebbern-code")?rows.filter(row=>row?.presetId!=="zebbern-code"):undefined');

  panel=swap(panel,"[Gn,Kn]=(0,_.useState)([]),[qn,Jn]=(0,_.useState)(null),[Yn,Xn]=(0,_.useState)([]),[Zn,Qn]=(0,_.useState)(!1)",
    "[{connections:Gn,models:Yn,done:Zn,firstKnown:kiFirstKnown},bi]=kiUseModelCatalog(),[qn,Jn]=(0,_.useState)(null)");
  panel=replaceSpan(panel,"let bi=(0,_.useCallback)(async()=>{Qn(!1);try{Kn(await Ij())",
    "(0,_.useEffect)(()=>{let e=!1;RT().then(t=>{e||Jn(t)})");
  panel=swap(panel,"er=!Zn||!ao;", "er=!ao;");
  panel=swap(panel,"KiResolveChatModel(e,Yn)","KiResolveChatModel(e,Yn,kiFirstKnown)");
  panel=swap(panel,"[Hr,Yn,ht,kiTaskContext.revision]","[Hr,Yn,ht,kiTaskContext.revision,kiFirstKnown]");
  panel=swap(panel,'footer:A.jsxs(A.Fragment,{children:[A.jsx(KiProviderWindow,',
    'footer:A.jsxs(A.Fragment,{children:[!Zn&&A.jsx("span",{className:"ki-chat-limit",role:"status",children:C==="zh-CN"?"正在加载更多提供方…":"Loading more providers…"}),A.jsx(KiProviderWindow,');

  // Pick once for this turn. The old path rediscovered every provider in
  // both the turn preflight and model constructor.
  worker=swap(worker,"let{models:p,failures:m}=await pu(),h=await gu(e.session,p,{pin:!0}),g=h?.selection??null;",
    "let {choice:h,failures:m}=await kiSelectTurnModel(e.session),g=h?.selection??null;");
  return {panel,worker};
};
