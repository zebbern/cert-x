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
export const CONFIDENCE_LEVELS=Object.freeze(['high','medium','low']);
// The one sentence a finding is stated with; a hypothesis cannot fill its four parts.
export function invariantSentence(invariant){return `Given ${invariant.given}, I demonstrated ${invariant.demonstrated} across ${invariant.boundary}, producing ${invariant.effect}.`;}
// A condition is text the response body must contain, matched without case, and a status
// code; either alone is a condition. The model gets plain text right where it fumbles regex.
function shows(response,condition){
  const text=String(response?.body??'').toLowerCase();
  return (condition.contains==null||text.includes(String(condition.contains).toLowerCase()))&&(condition.status==null||Number(response?.statusCode)===Number(condition.status));
}
// A finding is verified when a proving replay shows the effect and the same request
// without the attack input does not. No control means unverified; a control that shows
// the effect too means refuted: the input was not what produced it.
export function verifyFinding({steps,controls=[],expect={},control={}}){
  const checks=[],target=steps[expect.step??steps.length-1];
  const said=step=>`${step.request?.method} ${step.request?.url} answered ${step.response?.statusLine}`;
  checks.push(target?{name:'effect',passed:shows(target.response,expect),detail:said(target)}:{name:'effect',passed:false,detail:'expect.step names no proving replay.'});
  for(const entry of controls)checks.push({name:'control_without_effect',passed:!shows(entry.response,expect),detail:said(entry)});
  if(controls.length&&control.contains!=null)checks.push({name:'control_baseline',passed:controls.every(entry=>shows(entry.response,{contains:control.contains})),detail:`every control contains ${JSON.stringify(control.contains)}`});
  return {status:!controls.length?'unverified':checks.every(check=>check.passed)?'verified':'refuted',checks};
}
export function buildFindingPackage({proof,invariant,expect={},control={},counterevidence='',confidence='medium',confidenceRationale='',severityChangeConditions='',title='',notes='',scanId=null,host=null}){
  const steps=copy(proof.steps).map(step=>({runId:step.runId,request:step.request,response:step.response})),controls=copy(proof.controls||[]).map(step=>({runId:step.runId,request:step.request,response:step.response}));
  const summary=invariantSentence(invariant),first=steps[0].request||{},url=new URL(first.url);
  return {kind:'finding',scanId,host:host||url.host,routeKey:buildRouteKey({url:first.url,method:first.method,host}),
    title:String(title).trim()||summary,summary,invariant:copy(invariant),notes:notes||'',
    expect:copy(expect),control:copy(control),verification:verifyFinding({steps,controls,expect,control}),
    counterevidence:counterevidence.trim(),confidence,confidenceRationale:confidenceRationale.trim(),severityChangeConditions:severityChangeConditions.trim(),
    reproductionSteps:steps.map(step=>`${step.request.method} ${step.request.url} returned ${step.response.statusLine}`),
    replayScript:steps.map(replayCommand).join('\n\n'),steps,controls,
    sourceEvidence:{provenance:'agent_replays',replayRunIds:steps.map(step=>step.runId),controlRunIds:controls.map(step=>step.runId)}};
}
const stepLine=step=>({runId:step.runId,method:step.request?.method,url:step.request?.url,statusLine:step.response?.statusLine});
// What a list or a create call returns: the steps by method, URL and status, without
// bodies and without the script, which action:"export" carries.
export function findingPackageSummary(evidencePackage){
  const {steps,controls,replayScript,...rest}=evidencePackage;
  return {...rest,stepCount:steps?.length||0,steps:(steps||[]).map(stepLine),controls:(controls||[]).map(stepLine)};
}
