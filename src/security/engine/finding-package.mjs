// A finding proven by hand has no scanner candidate. The replays that proved it are its
// evidence: each keeps the exact request and the response it produced.
import {buildRouteKey} from '../ptk/background/analysis/canonicalize.js';
const copy=value=>value==null?value:JSON.parse(JSON.stringify(value));
// curl derives Host and Content-Length from the URL and the data it sends.
const DERIVED_HEADERS=new Set(['host','content-length']);
const quote=value=>"'"+String(value).replace(/'/g,"'\\''")+"'";
// The engine keeps a request body as {contentType, text}.
const requestBodyText=body=>typeof body==='string'?body:body?.text||'';
function replayCommand(step){
  const request=step.request||{},response=step.response||{},parts=['curl','-sS','-i'];
  if(response.redirected===true)parts.push('-L');
  const method=String(request.method||'GET').toUpperCase();
  if(method!=='GET')parts.push('-X',method);
  for(const header of Array.isArray(request.headers)?request.headers:[])if(header?.name&&!DERIVED_HEADERS.has(String(header.name).toLowerCase()))parts.push('-H',quote(header.name+': '+header.value));
  const body=requestBodyText(request.body);
  if(body)parts.push('--data-raw',quote(body));
  parts.push(quote(request.url));
  return parts.join(' ');
}
export const INVARIANT_FIELDS=Object.freeze(['given','demonstrated','boundary','effect']);
// The one sentence a finding is stated with; a hypothesis cannot fill its four parts.
export function invariantSentence(invariant){return `Given ${invariant.given}, I demonstrated ${invariant.demonstrated} across ${invariant.boundary}, producing ${invariant.effect}.`;}
export function buildFindingPackage({proof,invariant,title='',notes='',scanId=null,host=null}){
  const steps=copy(proof).map(step=>({runId:step.runId,request:step.request,response:step.response}));
  const summary=invariantSentence(invariant),first=steps[0].request||{},url=new URL(first.url);
  return {kind:'finding',scanId,host:host||url.host,routeKey:buildRouteKey({url:first.url,method:first.method,host}),
    title:String(title).trim()||summary,summary,invariant:copy(invariant),notes:notes||'',
    reproductionSteps:steps.map(step=>`${step.request.method} ${step.request.url} returned ${step.response.statusLine}`),
    replayScript:steps.map(replayCommand).join('\n\n'),steps,
    sourceEvidence:{provenance:'agent_replays',replayRunIds:steps.map(step=>step.runId)}};
}
// What a list or a create call returns: the steps by method, URL and status, without
// bodies and without the script, which action:"export" carries.
export function findingPackageSummary(evidencePackage){
  const {steps,replayScript,...rest}=evidencePackage;
  return {...rest,stepCount:steps?.length||0,steps:(steps||[]).map(step=>({runId:step.runId,method:step.request?.method,url:step.request?.url,statusLine:step.response?.statusLine}))};
}
