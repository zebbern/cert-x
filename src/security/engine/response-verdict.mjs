// A bot defense answering a request is a gap in coverage, not a negative result. The
// markers are the ones deployed defenses leave on the response itself. A cookie alone
// names the defense without meaning the request was blocked, so a challenge needs a
// blocking status as well. Markers follow insane-search's WAF profiles (MIT) as reviewed
// by Decepticon on 2026-04-21.
const DEFENSES=[
  {name:'Cloudflare',cookies:['cf_clearance','__cf_bm','__cfduid'],body:['just a moment...','checking your browser','attention required! | cloudflare','cf-chl-bypass'],headers:['cf-mitigated']},
  {name:'Akamai Bot Manager',cookies:['_abck','bm_sz','ak_bmsc','bm_sv','bm_so'],body:['sec-if-cpt-container','powered and protected by akamai']},
  {name:'DataDome',cookies:['datadome'],body:['datadome']},
  {name:'PerimeterX (HUMAN)',cookies:['_px3','_pxhd','_px2','pxcts'],body:['px-captcha','press & hold to confirm you are a human']},
  {name:'AWS WAF',cookies:['aws-waf-token'],body:['awswaf'],headers:['x-amzn-waf-action']},
  {name:'F5 BIG-IP',cookies:['bigipserver','ts01','f5_'],body:['the requested url was rejected','support id is:']},
];
const BLOCKING=new Set([401,403,429,503]);
const HINTS={
  challenge:waf=>`${waf||'A bot defense'} answered with a challenge. That is not a negative result: engines cannot pass it, but the signed-in tab can, so drive the test from the page or send with withSession:true.`,
  rate_limited:'The target rate-limited this request. Wait before sending more.',
  auth_required:'The target asked for authentication. Send with withSession:true, or with accountId.',
  blocked:'The target refused this request without a challenge page. Check scope headers and the referer the page sends.',
  not_found:'The target has nothing at this URL.',
  unfollowed_redirect:'follow_redirect is false, so this is the redirect answer itself, without its body. Send options.follow_redirect:true to follow it.',
};
export function responseVerdict({statusCode,headers,body,unfollowed}={}){
  const status=Number(statusCode)||0,list=Array.isArray(headers)?headers.map(header=>[String(header?.name||'').toLowerCase(),String(header?.value||'')]):Object.entries(headers||{}).map(([name,value])=>[name.toLowerCase(),String(value)]);
  const lower=String(typeof body==='string'?body:body?.text||'').toLowerCase();
  const issued=list.filter(([name])=>name==='set-cookie').flatMap(([,value])=>value.split(/\n|,(?=\s*[a-z0-9_.-]+=)/)).map(cookie=>cookie.trim().toLowerCase().split('=')[0]);
  const seen=name=>list.some(([header])=>header===name)||issued.includes(name);
  const defense=DEFENSES.find(item=>item.headers?.some(seen)||item.cookies.some(seen)||item.body.some(marker=>lower.includes(marker)));
  // A challenge header says so on any status; a marker in the body needs a blocking status.
  if(defense?.headers?.some(seen)||defense&&BLOCKING.has(status))return {status:'challenge',waf:defense.name,hint:HINTS.challenge(defense.name)};
  // A redirect the request was told not to follow is the answer itself: where a login lands, or
  // where an open redirect points. fetch hides it; the request stream shows it.
  if(unfollowed===true)return {status:'unfollowed_redirect',location:list.filter(([name])=>name==='location').map(([,value])=>value).join(', ')||null,hint:HINTS.unfollowed_redirect};
  if(status===429)return {status:'rate_limited',hint:HINTS.rate_limited};
  if(status===401||status===407)return {status:'auth_required',hint:HINTS.auth_required};
  if(status===404||status===410)return {status:'not_found',hint:HINTS.not_found};
  if(status===403)return {status:'blocked',hint:HINTS.blocked};
  return {status:'ok',...(defense?{waf:defense.name}:{})};
}
