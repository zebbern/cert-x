// Keep the ordinary chat reader's diagnostics independent of tab ownership.
// A quoted ID is bad input even when a tab with that number exists.
function kiTabIssue(value) {
  if (Number.isInteger(value) && value >= 1 && value <= 2147483647) return null;
  const type = value === null ? "null" : Array.isArray(value) ? "array" : typeof value;
  // Avoid dumping a pasted object or an entire document into an input error.
  const shown = type === "string" ? JSON.stringify(value.length > 64 ? value.slice(0,64)+"…" : value)
    : type === "array" || type === "object" ? "[non-scalar]" : String(value);
  const hint = type === "string" && /^\d+$/.test(value) && !kiTabIssue(Number(value))
    ? ' Use the JSON number "tab":'+Number(value)+'.' : " Use an integer ID from list_tabs.";
  return "tab must be an integer between 1 and 2147483647. Received "+shown+" ("+type+")."+hint;
}

// This adapter runs before permission previews. The original tool still owns
// validation of CSS selectors, snapshot lifetimes and the tab group.
function kiChatReaderContract(tool) {
  const params=tool.parameters, tab=params?.properties?.tab;
  if (tab?.type==="number") {
    const properties={...params.properties,tab:{...tab,type:"integer",minimum:1,maximum:2147483647}};
    if (tool.name==="navigate" || tool.name==="read_page") {
      tool={...tool,kiReadingPage:true};
      if (tool.name==="read_page") {
        properties.afterUrl={type:"string",description:"In a batch with navigate, omit tab to read the returned page. For multiple opens, set afterUrl to the exact requested URL."};
      } else if (properties.newTab) {
        properties.newTab={...properties.newTab,description:"Open a new tab (default false). In the same response, read_page({}) reads that new page. Passing the current tab ID reads the old page."};
      }
    }
    tool={...tool,parameters:{...params,properties}};
  }
  if (!["click","mouse_click","hover","fill","select_option","scroll"].includes(tool.name) ||
      !params?.properties?.selector) return tool;
  const ref={type:"string",pattern:"^@e[0-9]+$",description:"Snapshot handle in place of selector."};
  return {...tool,parameters:{...params,properties:{...tool.parameters.properties,ref},
    required:(params.required || []).filter(key=>key!=="selector")},
    resolveExecution(input) {
      if (!input || !Object.hasOwn(input,"ref")) return tool.resolveExecution(input);
      const {ref, ...args}=input;
      const conflict = ["target","selector"].some(key=>Object.hasOwn(args,key) && args[key]!==ref);
      if (typeof ref!=="string" || !/^@e[0-9]+$/.test(ref) || conflict) {
        return {approvalRule:"allow",async execute(){
          return {isError:true,output:JSON.stringify({
            error:conflict?"Conflicting selector and ref.":"ref must be a snapshot handle such as @e3.",
            recovery:"Supply one selector (CSS or @e handle) or one ref from the snapshot.",retryable:false
          })};
        }};
      }
      return tool.resolveExecution({...args,selector:ref});
    }};
}

function kiChatReaderCatalog(tools, session) {
  return kiPolicyTools(tools, session).map(tool =>
    Object.hasOwn(pP,tool.name) ? kiChatReaderContract(tool) : tool);
}

// read_page scrolls the document, so two reads on one tab conflict as well.
// Unknown targets and unrelated access types retain exclusive ordering.
function kiPageConflict(a,b) {
  return a.kind!==b.kind || a.key==null || b.key==null || a.key===b.key;
}

function kiReadFailure(error,recovery) {
  return {isError:true,output:JSON.stringify({error,recovery,retryable:false})};
}

// An explicit read may legitimately target the previous article while a
// new one opens. Identify it without waiting for, or guessing, the new ID.
function kiSeparatePage(result,tab) {
  const hint="This call targeted existing tab "+tab+". To read a new tab, use the tabId returned by navigate.";
  let page;
  try { page=JSON.parse(result.output); } catch {
    return result.isError ? {...result,output:result.output+" "+hint} : result;
  }
  // Native dialog notices are already addressed to a tab. Appending prose
  // would make the structured receipt invalid JSON.
  if(result.isError) return result;
  if(typeof page?.text!=="string") return result;
  return {...result, output:JSON.stringify({tabId:tab,...page,note:[hint,page.note].filter(Boolean).join(" ")})};
}

