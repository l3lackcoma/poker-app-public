/* Immutable public exercise loader for Poker Academy runtime v2. */
(function(global){
"use strict";

const RUNTIME_VERSION="v2";
const SCHEMA_VERSION="v1";
const TERMINOLOGY_VERSION="poker-terminology/v1";
const RESULT_CLASSIFICATIONS=Object.freeze(["correct","reasonable-alternative","incorrect"]);
const PROVENANCE_STATES=Object.freeze(["recorded","reconstructed","assumed-for-display","unknown"]);
const SEATS=Object.freeze(["UTG","UTG+1","UTG+2","MP (LJ)","MP (HJ)","CO","BTN","SB","BB"]);
const EVENT_TYPES=Object.freeze(["post","raise","call","check","bet","fold","deal-board"]);
const TERM_ID=/^[A-Z][A-Z0-9_]*$/;
const SAFE_ID=/^[A-Za-z0-9][A-Za-z0-9._:-]{0,159}$/;
const CONTROL=/[\u0000-\u001F\u007F]/;

function record(value){return Boolean(value)&&typeof value==="object"&&!Array.isArray(value)}
function exact(value,allowed){return record(value)&&Object.keys(value).every(key=>allowed.includes(key))}
function text(value,max=2000){return typeof value==="string"&&value.trim().length>0&&value.length<=max&&!CONTROL.test(value)}
function id(value){return typeof value==="string"&&SAFE_ID.test(value)}
function number(value){return typeof value==="number"&&Number.isFinite(value)&&value>=0}
function integer(value){return Number.isInteger(value)&&value>=0}
function seat(value){return value===null||SEATS.includes(value)}
function provenance(value){return PROVENANCE_STATES.includes(value)}
function card(value){return typeof value==="string"&&/^[2-9TJQKA][cdhs]$/i.test(value)}
function add(errors,code,path){errors.push({code,path})}
function clone(value){return JSON.parse(JSON.stringify(value))}

function validateSemanticText(value,declared,errors,path){
 let cursor=0;
 while(cursor<value.length){
  const offset=value.slice(cursor).search(/\{\s*poker/i);
  const start=offset<0?-1:cursor+offset;
  if(start<0)return;
  const end=value.indexOf("}",start+1);
  if(end<0){add(errors,"MALFORMED_POKER_TOKEN",path);return}
  const token=value.slice(start,end+1);
  const termId=token.startsWith("{POKER:")?token.slice(7,-1):"";
  if(!TERM_ID.test(termId))add(errors,"MALFORMED_POKER_TOKEN",path);
  else if(!declared||!declared.has(termId))add(errors,"UNDECLARED_POKER_TERM_ID",path);
  cursor=end+1;
 }
}

function validateLocalization(value,errors,path){
 if(!exact(value,["direction","terminologyVersion","semanticTermIds"])){add(errors,"INVALID_LOCALIZATION",path);return null}
 if(value.direction!=="ltr"&&value.direction!=="rtl")add(errors,"INVALID_DIRECTION",`${path}.direction`);
 if(value.terminologyVersion!==TERMINOLOGY_VERSION)add(errors,"UNSUPPORTED_TERMINOLOGY_VERSION",`${path}.terminologyVersion`);
 if(!Array.isArray(value.semanticTermIds)||new Set(value.semanticTermIds).size!==value.semanticTermIds.length||value.semanticTermIds.some(term=>!TERM_ID.test(term))){
  add(errors,"INVALID_SEMANTIC_TERM_IDS",`${path}.semanticTermIds`);return null;
 }
 const registry=global.PokerAcademyTerminologyRegistry;
 if(!exact(registry,["version","terms"])||registry.version!==TERMINOLOGY_VERSION||!Array.isArray(registry.terms)){
  add(errors,"CANONICAL_TERMINOLOGY_REGISTRY_UNAVAILABLE",`${path}.terminologyVersion`);return null;
 }
 const known=new Set(registry.terms.map(term=>record(term)?term.id:null));
 for(const termId of value.semanticTermIds)if(!known.has(termId))add(errors,"UNKNOWN_POKER_TERM_ID",`${path}.semanticTermIds`);
 return new Set(value.semanticTermIds);
}

function validateAccounting(value,errors,path){
 if(value===null)return;
 const keys=["currentCommitment","targetCommitment","contributionDelta","raiseIncrement","previousCurrentTarget"];
 if(!exact(value,keys)){add(errors,"INVALID_ACCOUNTING",path);return}
 for(const key of ["currentCommitment","targetCommitment","contributionDelta","previousCurrentTarget"]){
  if(!number(value[key]))add(errors,"INVALID_ACCOUNTING",`${path}.${key}`);
 }
 if(value.raiseIncrement!==null&&!number(value.raiseIncrement))add(errors,"INVALID_ACCOUNTING",`${path}.raiseIncrement`);
}

function validateSeatList(value,errors,path){
 if(!Array.isArray(value)||new Set(value).size!==value.length||value.some(item=>!SEATS.includes(item)))add(errors,"INVALID_SEAT_LIST",path);
}

function validateNumberMap(value,errors,path,code){
 if(!record(value)){add(errors,code,path);return}
 for(const [key,child] of Object.entries(value))if(!SEATS.includes(key)||!number(child))add(errors,code,`${path}.${key}`);
}

function validateBooleanMap(value,errors,path){
 if(!record(value)){add(errors,"INVALID_FOLDED_MAP",path);return}
 for(const [key,child] of Object.entries(value))if(!SEATS.includes(key)||typeof child!=="boolean")add(errors,"INVALID_FOLDED_MAP",`${path}.${key}`);
}

function validateEvent(value,errors,path){
 const allowed=["type","street","actorSeat","actorRole","targetCommitment","unit","cards","actionText","provenance","accounting"];
 if(!exact(value,allowed)){add(errors,"INVALID_REPLAY_EVENT",path);return}
 if(!EVENT_TYPES.includes(value.type))add(errors,"INVALID_EVENT_TYPE",`${path}.type`);
 if(!text(value.street,40))add(errors,"INVALID_STREET",`${path}.street`);
 if(!seat(value.actorSeat))add(errors,"INVALID_SEAT",`${path}.actorSeat`);
 if("actorRole" in value&&value.actorRole!=="IP"&&value.actorRole!=="OOP")add(errors,"INVALID_ROLE",`${path}.actorRole`);
 if("targetCommitment" in value&&!number(value.targetCommitment))add(errors,"INVALID_TARGET_COMMITMENT",`${path}.targetCommitment`);
 if("unit" in value&&!text(value.unit,20))add(errors,"INVALID_UNIT",`${path}.unit`);
 if("cards" in value&&(!Array.isArray(value.cards)||value.cards.some(item=>!card(item))))add(errors,"INVALID_CARDS",`${path}.cards`);
 if(!text(value.actionText))add(errors,"INVALID_ACTION_TEXT",`${path}.actionText`);
 if(!provenance(value.provenance))add(errors,"INVALID_PROVENANCE",`${path}.provenance`);
 if("accounting" in value)validateAccounting(value.accounting,errors,`${path}.accounting`);
}

function validateSnapshot(value,errors,path){
 const allowed=["street","board","settledPot","stacks","commitments","folded","currentTarget","actingSeat","lastAction","lastActionAccounting","potProvenance","heroSeat"];
 if(!exact(value,allowed)){add(errors,"INVALID_REPLAY_SNAPSHOT",path);return}
 if(!text(value.street,40))add(errors,"INVALID_STREET",`${path}.street`);
 if(!Array.isArray(value.board)||value.board.some(item=>!card(item)))add(errors,"INVALID_CARDS",`${path}.board`);
 if(!number(value.settledPot))add(errors,"INVALID_POT",`${path}.settledPot`);
 validateNumberMap(value.stacks,errors,`${path}.stacks`,"INVALID_STACK_MAP");
 validateNumberMap(value.commitments,errors,`${path}.commitments`,"INVALID_COMMITMENT_MAP");
 validateBooleanMap(value.folded,errors,`${path}.folded`);
 if(!number(value.currentTarget))add(errors,"INVALID_TARGET_COMMITMENT",`${path}.currentTarget`);
 if(!seat(value.actingSeat))add(errors,"INVALID_SEAT",`${path}.actingSeat`);
 if(!text(value.lastAction))add(errors,"INVALID_ACTION_TEXT",`${path}.lastAction`);
 validateAccounting(value.lastActionAccounting,errors,`${path}.lastActionAccounting`);
 if(!provenance(value.potProvenance))add(errors,"INVALID_PROVENANCE",`${path}.potProvenance`);
 if(!seat(value.heroSeat))add(errors,"INVALID_SEAT",`${path}.heroSeat`);
}

function validateStrategy(value,actions,recommended,errors,path){
 if(!exact(value,["kind","actionFrequencies"])||!record(value.actionFrequencies)){add(errors,"INVALID_STRATEGY",path);return}
 const entries=Object.entries(value.actionFrequencies);
 if(value.kind==="single-action"){
  if(entries.length)add(errors,"FABRICATED_SINGLE_ACTION_FREQUENCIES",`${path}.actionFrequencies`);
  return;
 }
 if(value.kind!=="mixed"||!entries.length){add(errors,"INVALID_STRATEGY_KIND",`${path}.kind`);return}
 let total=0;
 for(const [action,probability] of entries){
  if(!actions.includes(action)||typeof probability!=="number"||!Number.isFinite(probability)||probability<0||probability>1)add(errors,"INVALID_FREQUENCY_MAP",`${path}.actionFrequencies.${action}`);
  else total+=probability;
 }
 if(Math.abs(total-1)>1e-5)add(errors,"INVALID_FREQUENCY_SUM",`${path}.actionFrequencies`);
 if(!actions.includes(recommended))add(errors,"INVALID_RECOMMENDED_ACTION",path);
}

function validateDecision(value,eventCount,snapshotCount,errors,path){
 const allowed=["index","pot","potProvenance","availableActions","recommendedAction","strategy"];
 if(!exact(value,allowed)){add(errors,"INVALID_DECISION",path);return}
 if(!integer(value.index)||value.index!==eventCount||snapshotCount!==eventCount+1)add(errors,"INVALID_DECISION_INDEX",`${path}.index`);
 if(!number(value.pot)||value.potProvenance!=="recorded")add(errors,"INVALID_DECISION_POT",`${path}.pot`);
 if(!Array.isArray(value.availableActions)||!value.availableActions.length||value.availableActions.some(item=>!text(item,160)))add(errors,"INVALID_AVAILABLE_ACTIONS",`${path}.availableActions`);
 if(!text(value.recommendedAction,160)||!value.availableActions?.includes(value.recommendedAction))add(errors,"INVALID_RECOMMENDED_ACTION",`${path}.recommendedAction`);
 validateStrategy(value.strategy,value.availableActions||[],value.recommendedAction,errors,`${path}.strategy`);
}

function validateExtensible(value,kind,errors,path){
 const api=global.PokerTrainingExtensibilityContract;
 const validator=kind==="taxonomy"?api?.validateTaxonomy:api?.validateDecisionFeatures;
 if(typeof validator!=="function"){add(errors,"EXTENSIBILITY_VALIDATOR_UNAVAILABLE",path);return}
 const result=validator(value);
 for(const error of result.errors)add(errors,error.code,`${path}${error.path==="$"?"":error.path.slice(1)}`);
}

function validateHand(value,declared,errors,path,ids){
 const allowed=["handId","street","board","heroCards","heroRole","heroSeat","villainSeats","buttonSeat","display","participants","replayEvents","replaySnapshots","decision","stack","provenance","teaching","taxonomy","decisionFeatures"];
 if(!exact(value,allowed)){add(errors,"INVALID_HAND",path);return}
 if(!id(value.handId)||ids.has(value.handId))add(errors,"INVALID_HAND_ID",`${path}.handId`);else ids.add(value.handId);
 if(!text(value.street,40))add(errors,"INVALID_STREET",`${path}.street`);
 if(!Array.isArray(value.board)||value.board.length<3||value.board.some(item=>!card(item)))add(errors,"INVALID_CARDS",`${path}.board`);
 if(!Array.isArray(value.heroCards)||value.heroCards.length!==2||value.heroCards.some(item=>!card(item)))add(errors,"INVALID_CARDS",`${path}.heroCards`);
 if(value.heroRole!==null&&value.heroRole!=="IP"&&value.heroRole!=="OOP")add(errors,"INVALID_ROLE",`${path}.heroRole`);
 if(!seat(value.heroSeat)||!seat(value.buttonSeat))add(errors,"INVALID_SEAT",path);
 validateSeatList(value.villainSeats,errors,`${path}.villainSeats`);
 validateSeatList(value.participants,errors,`${path}.participants`);
 const legacyDisplay=["heroSeat","villainSeats","heroSeatProvenance","villainSeatProvenance"],buttonDisplay=[...legacyDisplay,"buttonSeat","buttonSeatProvenance"];
 if(!exact(value.display,legacyDisplay)&&!exact(value.display,buttonDisplay)){add(errors,"INVALID_DISPLAY_STATE",`${path}.display`)}else{
  if(!seat(value.display.heroSeat)||value.display.heroSeat===null)add(errors,"INVALID_DISPLAY_HERO_SEAT",`${path}.display.heroSeat`);
  validateSeatList(value.display.villainSeats,errors,`${path}.display.villainSeats`);
  if(!provenance(value.display.heroSeatProvenance)||!provenance(value.display.villainSeatProvenance))add(errors,"INVALID_PROVENANCE",`${path}.display`);
  if("buttonSeat" in value.display){
   if(!seat(value.display.buttonSeat)||value.display.buttonSeat===null)add(errors,"INVALID_DISPLAY_BUTTON_SEAT",`${path}.display.buttonSeat`);
   if(!provenance(value.display.buttonSeatProvenance))add(errors,"INVALID_PROVENANCE",`${path}.display.buttonSeatProvenance`);
  }
 }
 if(!Array.isArray(value.replayEvents))add(errors,"INVALID_REPLAY_EVENTS",`${path}.replayEvents`);else value.replayEvents.forEach((event,index)=>validateEvent(event,errors,`${path}.replayEvents[${index}]`));
 if(!Array.isArray(value.replaySnapshots)||!value.replaySnapshots.length)add(errors,"INVALID_REPLAY_SNAPSHOTS",`${path}.replaySnapshots`);else value.replaySnapshots.forEach((snapshot,index)=>validateSnapshot(snapshot,errors,`${path}.replaySnapshots[${index}]`));
 validateDecision(value.decision,value.replayEvents?.length??-1,value.replaySnapshots?.length??-1,errors,`${path}.decision`);
 if(!exact(value.stack,["startingValue","unit","provenance"])||!number(value.stack?.startingValue)||!text(value.stack?.unit,20)||!provenance(value.stack?.provenance))add(errors,"INVALID_STACK_CONVENTION",`${path}.stack`);
 const provenanceKeys=["heroSeat","villainSeats","buttonSeat","preflop","postflop","replay"];
 if(!exact(value.provenance,provenanceKeys)||provenanceKeys.some(key=>!provenance(value.provenance?.[key])))add(errors,"INVALID_PROVENANCE",`${path}.provenance`);
 if("teaching" in value){
  if(!exact(value.teaching,["prompt","headline","explanation","tip"]))add(errors,"INVALID_TEACHING_DATA",`${path}.teaching`);
  else for(const [key,child] of Object.entries(value.teaching)){if(!text(child))add(errors,"INVALID_TEACHING_DATA",`${path}.teaching.${key}`);else validateSemanticText(child,declared,errors,`${path}.teaching.${key}`)}
 }
 if("taxonomy" in value)validateExtensible(value.taxonomy,"taxonomy",errors,`${path}.taxonomy`);
 if("decisionFeatures" in value)validateExtensible(value.decisionFeatures,"decisionFeatures",errors,`${path}.decisionFeatures`);
}

function validatePublicExercise(value){
 const errors=[];
 const allowed=["runtimeVersion","schemaVersion","exampleId","language","localization","interaction","completion","hands","localizedUi"];
 if(!exact(value,allowed)){add(errors,"INVALID_EXERCISE","$");return {valid:false,errors}}
 if(value.runtimeVersion!==RUNTIME_VERSION)add(errors,"UNSUPPORTED_RUNTIME_VERSION","$.runtimeVersion");
 if(value.schemaVersion!==SCHEMA_VERSION)add(errors,"UNSUPPORTED_SCHEMA_VERSION","$.schemaVersion");
 if(!id(value.exampleId))add(errors,"INVALID_EXAMPLE_ID","$.exampleId");
 if(typeof value.language!=="string"||!/^[A-Za-z]{2,3}(?:-[A-Za-z0-9]{2,8})*$/.test(value.language))add(errors,"INVALID_LANGUAGE","$.language");
 const declared=value.localization===undefined?null:validateLocalization(value.localization,errors,"$.localization");
 if(!exact(value.interaction,["type","resultClassifications"])||value.interaction.type!=="action-choice-v1")add(errors,"UNSUPPORTED_INTERACTION_TYPE","$.interaction");
 else if(!Array.isArray(value.interaction.resultClassifications)||RESULT_CLASSIFICATIONS.some(item=>!value.interaction.resultClassifications.includes(item)))add(errors,"INVALID_RESULT_CLASSIFICATIONS","$.interaction.resultClassifications");
 if(!exact(value.completion,["mode","requiredHands"])||value.completion.mode!=="all-required"||!Number.isInteger(value.completion.requiredHands)||value.completion.requiredHands<=0)add(errors,"INVALID_COMPLETION","$.completion");
 if(!Array.isArray(value.hands)||!value.hands.length)add(errors,"INVALID_HANDS","$.hands");else{
  if(value.completion?.requiredHands!==value.hands.length)add(errors,"INVALID_COMPLETION_THRESHOLD","$.completion.requiredHands");
  const ids=new Set();value.hands.forEach((hand,index)=>validateHand(hand,declared,errors,`$.hands[${index}]`,ids));
 }
 if(!record(value.localizedUi))add(errors,"INVALID_LOCALIZED_UI","$.localizedUi");else for(const [key,child] of Object.entries(value.localizedUi)){
  if(!id(key)||!text(child))add(errors,"INVALID_LOCALIZED_UI",`$.localizedUi.${key}`);else validateSemanticText(child,declared,errors,`$.localizedUi.${key}`);
 }
 return {valid:errors.length===0,errors};
}

function loadPublicExercise(value){
 const result=validatePublicExercise(value);
 if(!result.valid)throw new Error("This exercise could not be loaded.");
 return clone(value);
}

global.PokerAcademyExportContract=Object.freeze({
 RUNTIME_VERSION,SCHEMA_VERSION,TERMINOLOGY_VERSION,RESULT_CLASSIFICATIONS,
 validatePublicExercise,loadPublicExercise
});
})(window);
