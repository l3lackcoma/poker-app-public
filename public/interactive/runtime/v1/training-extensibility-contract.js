/*
 Poker training taxonomy and decision-feature contracts — Phase B.5
 ------------------------------------------------------------------
 Definition/validation only. No selector, analytics store, explanation rewrite,
 export writer, database, or training mode is implemented here.
*/
(function(global){
"use strict";

const TAXONOMY_VERSION="training-taxonomy/v1";
const DECISION_FEATURE_VERSION="decision-features/v1";
const STABLE_ID=/^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const PROVENANCE_KINDS=Object.freeze([
 "recorded","solver-derived","calculated","inferred","assumed-for-display","unknown"
]);
const EVIDENCE_USES=Object.freeze(["strategic-evidence","display-only","unavailable"]);
const TAXONOMY_DIMENSIONS=Object.freeze({
 street:"single",positions:"multiple",positionSpot:"single",heroHandClass:"single",
 boardTexture:"multiple",actionFamily:"multiple",potType:"single",stackDepthBucket:"single",
 potSizeBucket:"single",strategyType:"multiple",difficulty:"single",conceptTags:"multiple",
 interactionSuitability:"multiple"
});
const MAX_COLLECTION=200;

function record(value){return Boolean(value)&&typeof value==="object"&&!Array.isArray(value)}
function sameKeys(value,allowed){return record(value)&&Object.keys(value).every(key=>allowed.includes(key))}
function stableId(value){return typeof value==="string"&&value.length<=120&&STABLE_ID.test(value)}
function add(errors,code,path){errors.push({code,path})}

function validateIdList(value,errors,path){
 if(!Array.isArray(value)||!value.length||value.length>MAX_COLLECTION||new Set(value).size!==value.length||value.some(item=>!stableId(item))){
  add(errors,"INVALID_STABLE_TAXONOMY_IDS",path);
 }
}

function validateTaxonomy(value){
 const errors=[];
 const allowed=["version",...Object.keys(TAXONOMY_DIMENSIONS)];
 if(!sameKeys(value,allowed)){add(errors,"INVALID_TAXONOMY","$");return {valid:false,errors}}
 if(value.version!==TAXONOMY_VERSION)add(errors,"UNSUPPORTED_TAXONOMY_VERSION","$.version");
 for(const [dimension,cardinality] of Object.entries(TAXONOMY_DIMENSIONS)){
  if(!(dimension in value))continue;
  if(cardinality==="multiple")validateIdList(value[dimension],errors,`$.${dimension}`);
  else if(!stableId(value[dimension]))add(errors,"INVALID_STABLE_TAXONOMY_ID",`$.${dimension}`);
 }
 return {valid:errors.length===0,errors};
}

function jsonValue(value,depth=0){
 if(depth>6)return false;
 if(value===null||typeof value==="string"||typeof value==="boolean")return true;
 if(typeof value==="number")return Number.isFinite(value);
 if(Array.isArray(value))return value.length<=MAX_COLLECTION&&value.every(item=>jsonValue(item,depth+1));
 if(record(value)){
  const entries=Object.entries(value);
  return entries.length<=MAX_COLLECTION&&entries.every(([key,child])=>stableId(key)&&jsonValue(child,depth+1));
 }
 return false;
}

function validateFeature(feature,errors,path,ids){
 const allowed=["featureId","value","unit","provenance","evidenceUse"];
 if(!sameKeys(feature,allowed)){add(errors,"INVALID_DECISION_FEATURE",path);return}
 if(!stableId(feature.featureId)||ids.has(feature.featureId))add(errors,"INVALID_FEATURE_ID",`${path}.featureId`);
 else ids.add(feature.featureId);
 if("unit" in feature&&!stableId(feature.unit))add(errors,"INVALID_FEATURE_UNIT",`${path}.unit`);
 if(!EVIDENCE_USES.includes(feature.evidenceUse))add(errors,"INVALID_EVIDENCE_USE",`${path}.evidenceUse`);
 const provenance=feature.provenance;
 if(!sameKeys(provenance,["kind","methodVersion"])||!PROVENANCE_KINDS.includes(provenance.kind)){
  add(errors,"INVALID_FEATURE_PROVENANCE",`${path}.provenance`);
  return;
 }
 if("methodVersion" in provenance&&!stableId(provenance.methodVersion))add(errors,"INVALID_PROVENANCE_METHOD",`${path}.provenance.methodVersion`);
 if(provenance.kind==="assumed-for-display"&&feature.evidenceUse!=="display-only"){
  add(errors,"DISPLAY_ASSUMPTION_USED_AS_EVIDENCE",`${path}.evidenceUse`);
 }
 if(provenance.kind==="unknown"){
  if("value" in feature)add(errors,"UNKNOWN_FEATURE_HAS_VALUE",`${path}.value`);
  if(feature.evidenceUse!=="unavailable")add(errors,"UNKNOWN_FEATURE_EVIDENCE_USE",`${path}.evidenceUse`);
 }else if(!("value" in feature)||!jsonValue(feature.value)){
  add(errors,"INVALID_FEATURE_VALUE",`${path}.value`);
 }
}

function validateDecisionFeatures(value){
 const errors=[];
 if(!sameKeys(value,["version","features"])){add(errors,"INVALID_DECISION_FEATURES","$");return {valid:false,errors}}
 if(value.version!==DECISION_FEATURE_VERSION)add(errors,"UNSUPPORTED_DECISION_FEATURE_VERSION","$.version");
 if(!Array.isArray(value.features)||!value.features.length||value.features.length>MAX_COLLECTION)add(errors,"INVALID_DECISION_FEATURE_LIST","$.features");
 else{
  const ids=new Set();
  value.features.forEach((feature,index)=>validateFeature(feature,errors,`$.features[${index}]`,ids));
 }
 return {valid:errors.length===0,errors};
}

global.PokerTrainingExtensibilityContract={
 TAXONOMY_VERSION,DECISION_FEATURE_VERSION,TAXONOMY_DIMENSIONS,
 PROVENANCE_KINDS,EVIDENCE_USES,validateTaxonomy,validateDecisionFeatures
};
})(window);