// The provider has already produced the whole batch. Link only ordinary
// document calls, using this batch's result promises and original call IDs.
// Never substitute another tab for an explicitly supplied ID.
function kiPlanChatReads(calls,results) {
  const opens=[];
  for(const [index,call] of calls.entries()){
    if(call.kind==="rejected" && call.toolName==="navigate") opens.push({index});
    if(!call.tool?.kiReadingPage) continue;
    const {tool,args,toolName}=call;
    if(!args || typeof args!=="object" || Array.isArray(args)){
      call.tool={...tool,resolveExecution:()=>kiReadFailure("Expected a JSON object.","Check the tool arguments.")};
      if(toolName==="navigate") opens.push({index});
      continue;
    }
    const hasTab=Object.hasOwn(args,"tab");
    let key=hasTab ? args.tab : null, parent, issue;
    if(toolName==="navigate"){
      if(args.newTab===true) key="new:"+index;
      opens.push({index,key,url:args.url,newTab:args.newTab===true,tab:args.tab});
    }else if(Object.hasOwn(args,"afterUrl")){
      const matches=opens.filter(row=>row.url===args.afterUrl);
      if(hasTab || typeof args.afterUrl!=="string" || !args.afterUrl || matches.length!==1)
        issue="Use either tab or the exact URL of one earlier navigation in this batch.";
      else parent=matches[0];
    }else if(hasTab){
      parent=opens.findLast(row=>!row.newTab && row.tab===args.tab);
    }else if(opens.length){
      // Repeated open/read pairs are unambiguous. Two unpaired opens
      // followed by a read are not, regardless of which one finished first.
      if(opens.slice(0,-1).every(row=>row.paired)) parent=opens.at(-1);
      else issue="Multiple navigations precede this read. Specify afterUrl or a returned numeric tab ID.";
    }
    if(parent){
      key=parent.key;
      parent.paired=true;
      if(opens.some(row=>row.index>parent.index && !row.newTab && (row.key==null || row.key===key)))
        issue="A later navigation may have replaced that article in the same tab.";
    }
    const accesses=[{kind:"chat-page",key}];
    const separate=toolName==="read_page" && hasTab && !parent && opens.some(row=>row.newTab);
    // Clone the call-local definition. Catalog objects can be shared by
    // several steps, chats and simultaneous calls of the same tool.
    call.tool={...tool,resolveExecution(input){
      if(issue) return kiReadFailure(issue,"Read the desired page using its returned tab ID.");
      if(!parent) {
        const resolved=tool.resolveExecution(input);
        if(!separate) return {...resolved,accesses};
        return {...resolved,accesses,async execute(context){
          return kiSeparatePage(await resolved.execute(context),input.tab);
        }};
      }
      return {approvalRule:"allow",accesses,async execute(context){
        const prior=await results[parent.index];
        context.signal.throwIfAborted();
        let data;
        if(!prior.result.isError)try{data=JSON.parse(prior.result.output);}catch{}
        if(data?.success!==true || kiTabIssue(data.tabId) || (hasTab && data.tabId!==input.tab)){
          return kiReadFailure("The preceding navigation did not return a matching tab. No page was read.",
            "Check the navigation result and select the intended page.");
        }
        const {afterUrl,...resolved}=input;
        return tool.resolveExecution({...resolved,tab:data.tabId}).execute(context);
      }};
    }};
  }
}

// Serialized into the same top-level read as the existing text collector.
// PerformanceNavigationTiming names the original document, even after a
// history update. A different route alone is not proof of stale content.
async function kiCheckPageRead(read) {
  function route(href) {
    const url=new URL(href);
    return url.origin+url.pathname+url.search+(/^#!?\//.test(url.hash)?url.hash:"");
  }
  const heading=()=>document.querySelector("article h1, main h1, [role=main] h1")?.textContent?.trim();
  const busy=()=>!!document.querySelector('main[aria-busy="true"], article[aria-busy="true"], [role="main"][aria-busy="true"]');
  const start=route(location.href), title=document.title, before=heading(), loading=busy();
  const value=await read();
  if (loading || busy() || start!==route(location.href) || before!==heading() || title!==document.title)
    return {...value,freshness:"changing"};
  const first=performance.getEntriesByType("navigation")[0]?.name;
  if (first && route(first)!==start) return {...value,freshness:"unverified"};
  // Plain text strips button semantics. Identify the first visible button
  // when its label is already in this excerpt, without altering text offsets.
  const button=document.querySelector('button:enabled, [role="button"]:not([aria-disabled="true"])');
  const label=button?.checkVisibility?.() && button.innerText?.trim();
  if(label && value.text?.includes(label))return {...value,buttonLabel:label};
  return value;
}

function kiReadingStatus(value) {
  if (!value.freshness) return value;
  const moving=value.freshness==="changing";
  const warning=moving
    ? "The article was changing during this read. Check the new article before relying on this text."
    : "The URL changed within the same document. Completeness covers extracted text only. Check that the article has updated.";
  return {...value,complete:moving?false:value.complete,note:[warning,value.note].filter(Boolean).join(" ")};
}
