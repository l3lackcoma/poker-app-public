/* Poker Academy training renderer v2 — responsive table, appearance controls, replay UX, and evidence-based coaching. */
(function(global){
"use strict";

const LOAD_ERROR="This exercise could not be loaded.";
const SEATS=["UTG","UTG+1","UTG+2","MP (LJ)","MP (HJ)","CO","BTN","SB","BB"];
const SUITS={c:"♣",d:"♦",h:"♥",s:"♠"};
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
function displayPot(hand,snapshot,isDecision){return isDecision&&Number.isFinite(hand.decision.pot)?hand.decision.pot:reconstructedPot(snapshot)}
function numeric(value){const n=Number(value);return Number.isInteger(n)?String(n):n.toFixed(1)}
function formatAmount(value,unit,approx=false){return `${approx?"~":""}${numeric(value)} ${unit}`}
function shortSeatLabel(seat){return seat==="MP (LJ)"?"LJ":seat==="MP (HJ)"?"HJ":seat}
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
 if(event.type==="deal-board")return `${event.street} ${(event.cards||[]).map(code=>{const p=cardParts(code);return p?`${p.rank}${p.suit}`:code}).join(" ")}`;
 if(event.type==="raise"&&Number.isFinite(event.targetCommitment))return `${actor} raises to ${numeric(event.targetCommitment)} ${unit}`;
 if(event.type==="bet"&&Number.isFinite(event.targetCommitment))return `${actor} bets ${numeric(event.targetCommitment)} ${unit}`;
 if(event.type==="call")return `${actor} calls`;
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
 const active=new Set(hand.participants||[]),villains=new Set(hand.display?.villainSeats||hand.villainSeats||[]),heroSeat=hand.display?.heroSeat||hand.heroSeat;
 const lastActor=currentEvent?.actorSeat||null,chipContribution=actionContribution(currentEvent);
 for(const seat of SEATS){
  const slot=visualSlotForSeat(seat,heroSeat,preferences.orientation),node=element("div",`seat seat-slot-${slot}`);node.dataset.seat=seat;
  if(active.has(seat))node.classList.add("in-hand");else node.classList.add("inactive");
  if(snapshot.folded?.[seat])node.classList.add("folded");
  const isHero=heroSeat===seat,isVillain=villains.has(seat),justActed=lastActor===seat;if(justActed)node.classList.add("just-acted");if(isDecision&&isHero)node.classList.add("to-act");
  if(isHero)node.classList.add("hero");if(isVillain)node.classList.add("villain");
  const shortSeat=shortSeatLabel(seat),pod=element("div","seat-pod");
  const avatar=element("span","seat-avatar",shortSeat),info=element("span","seat-info");
  info.append(element("strong","seat-name",isHero?"Hero":isVillain?"Villain":"Player"),element("span","seat-position",shortSeat));
  const stackValue=snapshot.stacks?.[seat]??hand.stack?.startingValue;const stackApprox=hand.stack?.provenance==="assumed-for-display";
  if(stackValue!==undefined)info.append(element("span","seat-stack",formatAmount(stackValue,hand.stack?.unit||"bb",stackApprox)));
  pod.append(avatar,info);node.append(pod);
  if(justActed){const bubble=element("div","player-action-bubble",actionBubbleText(currentEvent));bubble.setAttribute("role","status");bubble.setAttribute("aria-label",`${shortSeat} ${actionBubbleText(currentEvent)}`);node.append(bubble)}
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
 if(hand.buttonSeat){const slot=visualSlotForSeat(hand.buttonSeat,heroSeat,preferences.orientation),button=element("span",`dealer-button dealer-slot-${slot}`,"D");button.dataset.seat=hand.buttonSeat;button.title=`Dealer button — ${shortSeatLabel(hand.buttonSeat)}`;table.append(button)}
 const brand=element("div","table-brand","POKER ACADEMY");brand.setAttribute("aria-hidden","true");table.append(brand);
 const center=element("div","table-center");const pot=element("p","pot-label",`Pot ${formatAmount(displayPot(hand,snapshot,isDecision),hand.stack?.unit||"bb")}`);
 const board=renderCards(snapshot.board);board.classList.add("board-cards");const street=element("p","street-label",snapshot.street||"");center.append(pot,board,street);table.append(center);
 container.append(table);
 if(isDecision){const turn=element("div","hero-turn-banner");turn.append(element("span","turn-dot"),global.document.createTextNode(`Hero to act • ${shortSeatLabel(heroSeat)}`));container.append(turn)}
}

function classificationFor(hand,action){if(action.toLowerCase()===hand.decision.recommendedAction.toLowerCase())return "correct";if(hand.decision.strategy.kind==="mixed"&&(hand.decision.strategy.actionFrequencies[action]||0)>0)return "reasonable-alternative";return "incorrect"}
function makeDetail(title,text,terms,open=false){const details=element("details","coach-detail");if(open)details.open=true;const summary=element("summary","coach-detail-title",title);const body=textNode("p","coach-detail-body",text,terms);details.append(summary,body);return details}
function provenanceSummary(hand){
 const features=hand.decisionFeatures?.features||[];const recorded=[],derived=[],displayOnly=[],unknown=[];
 for(const feature of features){const label=feature.featureId.replace(/-/g," ");const kind=feature.provenance?.kind;if(feature.evidenceUse==="display-only")displayOnly.push(label);else if(kind==="recorded")recorded.push(label);else if(kind==="solver-derived"||kind==="calculated"||kind==="inferred")derived.push(label);else if(kind==="unknown")unknown.push(label)}
 const parts=[];if(recorded.length)parts.push(`Recorded: ${recorded.join(", ")}.`);if(derived.length)parts.push(`Derived with declared provenance: ${derived.join(", ")}.`);if(displayOnly.length)parts.push(`Display-only assumptions: ${displayOnly.join(", ")} — these are not used as strategic evidence.`);if(unknown.length)parts.push(`Unavailable/unknown: ${unknown.join(", ")}.`);return parts.join(" ")
}
function coachSections(exercise,hand,result){
 const features=featureMap(hand),texture=boardTexture(hand,features),handClass=heroHandClass(hand,features),hero=shortSeatLabel(hand.display?.heroSeat||hand.heroSeat),villain=shortSeatLabel((hand.display?.villainSeats||hand.villainSeats||[])[0]||"BTN"),preferred=hand.decision.recommendedAction;
 const isSet=handClass==="set",isMonotone=texture==="monotone";
 const handText=isSet&&isMonotone?`Hero has ${humanHandClass(handClass,hand)}. That is a very strong made hand, but on a monotone flop it is not the nuts because a made flush is already possible.`:`Hero has ${humanHandClass(handClass,hand)}. Evaluate that hand strength together with the board rather than in isolation.`;
 const textureText=isMonotone?`The flop is monotone: all three community cards share a suit. That immediately allows made flushes and changes how strongly non-flush made hands and draws should be treated.`:`The board is ${String(texture).replace(/-/g," ")}. Its texture changes which hands are already made, which draws exist, and how vulnerable one-pair or stronger holdings are.`;
 const positionText=hand.heroRole==="OOP"?`Hero is ${hero} against ${villain} and is out of position. Hero bet the flop and then faced a raise, so the decision comes after Villain has shown additional strength or aggression.`:`Hero is ${hero} against ${villain}. Position changes how easily Hero can control pot size and realize equity on later streets.`;
 let preferredText=hand.teaching?.explanation||`${preferred} is the recorded preferred action for this exercise.`;
 if(isSet&&isMonotone)preferredText=`${preferred} is the solver-derived preferred action recorded for this spot. With a set, Hero has a high-value made hand that can continue aggressively even though the monotone texture means made flushes exist. Raising builds the pot with a very strong hand and makes continuing hands pay more to realize future equity. The exact size is context from this solved decision, not a universal rule.`;
 const alternativeTexts=[];
 for(const action of hand.decision.availableActions){if(action===preferred)continue;const lower=action.toLowerCase();if(lower.startsWith("call"))alternativeTexts.push(`Call: calling keeps Villain's range wider and avoids immediately making the pot larger against made flushes. This exercise does not provide a solver frequency proving Call is part of the equilibrium mix, so treat it as a strategic trade-off to understand—not as a source-approved frequency.`);else if(lower.startsWith("fold"))alternativeTexts.push(`Fold: folding gives up a very strong made hand. Nothing in the recorded evidence establishes that Hero should surrender a set here, so Fold is not the preferred decision in this example.`);else alternativeTexts.push(`${action}: this is not the recorded preferred action for the example, and no separate frequency evidence is available for it.`)}
 const conceptTags=hand.taxonomy?.conceptTags||[];const coachTip=conceptTags.includes("board-texture")||conceptTags.includes("monotone-board")?`Module focus: read the texture first. On a monotone flop, ask: Can a flush already exist? How strong is my made hand if I do not have a flush? Which future cards can change relative hand strength? The exact ${preferred.replace(/^Raise\s*/i,"")} sizing is recorded context, not something to memorize from this module.`:(hand.teaching?.tip||"Connect the action to hand strength, board texture, position, and the evidence actually available.");
 const frequencyText=hand.decision.strategy.kind==="mixed"?`Recorded mixed strategy: ${Object.entries(hand.decision.strategy.actionFrequencies).map(([action,p])=>`${action} ${(Number(p)*100).toFixed(1)}%`).join(", ")}.`:`This is a single-action source example. ${preferred} is the recorded preferred action, but no action-frequency distribution is available. Do not interpret it as “100%.”`;
 return {handText,textureText,positionText,preferredText,alternatives:alternativeTexts.join(" "),coachTip,frequencyText,provenanceText:provenanceSummary(hand),result};
}
function renderFeedback(feedback,exercise,hand,result,terms){
 feedback.replaceChildren();if(!result){feedback.hidden=true;return}feedback.hidden=false;
 const label=result.classification==="correct"?ui(exercise,"correct","Correct"):result.classification==="reasonable-alternative"?ui(exercise,"reasonableAlternative","Reasonable alternative"):ui(exercise,"incorrect","Not quite");
 const header=element("div",`coach-result result-${result.classification}`);header.append(element("span","coach-result-label",label),element("span","coach-result-action",result.action));feedback.append(header);
 const preferred=element("p","coach-preferred");preferred.append(global.document.createTextNode("Recorded preferred action: "),element("strong","",hand.decision.recommendedAction));feedback.append(preferred);
 const sections=coachSections(exercise,hand,result);
 if(hand.teaching?.headline)feedback.append(textNode("h3","teaching-headline",hand.teaching.headline,terms));
 feedback.append(makeDetail("Your Hand",sections.handText,terms,true),makeDetail("Board Texture",sections.textureText,terms,true),makeDetail("Position & Action",sections.positionText,terms),makeDetail("Why the Preferred Action Works",sections.preferredText,terms,true),makeDetail("Why Not the Alternatives?",sections.alternatives,terms),makeDetail("Strategy / Frequency Evidence",sections.frequencyText,terms),makeDetail("Data & Evidence Boundary",sections.provenanceText||"Only evidence with declared non-display provenance is used for strategic reasoning.",terms));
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
  let handIndex=0,replayIndex=0,questionRevealed=false,playTimer=null,playbackSpeed=1,preferences={...DEFAULT_APPEARANCE},shouldAnimateCurrentAction=false;const answered=new Map(),decisionSeen=new Set();applyAppearance(preferences);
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
   for(const [index,action] of hand.decision.availableActions.entries()){const label=element("label","action-option"),input=element("input");input.type="radio";input.name="action";input.value=action;input.id=`action-${handIndex}-${index}`;input.disabled=answered.has(hand.handId);label.htmlFor=input.id;label.append(input,element("span","action-label",action));actions.append(label)}
   submit.disabled=answered.has(hand.handId);renderFeedback(feedback,exercise,hand,answered.get(hand.handId),terms);
  }
  function render(){
   const hand=currentHand();replayIndex=Math.max(0,Math.min(replayIndex,hand.decision.index));counter.textContent=exercise.hands.length>1?`${ui(exercise,"hand","Hand")} ${handIndex+1} ${ui(exercise,"of","of")} ${exercise.hands.length}`:"Replay the hand, then decide";
   replay.max=String(hand.decision.index);replay.value=String(replayIndex);replayPosition.textContent=`${replayIndex} / ${hand.decision.index}`;previousStep.disabled=replayIndex<=0;nextStep.disabled=replayIndex>=hand.decision.index;
   const currentEvent=replayIndex>0?hand.replayEvents[replayIndex-1]:null;renderActionHistory(history,hand,replayIndex);renderTable(tableContainer,hand,hand.replaySnapshots[replayIndex],replayIndex===hand.decision.index,preferences,currentEvent,shouldAnimateCurrentAction);shouldAnimateCurrentAction=false;
   const reached=atDecision();if(reached)decisionSeen.add(hand.handId);const questionAvailable=reached||decisionSeen.has(hand.handId)||answered.has(hand.handId);showQuestion.disabled=!questionAvailable;gateText.textContent=reached?"Hero's decision reached. Reveal the question when you are ready.":questionAvailable?"You have already replayed this hand. The question remains available while you review earlier actions.":"Replay the hand to Hero's decision before revealing the question.";gate.hidden=questionRevealed;question.hidden=!questionRevealed;if(questionRevealed)renderQuestion(hand);previous.disabled=handIndex===0;next.disabled=handIndex===exercise.hands.length-1;
  }
  function setReplayIndex(index){const nextIndex=Math.max(0,Math.min(index,currentHand().decision.index));shouldAnimateCurrentAction=nextIndex>replayIndex;replayIndex=nextIndex;render()}
  replay.addEventListener("input",()=>{stopPlayback();setReplayIndex(Number(replay.value)||0)});previousStep.addEventListener("click",()=>{stopPlayback();setReplayIndex(replayIndex-1)});nextStep.addEventListener("click",()=>{stopPlayback();setReplayIndex(replayIndex+1)});
  speed.addEventListener("change",()=>{playbackSpeed=Number(speed.value)||1;if(playTimer){stopPlayback();startPlayback()}});
  function startPlayback(){if(atDecision())replayIndex=0;play.textContent="Pause";render();const interval=Math.max(220,Math.round(850/playbackSpeed));playTimer=global.setInterval(()=>{if(atDecision()){stopPlayback();return}setReplayIndex(replayIndex+1)},interval)}
  play.addEventListener("click",()=>{if(playTimer){stopPlayback();return}startPlayback()});showQuestion.addEventListener("click",()=>{const hand=currentHand();if(!(atDecision()||decisionSeen.has(hand.handId)||answered.has(hand.handId)))return;stopPlayback();questionRevealed=true;render()});
  submit.addEventListener("click",()=>{const hand=currentHand(),selected=actions.querySelector("input:checked");if(!selected)return;const classification=classificationFor(hand,selected.value),result=session.submitAnswer({handId:hand.handId,action:selected.value,classification});if(result.accepted)answered.set(hand.handId,{action:selected.value,classification});render()});
  previous.addEventListener("click",()=>{if(handIndex>0){stopPlayback();handIndex-=1;replayIndex=0;questionRevealed=answered.has(currentHand().handId);render()}});next.addEventListener("click",()=>{if(handIndex<exercise.hands.length-1){stopPlayback();handIndex+=1;replayIndex=0;questionRevealed=answered.has(currentHand().handId);render()}});
  global.document.addEventListener("keydown",event=>{const tag=event.target?.tagName;if(["INPUT","SELECT","TEXTAREA","BUTTON","SUMMARY"].includes(tag))return;if(event.key==="ArrowLeft"){event.preventDefault();stopPlayback();setReplayIndex(replayIndex-1)}else if(event.key==="ArrowRight"){event.preventDefault();stopPlayback();setReplayIndex(replayIndex+1)}else if(event.code==="Space"){event.preventDefault();if(playTimer)stopPlayback();else startPlayback()}});
  global.addEventListener("message",event=>{if(global.parent===global||event.source!==global.parent)return;const data=event.data;if(!data||typeof data!=="object"||data.source!=="poker-academy-host"||data.type!=="APPEARANCE_UPDATED")return;preferences=sanitizeAppearance(data.preferences);applyAppearance(preferences);syncAppearanceControls(appearanceControls,preferences);render()});
  render();
 }catch(error){if(root){root.replaceChildren(element("p","exercise-error",LOAD_ERROR));if(global.console)global.console.error("Poker training runtime v2 failed to initialize",error)}}
}
if(global.document.readyState==="complete")initialize();else global.document.addEventListener("DOMContentLoaded",initialize,{once:true});
})(window);
