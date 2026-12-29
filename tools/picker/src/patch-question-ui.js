// Only intercept the ordinary chat composer while its own question is pending.
// A transfer populates the local form. Submission still requires Send answer.
module.exports = function patchQuestionUI(panel, swap) {
  function change(from, to) { panel = swap(panel, from, to); }
  // The original scroll restoration writes to the first <details> of every
  // row. A presentation card owns its own disclosures (notably View data).
  change('let e=t.querySelector(`details`);if(!e)continue;let r=t.getAttribute(`data-wb-item`);',
    'let e=t.querySelector(`details`);if(!e||e.closest(".ki-chat-card"))continue;let r=t.getAttribute(`data-wb-item`);');
  change("N=(0,_.useCallback)((skipFailed=false)=>{",
    "kiQuestion=de&&kiPendingQuestion(e),N=(0,_.useCallback)((skipFailed=false,explicitQueue=false)=>{" +
    'if(kiQuestion&&!explicitQueue&&!skipFailed&&n.trim()){document.querySelector(".ki-question-options button:enabled")?.focus();return}');
  change("[n,D,ai,Qi,Kt,$t,yn,", "[kiQuestion,n,D,ai,Qi,Kt,$t,yn,");
  change("children:[kiDraft.notice,", "children:[kiDraft.notice," +
    'kiQuestion&&n.trim()&&(0,A.jsx)(KiQuestionComposer,{item:kiQuestion,lang:C,text:n,change:ha,' +
    'canAnswer:!i.length&&!yn&&!D.length,canQueue:Oa&&!er&&!!kiFilesForSend(D,false),queue:()=>N(false,true)},kiQuestion.id),');
  change('placeholder:P(de?`composer.running`:`composer.placeholder`)',
    'placeholder:kiQuestion?(C==="zh-CN"?"回答问题或另行排队":"Answer or queue a follow-up"):P(de?`composer.running`:`composer.placeholder`)');
  return panel;
};
