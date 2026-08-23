/* Poker Academy training renderer v2 — responsive table, appearance controls, replay UX, and evidence-based coaching. */
(function(global){
"use strict";

const LOAD_ERROR="This exercise could not be loaded.";
const SEATS=["UTG","UTG+1","UTG+2","MP (LJ)","MP (HJ)","CO","BTN","SB","BB"];
const SUITS={c:"♣",d:"♦",h:"♥",s:"♠"};
const MIXED_SUPPORT_THRESHOLD=.05;
const DEFAULT_APPEARANCE=Object.freeze({
 cardFace:"jumbo",cardBack:"academy",cardScale:"standard",fourColorDeck:false,
 feltTheme:"emerald",orientation:"hero-bottom",reducedMotion:false
});
const APPEARANCE_OPTIONS=Object.freeze({
 cardFace:["jumbo","classic","minimal"],
 cardBack:["academy","diamond","royal","minimal"],
 cardScale:["compact","standard","large"],
 feltTheme:["emerald","midnight","charcoal","burgundy","royal"],
 orientation:["hero-bottom","fixed"]
});

function element(tag,className,text){const node=global.document.createElement(tag);if(className)node.className=className;if(text!==undefined)node.textContent=text;return node}
function ui(exercise,key,fallback){return exercise.localizedUi[key]||fallback}
function termMap(){const registry=global.PokerAcademyTerminologyRegistry;return new Map(registry.terms.map(term=>[term.id,term]))}
function appendSemanticText(parent,text,terms){
 let cursor=0;
 while(cursor<text.length){
  const start=text.indexOf("{POKER:",cursor);
  if(start<0){parent.append(global.document.createTextNode(text.slice(cursor)));return}
  if(start>cursor)parent.append(global.document.createTextNode(text.slice(cursor,start)));
  const end=text.indexOf("}",start+7);
  if(end<0){parent.append(global.document.createTextNode(text.slice(start)));return}
  const termId=text.slice(start+7,end),term=terms.get(termId);
  if(!term)parent.append(global.document.createTextNode(text.slice(start,end+1)));
  else{
   const token=element(term.directionBehavior==="ltr-isolate"?"bdi":"span","poker-term",term.canonicalDisplay);
   if(term.directionBehavior==="ltr-isolate")token.dir="ltr";
   token.dataset.termId=term.id;token.title=term.glossaryDefinitionKey;parent.append(token);
  }
  cursor=end+1;
 }
}
function textNode(tag,className,text,terms){const node=element(tag,className);appendSemanticText(node,text,terms);return node}
function reconstructedPot(snapshot){return snapshot.settledPot+Object.values(snapshot.commitments).reduce((total,value)=>total+Number(value||0),0)}
function displayPot(hand,snapshot,isDecision,hasDecisionPreview=false){return isDecision&&!hasDecisionPreview&&Number.isFinite(hand.decision.pot)?hand.decision.pot:reconstructedPot(snapshot)}
function numeric(value){const n=Number(value);return Number.isInteger(n)?String(n):n.toFixed(1)}
function formatAmount(value,unit,approx=false){return `${approx?"~":""}${numeric(value)} ${unit}`}
function shortSeatLabel(seat){return seat==="MP (LJ)"?"LJ":seat==="MP (HJ)"?"HJ":seat}
function displayPositionLabel(hand,seat,isHero,isVillain){
 return shortSeatLabel(seat);
}
function formatPercent(probability){const pct=Number(probability)*100;return pct>=1?`${pct.toFixed(1)}%`:`${pct.toFixed(2)}%`}
function cardText(code){const parts=cardParts(code);return parts?`${parts.rank}${parts.suit}`:String(code||"")}
function formatDecisionAction(hand,action){
 const raw=String(action||"").trim(),pot=Number(hand?.decision?.pot);
 if(/^CHECK$/i.test(raw))return "Check";
 if(/^CALL$/i.test(raw))return "Call";
 if(/^FOLD$/i.test(raw))return "Fold";
 const bet=/^BET\s+([0-9]+(?:\.[0-9]+)?)$/i.exec(raw);
 if(bet){const amount=Number(bet[1]),pct=Number.isFinite(pot)&&pot>0?amount/pot*100:null;return `Bet ${numeric(amount)}${pct===null?"":` (${numeric(pct)}% pot)`}`;}
 const raise=/^RAISE\s+([0-9]+(?:\.[0-9]+)?)$/i.exec(raw);if(raise)return `Raise to ${numeric(Number(raise[1]))}`;
 return raw.replace(/_/g," ").replace(/\b([A-Z]+)\b/g,word=>word.length<=4?word[0]+word.slice(1).toLowerCase():word);
}
function seatIndex(seat){return SEATS.indexOf(seat)}
function visualSlotForSeat(seat,heroSeat,orientation){
 const index=seatIndex(seat);if(index<0)return 0;
 if(orientation!=="hero-bottom")return index;
 const heroIndex=seatIndex(heroSeat);if(heroIndex<0)return index;
 const bottomSlot=6;return (index+(bottomSlot-heroIndex)+SEATS.length)%SEATS.length;
}
function sanitizeAppearance(value){
 if(!value||typeof value!=="object"||Array.isArray(value))return {...DEFAULT_APPEARANCE};
 const result={...DEFAULT_APPEARANCE};
 for(const key of ["cardFace","cardBack","cardScale","feltTheme","orientation"]){if(APPEARANCE_OPTIONS[key].includes(value[key]))result[key]=value[key]}
 if(typeof value.fourColorDeck==="boolean")result.fourColorDeck=value.fourColorDeck;
 if(typeof value.reducedMotion==="boolean")result.reducedMotion=value.reducedMotion;
 return result;
}
function applyAppearance(preferences){
 const doc=global.document.documentElement;
 doc.dataset.cardFace=preferences.cardFace;doc.dataset.cardBack=preferences.cardBack;doc.dataset.cardScale=preferences.cardScale;
 doc.dataset.feltTheme=preferences.feltTheme;doc.dataset.orientation=preferences.orientation;
 doc.dataset.fourColor=preferences.fourColorDeck?"true":"false";doc.dataset.reducedMotion=preferences.reducedMotion?"true":"false";
}
function emitAppearance(preferences){
 if(global.parent===global)return;
 global.parent.postMessage({source:"poker-interactive-example",type:"APPEARANCE_UPDATED",preferences:{...preferences}},"*");
}
function cardParts(code){const match=/^([2-9TJQKA])([cdhs])$/i.exec(String(code||""));return match?{rank:match[1].toUpperCase(),suitCode:match[2].toLowerCase(),suit:SUITS[match[2].toLowerCase()]||""}:null}
function cardNode(code,hidden=false){
 const card=element("span",hidden?"playing-card card-back":"playing-card");
 if(hidden){card.append(element("span","card-back-mark","PA"));return card}
 const parts=cardParts(code);if(!parts){card.textContent=String(code||"");return card}
 card.dataset.suit=parts.suitCode;
 const top=element("span","card-corner card-corner-top");top.append(element("strong","card-rank",parts.rank),element("span","card-suit",parts.suit));
 const center=element("span","card-center-suit",parts.suit);
 const bottom=element("span","card-corner card-corner-bottom");bottom.append(element("strong","card-rank",parts.rank),element("span","card-suit",parts.suit));
 card.append(top,center,bottom);return card;
}
function renderCards(cards,hidden=false){const row=element("div","card-row");for(const card of cards)row.append(cardNode(card,hidden));return row}
function featureMap(hand){const map=new Map();for(const feature of hand.decisionFeatures?.features||[])map.set(feature.featureId,feature);return map}
function featureValue(features,id,fallback){const feature=features.get(id);return feature&&"value" in feature?feature.value:fallback}
function isStrategicFeature(features,id){const feature=features.get(id);return Boolean(feature&&feature.evidenceUse==="strategic-evidence"&&feature.provenance?.kind!=="assumed-for-display"&&feature.provenance?.kind!=="unknown")}
function boardTexture(hand,features){
 const explicit=featureValue(features,"board-texture",null);if(typeof explicit==="string")return explicit;
 const cards=hand.board.map(cardParts).filter(Boolean);if(!cards.length)return "unknown";
 const suits=new Set(cards.map(card=>card.suitCode));if(suits.size===1)return "monotone";if(suits.size===2)return "two-tone";return "rainbow";
}
function heroHandClass(hand,features){
 const explicit=featureValue(features,"hero-hand-class",null);if(typeof explicit==="string")return explicit;
 const hole=hand.heroCards.map(cardParts).filter(Boolean),board=hand.board.map(cardParts).filter(Boolean);if(hole.length!==2)return "made hand";
 if(hole[0].rank===hole[1].rank&&board.some(card=>card.rank===hole[0].rank))return "set";
 return "made hand";
}
function humanHandClass(value,hand){if(value==="set"){const rank=cardParts(hand.heroCards[0])?.rank;return rank?`a set of ${rank}s`:"a set"}return String(value||"made hand").replace(/-/g," ")}
function normalizeActionText(event){
 if(!event)return "";const actor=event.actorSeat?shortSeatLabel(event.actorSeat):"";const unit=event.unit||"bb";
 if(event.type==="deal-board")return (event.cards||[]).map(code=>{const p=cardParts(code);return p?`${p.rank}${p.suit}`:code}).join(" ");
 if(event.type==="raise"&&Number.isFinite(event.targetCommitment))return `${actor} raises to ${numeric(event.targetCommitment)} ${unit}`;
 if(event.type==="bet"&&Number.isFinite(event.targetCommitment))return `${actor} bets ${numeric(event.targetCommitment)} ${unit}`;
 if(event.type==="call")return `${actor} calls`;
 if(event.type==="deal-board")return `${event.street} dealt ${(event.cards||[]).map(cardText).join(" ")}`;
 if(event.type==="check")return `${actor} checks`;
 if(event.type==="fold")return `${actor} folds`;
 return String(event.actionText||"").replaceAll("MP (HJ)","HJ").replaceAll("MP (LJ)","LJ").replace(/ \((?:IP|OOP)\)/g,"").replace(/(\d)bb\b/g,"$1 bb");
}
function actionBubbleText(event){
 if(!event?.actorSeat)return "";const unit=event.unit||"bb",delta=Number(event.accounting?.contributionDelta);
 if(event.type==="raise"&&Number.isFinite(event.targetCommitment))return `Raise to ${numeric(event.targetCommitment)} ${unit}`;
 if(event.type==="bet"&&Number.isFinite(event.targetCommitment))return `Bet ${numeric(event.targetCommitment)} ${unit}`;
 if(event.type==="call")return Number.isFinite(delta)&&delta>0?`Call ${numeric(delta)} ${unit}`:"Call";
 if(event.type==="check")return "Check";
 if(event.type==="fold")return "Fold";
 const normalized=normalizeActionText(event),actor=shortSeatLabel(event.actorSeat);return normalized.startsWith(`${actor} `)?normalized.slice(actor.length+1):normalized;
}
function actionContribution(event){
 if(!event?.actorSeat||!["bet","call","raise"].includes(event.type))return null;const delta=Number(event.accounting?.contributionDelta);return Number.isFinite(delta)&&delta>0?delta:null;
}
function previewDecisionAction(hand,snapshot,answer){
 if(!answer?.action)return null;
 const heroSeat=hand.display?.heroSeat||hand.heroSeat;if(!heroSeat)return null;
 const next=JSON.parse(JSON.stringify(snapshot)),raw=String(answer.action).trim(),unit=hand.stack?.unit||"bb";
 const currentCommitment=Number(next.commitments?.[heroSeat]||0),previousCurrentTarget=Number(next.currentTarget||0),stackKnown=hand.stack?.provenance!=="unknown",availableStack=stackKnown?Number(next.stacks?.[heroSeat]):NaN;
 let type=null,targetCommitment=currentCommitment;
 if(/^CHECK$/i.test(raw))type="check";
 else if(/^FOLD$/i.test(raw))type="fold";
 else if(/^CALL$/i.test(raw)){type="call";targetCommitment=previousCurrentTarget}
 else{
  const bet=/^BET\s+([0-9]+(?:\.[0-9]+)?)$/i.exec(raw),raise=/^RAISE\s+([0-9]+(?:\.[0-9]+)?)$/i.exec(raw);
  if(bet){type="bet";targetCommitment=Number(bet[1])}
  else if(raise){type="raise";targetCommitment=Number(raise[1])}
 }
 if(!type)return null;
 const requestedDelta=Math.max(0,targetCommitment-currentCommitment),contributionDelta=Number.isFinite(availableStack)?Math.min(availableStack,requestedDelta):requestedDelta;
 targetCommitment=currentCommitment+contributionDelta;
 const accounting={currentCommitment,targetCommitment,contributionDelta,raiseIncrement:type==="raise"?Math.max(0,targetCommitment-previousCurrentTarget):null,previousCurrentTarget};
 if(["bet","call","raise"].includes(type)){
  next.commitments[heroSeat]=targetCommitment;
  if(Number.isFinite(availableStack))next.stacks[heroSeat]=Math.max(0,availableStack-contributionDelta);
  if(type!=="call")next.currentTarget=Math.max(previousCurrentTarget,targetCommitment);
 }else if(type==="fold")next.folded[heroSeat]=true;
 next.actingSeat=heroSeat;next.lastAction=`Your choice: ${formatDecisionAction(hand,raw)}`;next.lastActionAccounting=accounting;
 return {snapshot:next,event:{type,street:hand.decision.street||hand.street,actorSeat:heroSeat,targetCommitment,unit,actionText:next.lastAction,provenance:"assumed-for-display",accounting,previewChoice:true,previewAction:raw}};
}
function renderActionHistory(container,hand,replayIndex){
 container.replaceChildren();const title=element("div","history-title","Action history"),list=element("div","history-list");container.append(title,list);
 if(replayIndex===0){list.append(element("span","history-empty","Hand begins"));return}
 let lastStreet="";
 hand.replayEvents.slice(0,replayIndex).forEach((event,index)=>{
  if(event.street!==lastStreet){list.append(element("span","history-street",event.street));lastStreet=event.street}
  const item=element("span",`history-action${index===replayIndex-1?" current":""}`,normalizeActionText(event));list.append(item);
 });
}
function renderTable(container,hand,snapshot,isDecision,preferences,currentEvent,animateCurrentAction){
 container.replaceChildren();container.dir="ltr";
 const table=element("section","poker-table");table.setAttribute("aria-label","Poker table");
 const villains=new Set(hand.display?.villainSeats||hand.villainSeats||[]),heroSeat=hand.display?.heroSeat||hand.heroSeat,active=new Set([...(hand.participants||[]),heroSeat,...villains].filter(Boolean));
 const lastActor=currentEvent?.actorSeat||null,chipContribution=actionContribution(currentEvent),hasDecisionPreview=Boolean(currentEvent?.previewChoice);
 for(const seat of SEATS){
  const slot=visualSlotForSeat(seat,heroSeat,preferences.orientation),node=element("div",`seat seat-slot-${slot}`);node.dataset.seat=seat;
  if(active.has(seat))node.classList.add("in-hand");else node.classList.add("inactive");
  if(snapshot.folded?.[seat])node.classList.add("folded");
  const isHero=heroSeat===seat,isVillain=villains.has(seat),justActed=lastActor===seat;if(justActed)node.classList.add("just-acted");if(isDecision&&!hasDecisionPreview&&isHero)node.classList.add("to-act");
  if(isHero)node.classList.add("hero");if(isVillain)node.classList.add("villain");
  const shortSeat=shortSeatLabel(seat),positionLabel=displayPositionLabel(hand,seat,isHero,isVillain),pod=element("div","seat-pod");
  const avatar=element("span","seat-avatar",positionLabel);pod.append(avatar);
  if(active.has(seat)){
   const info=element("span","seat-info");info.append(element("strong","seat-name",isHero?"Hero":isVillain?"Opponent":"Player"));
   const stackUnknown=hand.stack?.provenance==="unknown",stackValue=snapshot.stacks?.[seat]??hand.stack?.startingValue,stackApprox=hand.stack?.provenance==="assumed-for-display";
   if(stackUnknown){const stack=element("span","seat-stack seat-stack-unknown","Stack not recorded");stack.title="Exact stack depth is unavailable for this spot.";info.append(stack)}else if(stackValue!==undefined){const stack=element("span","seat-stack",formatAmount(stackValue,hand.stack?.unit||"bb",stackApprox));if(stackApprox)stack.title="Display-only stack estimate; exact stack is not recorded for this spot.";info.append(stack)}
   pod.append(info);
  }else pod.setAttribute("aria-label",positionLabel);
  node.append(pod);
  if(justActed&&currentEvent?.actorSeat){const bubble=element("div","player-action-bubble",actionBubbleText(currentEvent));bubble.setAttribute("role","status");bubble.setAttribute("aria-label",`${shortSeat} ${actionBubbleText(currentEvent)}`);node.append(bubble)}
  if(isHero){const cards=renderCards(hand.heroCards);cards.classList.add("hole-cards","hero-cards");node.append(cards)}
  else if(isVillain){const cards=renderCards(["?","?"],true);cards.classList.add("hole-cards","villain-cards");node.append(cards)}
  table.append(node);
 }
 for(const seat of SEATS){
  const commitment=Number(snapshot.commitments?.[seat]||0);if(!active.has(seat)||commitment<=0)continue;
  const slot=visualSlotForSeat(seat,heroSeat,preferences.orientation),justActed=lastActor===seat&&chipContribution!==null,animateChips=animateCurrentAction&&justActed,marker=element("div",`bet-marker bet-slot-${slot}${animateChips?" just-acted":""}`);marker.dataset.seat=seat;
  const chips=element("span","chip-stack-visual");for(let i=0;i<3;i++)chips.append(element("span",`chip-disc chip-disc-${i+1}`));
  const amount=element("span","bet-amount",formatAmount(commitment,hand.stack?.unit||"bb"));marker.append(chips,amount);
  if(justActed){const moved=element("span","chip-move-label",`+${formatAmount(chipContribution,hand.stack?.unit||"bb")}`);marker.append(moved);marker.title=`${shortSeatLabel(seat)} moved ${formatAmount(chipContribution,hand.stack?.unit||"bb")} into the pot`;}
  table.append(marker);
 }
 const buttonSeat=hand.buttonSeat||hand.display?.buttonSeat;
 if(buttonSeat){const slot=visualSlotForSeat(buttonSeat,heroSeat,preferences.orientation),button=element("span",`dealer-button dealer-slot-${slot}`,"D");button.dataset.seat=buttonSeat;button.title=`Dealer button — ${shortSeatLabel(buttonSeat)}${hand.buttonSeat?"":" (training layout)"}`;table.append(button)}
 const brand=element("div","table-brand","POKER ACADEMY");brand.setAttribute("aria-hidden","true");table.append(brand);
 const center=element("div","table-center"),pot=element("p","pot-label",`Pot ${formatAmount(displayPot(hand,snapshot,isDecision,hasDecisionPreview),hand.stack?.unit||"bb")}`);
 const board=renderCards(snapshot.board);board.classList.add("board-cards");if(animateCurrentAction&&currentEvent?.type==="deal-board")board.classList.add("board-deal-animation");const street=element("p","street-label",snapshot.street||"");center.append(pot,board,street);if(animateCurrentAction&&currentEvent?.type==="deal-board")center.classList.add("spot-reveal-animation");table.append(center);
 container.append(table);
 const displayAssumed=hand.display?.heroSeatProvenance==="assumed-for-display"||hand.display?.villainSeatProvenance==="assumed-for-display"||hand.display?.buttonSeatProvenance==="assumed-for-display";
 if(displayAssumed){const layout=element("p","display-layout-note",`Training layout: ${shortSeatLabel((hand.display?.villainSeats||[])[0]||"BTN")} vs ${shortSeatLabel(heroSeat)}. Exact physical seats are not recorded for this spot, so this layout is not used as strategic evidence.`);container.append(layout)}
 if(isDecision){
  const turn=element("div",`hero-turn-banner${hasDecisionPreview?" choice-preview":""}`),heroLabel=shortSeatLabel(heroSeat);
  turn.append(element("span","turn-dot"),global.document.createTextNode(hasDecisionPreview?`Your choice • ${formatDecisionAction(hand,currentEvent.previewAction)}`:`Hero to act • ${heroLabel}`));container.append(turn)
 }
}

function classificationFor(hand,action){
 if(hand.decision.strategy.kind==="mixed"){const frequency=Number(hand.decision.strategy.actionFrequencies[action]||0);if(frequency>=MIXED_SUPPORT_THRESHOLD)return "correct";if(frequency>0)return "reasonable-alternative";return "incorrect"}
 return action.toLowerCase()===hand.decision.recommendedAction.toLowerCase()?"correct":"incorrect";
}
function strategyDistribution(hand){
 if(hand.decision.strategy.kind!=="mixed")return null;
 const section=element("section","strategy-distribution"),heading=element("h4","strategy-distribution-title","Recorded solver mix");section.append(heading);
 for(const action of hand.decision.availableActions){const probability=Number(hand.decision.strategy.actionFrequencies[action]||0),row=element("div","strategy-frequency-row"),top=element("div","strategy-frequency-labels");top.append(element("span","strategy-frequency-action",formatDecisionAction(hand,action)),element("strong","strategy-frequency-value",formatPercent(probability)));const progress=element("progress","strategy-frequency-bar");progress.max=1;progress.value=probability;progress.setAttribute("aria-label",`${formatDecisionAction(hand,action)} ${formatPercent(probability)}`);row.append(top,progress);section.append(row)}
 return section;
}
function makeDetail(title,text,terms,open=false){const details=element("details","coach-detail");if(open)details.open=true;const summary=element("summary","coach-detail-title",title);const body=textNode("p","coach-detail-body",text,terms);details.append(summary,body);return details}
function provenanceSummary(hand){
 const features=hand.decisionFeatures?.features||[];const recorded=[],derived=[],displayOnly=[],unknown=[];
 for(const feature of features){const label=feature.featureId.replace(/-/g," ");const kind=feature.provenance?.kind;if(feature.evidenceUse==="display-only")displayOnly.push(label);else if(kind==="recorded")recorded.push(label);else if(kind==="solver-derived"||kind==="calculated"||kind==="inferred")derived.push(label);else if(kind==="unknown")unknown.push(label)}
 const parts=[];if(recorded.length)parts.push(`Recorded: ${recorded.join(", ")}.`);if(derived.length)parts.push(`Derived with declared provenance: ${derived.join(", ")}.`);if(displayOnly.length)parts.push(`Display-only assumptions: ${displayOnly.join(", ")} — these are not used as strategic evidence.`);if(unknown.length)parts.push(`Unavailable/unknown: ${unknown.join(", ")}.`);return parts.join(" ")
}
function conditionalAlternativeNote(hand,action,preferred){
 const family=(value)=>String(value||"").trim().split(/\s+/)[0].toLowerCase();
 const chosen=family(action),base=[];let caution=[];
 if(chosen==="call"){
  base.push("Villain contains more bluffs or semi-bluffs than the baseline assumption","raising would fold out too many worse hands","keeping the pot smaller improves future-street realization");
  caution.push("Villain is strongly value-heavy","future streets are difficult to realize out of position");
 }else if(chosen==="fold"){
  base.push("reliable evidence shows severe underbluffing or a much stronger value range","the price to continue becomes materially worse","tournament risk premium is unusually high");
  caution.push("Hero has a strong made hand or robust draw","Villain can still contain enough bluffs or worse value");
 }else if(chosen==="raise"){
  base.push("worse hands or draws can continue","Villain overfolds","denying equity or building value is especially important");
  caution.push("Villain continues almost only with stronger hands","effective stack makes the raise over-commit Hero");
 }else if(chosen==="bet"){
  base.push("Villain overfolds","Hero benefits from value/protection","checking gives away too much equity realization");
  caution.push("Villain check-raises aggressively","the defender's range interacts strongly with the board");
 }else if(chosen==="check"){
  base.push("pot control and protecting the checking range matter more","Villain stabs too aggressively when checked to");
  caution.push("Hero benefits strongly from immediate value, protection, or equity denial");
 }
 const when=base.length?` It can become more attractive if ${base.join("; ")}.`:"";
 const risk=caution.length?` It becomes less attractive if ${caution.join("; ")}.`:"";
 return `${formatDecisionAction(hand,action)} is not the recorded preferred action here.${when}${risk} These are conditional poker factors, not claims that those conditions are present in this example. Opponent tendencies, range composition, effective stack, sizing, future-street playability, rake, and tournament pressure must be known before they are used as evidence.`;
}
function coachSections(exercise,hand,result){
 const features=featureMap(hand),texture=boardTexture(hand,features),handClass=heroHandClass(hand,features),hero=shortSeatLabel(hand.display?.heroSeat||hand.heroSeat),villain=shortSeatLabel((hand.display?.villainSeats||hand.villainSeats||[])[0]||"BTN"),preferred=hand.decision.recommendedAction;
 const isSet=handClass==="set",isMonotone=texture==="monotone",isMixed=hand.decision.strategy.kind==="mixed";
 if(isMixed){
  const drawProfile=featureValue(features,"hero-draw-profile",null);
  const handText=drawProfile==="nut-flush-draw-gutshot-two-overcards"?`Hero holds A♠ Q♠ on T♠ 9♠ 8♦: an ace-high (nut) flush draw, a gutshot that completes with a J, and two overcards. Pairing an overcard is not guaranteed to be a clean out, so the important point is that Hero has substantial drawing potential rather than a made hand.`:`Hero has ${humanHandClass(handClass,hand)}. The recorded strategy uses more than one action, so evaluate the hand as part of a range rather than searching for one mandatory button.`;
  const textureText=texture==="connected-two-tone"?`T♠ 9♠ 8♦ is highly connected and two-tone. Many turn cards can change relative hand strength, complete straights, or add/complete flushes, so this is a dynamic flop rather than a static one.`:`The board is ${String(texture).replace(/-/g," ")}. Its texture affects how aggressively ranges can bet and how much equity checked hands can retain.`;
  const positionText=`Hero is shown as ${hero} against ${villain} in the training layout. Exact physical seats, preflop history, effective stack, and range construction are not recorded for this spot. The table positions are visual aids; stack depth is intentionally not displayed as a number.`;
  const frequencies=hand.decision.availableActions.map(action=>`${formatDecisionAction(hand,action)} ${formatPercent(hand.decision.strategy.actionFrequencies[action]||0)}`).join(", ");
  const preferredText=hand.teaching?.explanation||`This is a genuine mixed-strategy decision. The solver allocates meaningful frequency to multiple actions rather than prescribing one pure action. A strong draw can conceptually support both betting as a semi-bluff and checking to retain equity in the checking range; the recorded frequencies confirm that both actions are used here, while the missing EV/range data means we should not invent a more specific cause.`;
  const alternativeTexts=`Recorded distribution: ${frequencies} Actions at or above ${(MIXED_SUPPORT_THRESHOLD*100).toFixed(0)}% are treated as strategy-supported for this training question. Very low-frequency actions are shown honestly but are not rewarded as a practical choice.`;
  const frequencyText=`The strategy is approximately ${frequencies}. These are genuine recorded solver frequencies. They are not reconstructed or fabricated. The record does not include action EVs, so a near-even mix should not be reported as an exact EV tie or exact indifference proof.`;
  const coachTip=hand.teaching?.tip||`When a solver mixes substantially between actions, learn the strategic class of the spot before memorizing a percentage. For practical simplification, you may choose one action only after checking its EV cost; this record does not contain EV loss, so no simplification claim is made here.`;
  return {handText,textureText,positionText,preferredText,alternatives:alternativeTexts,coachTip,frequencyText,provenanceText:provenanceSummary(hand),result,mixed:true};
 }
 const handText=isSet&&isMonotone?`Hero has ${humanHandClass(handClass,hand)}. That is a very strong made hand, but on a monotone flop it is not the nuts because a made flush is already possible.`:`Hero has ${humanHandClass(handClass,hand)}. Evaluate that hand strength together with the board rather than in isolation.`;
 const textureText=isMonotone?`The flop is monotone: all three community cards share a suit. That immediately allows made flushes and changes how strongly non-flush made hands and draws should be treated.`:`The board is ${String(texture).replace(/-/g," ")}. Its texture changes which hands are already made, which draws exist, and how vulnerable one-pair or stronger holdings are.`;
 const positionText=hand.heroRole==="OOP"?`Hero is ${hero} against ${villain} and is out of position. Hero bet the flop and then faced a raise, so the decision comes after Villain has shown additional strength or aggression.`:`Hero is ${hero} against ${villain}. Position changes how easily Hero can control pot size and realize equity on later streets.`;
 let preferredText=hand.teaching?.explanation||`${preferred} is the recorded preferred action for this exercise.`;
 if(isSet&&isMonotone)preferredText=`${preferred} is the solver-derived preferred action recorded for this spot. With a set, Hero has a high-value made hand that can continue aggressively even though the monotone texture means made flushes exist. Raising builds the pot with a very strong hand and makes continuing hands pay more to realize future equity. The exact size is context from this solved decision, not a universal rule.`;
 const alternativeTexts=[];
 for(const action of hand.decision.availableActions){if(action===preferred)continue;alternativeTexts.push(conditionalAlternativeNote(hand,action,preferred))}
 const conceptTags=hand.taxonomy?.conceptTags||[];const coachTip=conceptTags.includes("board-texture")||conceptTags.includes("monotone-board")?`Module focus: read the texture first. On a monotone flop, ask: Can a flush already exist? How strong is my made hand if I do not have a flush? Which future cards can change relative hand strength? The exact ${preferred.replace(/^Raise\s*/i,"")} sizing is recorded context, not something to memorize from this module.`:(hand.teaching?.tip||"Connect the action to hand strength, board texture, position, and the evidence actually available.");
 const frequencyText=`This is a single-action source example. ${preferred} is the recorded preferred action, but no action-frequency distribution is available. Do not interpret it as “100%.”`;
 return {handText,textureText,positionText,preferredText,alternatives:alternativeTexts.join(" "),coachTip,frequencyText,provenanceText:provenanceSummary(hand),result,mixed:false};
}
function renderFeedback(feedback,exercise,hand,result,terms){
 feedback.replaceChildren();if(!result){feedback.hidden=true;return}feedback.hidden=false;
 const mixed=hand.decision.strategy.kind==="mixed";let label;if(mixed){label=result.classification==="correct"?"Solver-supported action":result.classification==="reasonable-alternative"?"Rare solver action":"Not in recorded mix"}else label=result.classification==="correct"?ui(exercise,"correct","Correct"):ui(exercise,"reasonableAlternative","Alternative — not preferred here");
 const header=element("div",`coach-result result-${result.classification}`);header.append(element("span","coach-result-label",label),element("span","coach-result-action",formatDecisionAction(hand,result.action)));feedback.append(header);
 if(mixed){const summary=element("p","coach-preferred","This spot uses a mixed strategy. More than one action can be strategically supported.");feedback.append(summary);const distribution=strategyDistribution(hand);if(distribution)feedback.append(distribution)}else{const preferred=element("p","coach-preferred");preferred.append(global.document.createTextNode("Recorded preferred action: "),element("strong","",hand.decision.recommendedAction));feedback.append(preferred)}
 const sections=coachSections(exercise,hand,result);
 if(hand.teaching?.headline)feedback.append(textNode("h3","teaching-headline",hand.teaching.headline,terms));
 feedback.append(makeDetail("Your Hand",sections.handText,terms,true),makeDetail("Board Texture",sections.textureText,terms,true),makeDetail("Position & Available Context",sections.positionText,terms),makeDetail(sections.mixed?"Why a Mixed Strategy Can Appear":"Why the Preferred Action Works",sections.preferredText,terms,true),makeDetail(sections.mixed?"Practical Interpretation":"Why Not the Alternatives?",sections.alternatives,terms),makeDetail("Strategy / Frequency Evidence",sections.frequencyText,terms,true),makeDetail("Known / Unknown Context",sections.provenanceText||"Only evidence with declared non-display provenance is used for strategic reasoning.",terms));
 const tip=element("aside","coach-tip");tip.append(element("strong","","Coach tip: "),global.document.createTextNode(sections.coachTip));feedback.append(tip);
}
function buildAppearancePanel(preferences,onChange){
 const details=element("details","appearance-settings"),summary=element("summary","appearance-summary","Display"),panel=element("div","appearance-panel");details.append(summary,panel);
 function addSelect(labelText,key,options,labels){const label=element("label","appearance-field"),caption=element("span","appearance-label",labelText),select=element("select","appearance-select");for(const option of options){const node=element("option","",labels?.[option]||option.replace(/-/g," "));node.value=option;if(preferences[key]===option)node.selected=true;select.append(node)}select.addEventListener("change",()=>onChange({[key]:select.value}));label.append(caption,select);panel.append(label);return select}
 const controls={};controls.cardFace=addSelect("Card face","cardFace",APPEARANCE_OPTIONS.cardFace,{jumbo:"Jumbo index",classic:"Classic",minimal:"Minimal"});controls.cardBack=addSelect("Card back","cardBack",APPEARANCE_OPTIONS.cardBack,{academy:"Academy",diamond:"Diamond",royal:"Royal",minimal:"Minimal"});controls.cardScale=addSelect("Card size","cardScale",APPEARANCE_OPTIONS.cardScale,{compact:"Compact",standard:"Standard",large:"Large"});controls.feltTheme=addSelect("Felt","feltTheme",APPEARANCE_OPTIONS.feltTheme,{emerald:"Emerald",midnight:"Midnight",charcoal:"Charcoal",burgundy:"Burgundy",royal:"Royal blue"});controls.orientation=addSelect("Table orientation","orientation",APPEARANCE_OPTIONS.orientation,{"hero-bottom":"Hero at bottom",fixed:"Fixed seats"});
 for(const [key,labelText] of [["fourColorDeck","Four-color deck"],["reducedMotion","Reduce motion"]]){const label=element("label","appearance-toggle"),input=element("input");input.type="checkbox";input.checked=preferences[key];input.addEventListener("change",()=>onChange({[key]:input.checked}));label.append(input,global.document.createTextNode(labelText));panel.append(label);controls[key]=input}
 return {details,controls};
}
function syncAppearanceControls(controls,preferences){for(const key of ["cardFace","cardBack","cardScale","feltTheme","orientation"])if(controls[key])controls[key].value=preferences[key];for(const key of ["fourColorDeck","reducedMotion"])if(controls[key])controls[key].checked=preferences[key]}

function initialize(){
 const root=global.document.getElementById("exercise-root");
 try{
  const contract=global.PokerAcademyExportContract,bridgeApi=global.PokerAcademyEventBridge;if(!root||!contract||!bridgeApi)throw new Error(LOAD_ERROR);
  const exercise=contract.loadPublicExercise(global.PokerAcademyExerciseData),terms=termMap(),session=bridgeApi.createActionChoiceSession(exercise);
  let handIndex=0,replayIndex=0,questionRevealed=false,playTimer=null,playbackSpeed=1,preferences={...DEFAULT_APPEARANCE},shouldAnimateCurrentAction=false,shouldAnimateDecisionPreview=false;const answered=new Map(),decisionSeen=new Set();applyAppearance(preferences);
  root.replaceChildren();root.dir=exercise.localization?.direction||"ltr";
  const shell=element("article","exercise-shell"),toolbar=element("header","trainer-toolbar"),counter=element("p","hand-counter"),tableContainer=element("div","table-container"),history=element("section","action-history");
  const titleWrap=element("div","trainer-title-wrap");titleWrap.append(element("span","trainer-kicker","Decision Trainer"),counter);toolbar.append(titleWrap);
  let appearanceControls=null;
  const appearanceUi=buildAppearancePanel(preferences,patch=>{preferences=sanitizeAppearance({...preferences,...patch});applyAppearance(preferences);syncAppearanceControls(appearanceControls,preferences);emitAppearance(preferences);render()});appearanceControls=appearanceUi.controls;toolbar.append(appearanceUi.details);
  const replayPanel=element("section","replay-panel"),previousStep=element("button","replay-step","←");previousStep.type="button";previousStep.title="Previous action";previousStep.setAttribute("aria-label","Previous action");
  const play=element("button","replay-play","Play");play.type="button";const nextStep=element("button","replay-step","→");nextStep.type="button";nextStep.title="Next action";nextStep.setAttribute("aria-label","Next action");
  const replay=element("input","replay-control");replay.type="range";replay.min="0";replay.step="1";replay.setAttribute("aria-label","Replay timeline");const replayPosition=element("span","replay-position");
  const speed=element("select","replay-speed");speed.setAttribute("aria-label","Playback speed");for(const value of [0.5,1,1.5,2]){const option=element("option","",`${value}×`);option.value=String(value);if(value===1)option.selected=true;speed.append(option)}
  replayPanel.append(previousStep,play,nextStep,replay,replayPosition,speed);
  const gate=element("section","question-gate"),gateText=element("p","question-gate-text","Replay the hand to Hero's decision before revealing the question."),showQuestion=element("button","show-question","Show Question");showQuestion.type="button";showQuestion.disabled=true;gate.append(gateText,showQuestion);
  const question=element("section","question-panel");question.hidden=true;const prompt=element("p","question-prompt"),actions=element("div","action-options"),submit=element("button","submit-answer",ui(exercise,"submit","Submit answer"));submit.type="button";const feedback=element("section","answer-feedback");feedback.hidden=true;question.append(prompt,actions,submit,feedback);
  const navigation=element("nav","hand-navigation"),previous=element("button","previous-hand",ui(exercise,"previousHand","Previous hand")),next=element("button","next-hand",ui(exercise,"nextHand","Next hand"));previous.type="button";next.type="button";navigation.append(previous,next);if(exercise.hands.length<=1)navigation.hidden=true;
  shell.append(toolbar,history,tableContainer,replayPanel,gate,question,navigation);root.append(shell);
  function stopPlayback(){if(playTimer){global.clearInterval(playTimer);playTimer=null}play.textContent="Play"}
  function currentHand(){return exercise.hands[handIndex]}
  function atDecision(){return replayIndex>=currentHand().decision.index}
  function renderQuestion(hand){
   prompt.replaceChildren();appendSemanticText(prompt,hand.teaching?.prompt||ui(exercise,"prompt","Choose the best action."),terms);actions.replaceChildren();
   for(const [index,action] of hand.decision.availableActions.entries()){const label=element("label","action-option"),input=element("input");input.type="radio";input.name="action";input.value=action;input.id=`action-${handIndex}-${index}`;input.disabled=answered.has(hand.handId);label.htmlFor=input.id;label.append(input,element("span","action-label",formatDecisionAction(hand,action)));actions.append(label)}
   submit.disabled=answered.has(hand.handId);renderFeedback(feedback,exercise,hand,answered.get(hand.handId),terms);
  }
  function render(){
   const hand=currentHand();replayIndex=Math.max(0,Math.min(replayIndex,hand.decision.index));counter.textContent=exercise.hands.length>1?`${ui(exercise,"hand","Hand")} ${handIndex+1} ${ui(exercise,"of","of")} ${exercise.hands.length}`:(hand.provenance.preflop==="unknown"&&hand.provenance.postflop==="unknown"?"SPOT MODE • recorded flop decision":"Replay the hand, then decide");
   replay.max=String(hand.decision.index);replay.value=String(replayIndex);replayPosition.textContent=`${replayIndex} / ${hand.decision.index}`;previousStep.disabled=replayIndex<=0;nextStep.disabled=replayIndex>=hand.decision.index;
   const baseEvent=replayIndex>0?hand.replayEvents[replayIndex-1]:null,baseSnapshot=hand.replaySnapshots[replayIndex],answer=answered.get(hand.handId),preview=replayIndex===hand.decision.index&&answer?previewDecisionAction(hand,baseSnapshot,answer):null,currentEvent=preview?.event||baseEvent,currentSnapshot=preview?.snapshot||baseSnapshot;
   renderActionHistory(history,hand,replayIndex);renderTable(tableContainer,hand,currentSnapshot,replayIndex===hand.decision.index,preferences,currentEvent,preview?shouldAnimateDecisionPreview:shouldAnimateCurrentAction);shouldAnimateCurrentAction=false;shouldAnimateDecisionPreview=false;
   const reached=atDecision();if(reached)decisionSeen.add(hand.handId);const questionAvailable=reached||decisionSeen.has(hand.handId)||answered.has(hand.handId);showQuestion.disabled=!questionAvailable;const decisionOnly=hand.provenance.preflop==="unknown"&&hand.provenance.postflop==="unknown";gateText.textContent=reached?"Hero's recorded decision reached. Reveal the question when you are ready.":questionAvailable?"You have already reached this decision. The question remains available while you review the spot.":decisionOnly?"Spot mode: preflop action and exact stacks were not recorded. Play reveals the recorded flop; no earlier action is invented.":"Replay the hand to Hero's decision before revealing the question.";gate.hidden=questionRevealed;question.hidden=!questionRevealed;if(questionRevealed)renderQuestion(hand);previous.disabled=handIndex===0;next.disabled=handIndex===exercise.hands.length-1;
  }
  function setReplayIndex(index){const nextIndex=Math.max(0,Math.min(index,currentHand().decision.index));shouldAnimateCurrentAction=nextIndex>replayIndex;replayIndex=nextIndex;render()}
  replay.addEventListener("input",()=>{stopPlayback();setReplayIndex(Number(replay.value)||0)});previousStep.addEventListener("click",()=>{stopPlayback();setReplayIndex(replayIndex-1)});nextStep.addEventListener("click",()=>{stopPlayback();setReplayIndex(replayIndex+1)});
  speed.addEventListener("change",()=>{playbackSpeed=Number(speed.value)||1;if(playTimer){stopPlayback();startPlayback()}});
  function startPlayback(){if(atDecision())replayIndex=0;play.textContent="Pause";render();const interval=Math.max(220,Math.round(850/playbackSpeed));playTimer=global.setInterval(()=>{if(atDecision()){stopPlayback();return}setReplayIndex(replayIndex+1)},interval)}
  play.addEventListener("click",()=>{if(playTimer){stopPlayback();return}startPlayback()});showQuestion.addEventListener("click",()=>{const hand=currentHand();if(!(atDecision()||decisionSeen.has(hand.handId)||answered.has(hand.handId)))return;stopPlayback();questionRevealed=true;render()});
  submit.addEventListener("click",()=>{const hand=currentHand(),selected=actions.querySelector("input:checked");if(!selected)return;const classification=classificationFor(hand,selected.value),result=session.submitAnswer({handId:hand.handId,action:selected.value,classification});if(result.accepted){answered.set(hand.handId,{action:selected.value,classification});shouldAnimateDecisionPreview=true}render()});
  previous.addEventListener("click",()=>{if(handIndex>0){stopPlayback();handIndex-=1;replayIndex=0;questionRevealed=answered.has(currentHand().handId);render()}});next.addEventListener("click",()=>{if(handIndex<exercise.hands.length-1){stopPlayback();handIndex+=1;replayIndex=0;questionRevealed=answered.has(currentHand().handId);render()}});
  global.document.addEventListener("keydown",event=>{const tag=event.target?.tagName;if(["INPUT","SELECT","TEXTAREA","BUTTON","SUMMARY"].includes(tag))return;if(event.key==="ArrowLeft"){event.preventDefault();stopPlayback();setReplayIndex(replayIndex-1)}else if(event.key==="ArrowRight"){event.preventDefault();stopPlayback();setReplayIndex(replayIndex+1)}else if(event.code==="Space"){event.preventDefault();if(playTimer)stopPlayback();else startPlayback()}});
  global.addEventListener("message",event=>{if(global.parent===global||event.source!==global.parent)return;const data=event.data;if(!data||typeof data!=="object"||data.source!=="poker-academy-host"||data.type!=="APPEARANCE_UPDATED")return;preferences=sanitizeAppearance(data.preferences);applyAppearance(preferences);syncAppearanceControls(appearanceControls,preferences);render()});
  render();
 }catch(error){if(root){root.replaceChildren(element("p","exercise-error",LOAD_ERROR));if(global.console)global.console.error("Poker training runtime v2 failed to initialize",error)}}
}
if(global.document.readyState==="complete")initialize();else global.document.addEventListener("DOMContentLoaded",initialize,{once:true});
})(window);
