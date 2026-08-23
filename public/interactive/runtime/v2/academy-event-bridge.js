/*
 Poker Academy Child Event Bridge — Phase B
 ------------------------------------------
 Posts only the five message envelopes accepted by Poker Academy. Designed for
 sandbox="allow-scripts" with an opaque child origin: no storage, DOM access,
 cookies, fetch, forms, popups, or same-origin parent access is used.
*/
(function(global){
"use strict";

const MESSAGE_SOURCE="poker-interactive-example";
const EVENT_TYPES=Object.freeze([
 "EXAMPLE_STARTED","ANSWER_CORRECT","ANSWER_INCORRECT","SCORE_UPDATED","EXAMPLE_COMPLETED"
]);
const RESULT_CLASSIFICATIONS=Object.freeze(["correct","reasonable-alternative","incorrect"]);
const MIXED_SUPPORT_THRESHOLD=.05;
const REASONABLE_ALTERNATIVE_PARENT_MAPPING="ANSWER_INCORRECT";
const MAX_ID_LENGTH=160;
const MAX_TEXT_LENGTH=2000;
const CONTROL_CHARACTERS=/[\u0000-\u001F\u007F]/;

function isRecord(value){return Boolean(value)&&typeof value==="object"&&!Array.isArray(value)}
function exactKeys(value,allowed){return isRecord(value)&&Object.keys(value).every(key=>allowed.includes(key))}
function safeText(value,max){return typeof value==="string"&&value.trim().length>0&&value.length<=max&&!CONTROL_CHARACTERS.test(value)}
function safeId(value){return safeText(value,MAX_ID_LENGTH)&&/^[A-Za-z0-9][A-Za-z0-9._:-]*$/.test(value)}
function nonNegativeInteger(value){return Number.isInteger(value)&&value>=0}
function percentage(value){return typeof value==="number"&&Number.isFinite(value)&&value>=0&&value<=100}

function validateStartedPayload(payload){
 if(!exactKeys(payload,["scenarioIndex"]))return false;
 return !("scenarioIndex" in payload)||nonNegativeInteger(payload.scenarioIndex);
}
function validateAnswerPayload(payload){
 if(!exactKeys(payload,["action","scenarioIndex","hand"]))return false;
 if(!safeText(payload.action,MAX_ID_LENGTH))return false;
 if("scenarioIndex" in payload&&!nonNegativeInteger(payload.scenarioIndex))return false;
 if("hand" in payload&&!safeText(payload.hand,MAX_TEXT_LENGTH))return false;
 return true;
}
function validateScorePayload(payload){
 return exactKeys(payload,["percentage","correctCount","totalAttempts"])&&
  percentage(payload.percentage)&&nonNegativeInteger(payload.correctCount)&&
  nonNegativeInteger(payload.totalAttempts)&&payload.correctCount<=payload.totalAttempts;
}
function validateCompletedPayload(payload){
 return exactKeys(payload,["totalScore","completed"])&&percentage(payload.totalScore)&&payload.completed===true;
}

function validateEventEnvelope(message){
 if(!exactKeys(message,["source","type","exampleId","payload"]))return false;
 if(message.source!==MESSAGE_SOURCE||!EVENT_TYPES.includes(message.type)||!safeId(message.exampleId))return false;
 if(message.type==="EXAMPLE_STARTED")return validateStartedPayload(message.payload);
 if(message.type==="ANSWER_CORRECT"||message.type==="ANSWER_INCORRECT")return validateAnswerPayload(message.payload);
 if(message.type==="SCORE_UPDATED")return validateScorePayload(message.payload);
 if(message.type==="EXAMPLE_COMPLETED")return validateCompletedPayload(message.payload);
 return false;
}

function createAcademyEventBridge(exampleId){
 if(!safeId(exampleId))throw new Error("Unable to initialize this exercise.");
 let started=false;
 let completed=false;

 function post(type,payload){
  const envelope={source:MESSAGE_SOURCE,type,exampleId,payload};
  if(!validateEventEnvelope(envelope))throw new Error("Unable to send exercise progress.");
  if(global.parent&&global.parent!==global&&typeof global.parent.postMessage==="function"){
   // The sandboxed child has an opaque origin and cannot safely know the
   // embedding Academy origin. The parent binds messages to this WindowProxy.
   global.parent.postMessage(envelope,"*");
  }
  return envelope;
 }

 return Object.freeze({
  started(){
   if(started)return null;
   started=true;
   return post("EXAMPLE_STARTED",{});
  },
  answer(classification,action,scenarioIndex,handId){
   if(!started||completed)throw new Error("Unable to send exercise progress.");
   if(!RESULT_CLASSIFICATIONS.includes(classification))throw new Error("Unable to send exercise progress.");
   const type=classification==="correct"?"ANSWER_CORRECT":"ANSWER_INCORRECT";
   return post(type,{action,scenarioIndex,hand:handId});
  },
  score(score){
   if(!started||completed)throw new Error("Unable to send exercise progress.");
   return post("SCORE_UPDATED",score);
  },
  complete(totalScore){
   if(!started||completed)return null;
   completed=true;
   return post("EXAMPLE_COMPLETED",{totalScore,completed:true});
  },
  state(){return Object.freeze({started,completed})}
 });
}

function createActionChoiceSession(exercise){
 const contract=global.PokerAcademyExportContract;
 if(!contract)throw new Error("Unable to initialize this exercise.");
 const loaded=contract.loadPublicExercise(exercise);
 if(loaded.interaction.type!=="action-choice-v1")throw new Error("This exercise type is not supported.");

 const bridge=createAcademyEventBridge(loaded.exampleId);
 const answered=new Map();
 let correctCount=0;
 let totalAttempts=0;
 let completionEmitted=false;
 bridge.started();

 function snapshot(){
  const score=totalAttempts?Math.round(correctCount/totalAttempts*10000)/100:0;
  return Object.freeze({
   answeredHands:answered.size,correctCount,totalAttempts,percentage:score,
   completed:completionEmitted
  });
 }

 function submitAnswer(result){
  if(!isRecord(result)||!safeId(result.handId)||!safeText(result.action,MAX_ID_LENGTH)||!RESULT_CLASSIFICATIONS.includes(result.classification)){
   throw new Error("Unable to record this answer.");
  }
  const scenarioIndex=loaded.hands.findIndex(hand=>hand.handId===result.handId);
  if(scenarioIndex<0)throw new Error("Unable to record this answer.");
  const hand=loaded.hands[scenarioIndex];
  if(answered.has(result.handId))return Object.freeze({
   accepted:false,duplicate:true,localResult:answered.get(result.handId),state:snapshot()
  });
  if(!hand.decision.availableActions.includes(result.action))throw new Error("Unable to record this answer.");
  let expectedClassification;
  if(hand.decision.strategy.kind==="mixed"){
   const frequency=Number(hand.decision.strategy.actionFrequencies[result.action]||0);
   expectedClassification=frequency>=MIXED_SUPPORT_THRESHOLD?"correct":frequency>0?"reasonable-alternative":"incorrect";
  }else expectedClassification=result.action.toLowerCase()===hand.decision.recommendedAction.toLowerCase()?"correct":"incorrect";
  if(result.classification!==expectedClassification)throw new Error("Unable to record this answer.");

  answered.set(result.handId,Object.freeze({action:result.action,classification:result.classification}));
  totalAttempts++;
  if(result.classification==="correct")correctCount++;

  const answerEvent=bridge.answer(result.classification,result.action,scenarioIndex,result.handId);
  const scoreState=snapshot();
  const scoreEvent=bridge.score({
   percentage:scoreState.percentage,correctCount:scoreState.correctCount,totalAttempts:scoreState.totalAttempts
  });
  let completionEvent=null;
  if(!completionEmitted&&answered.size>=loaded.completion.requiredHands){
   completionEmitted=true;
   completionEvent=bridge.complete(scoreState.percentage);
  }
  return Object.freeze({
   accepted:true,duplicate:false,localResult:answered.get(result.handId),
   answerEvent,scoreEvent,completionEvent,state:snapshot()
  });
 }

 return Object.freeze({submitAnswer,state:snapshot,exercise:loaded});
}

global.PokerAcademyEventBridge={
 MESSAGE_SOURCE,EVENT_TYPES,RESULT_CLASSIFICATIONS,REASONABLE_ALTERNATIVE_PARENT_MAPPING,
 validateEventEnvelope,createAcademyEventBridge,createActionChoiceSession
};
})(window);
