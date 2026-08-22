/* Immutable source-neutral Poker Academy exercise controller and renderer v1. */
(function(global){
"use strict";

const LOAD_ERROR="This exercise could not be loaded.";
const SEATS=["UTG","UTG+1","UTG+2","MP (LJ)","MP (HJ)","CO","BTN","SB","BB"];
const SUITS={c:"♣",d:"♦",h:"♥",s:"♠"};

function element(tag,className,text){
 const node=global.document.createElement(tag);
 if(className)node.className=className;
 if(text!==undefined)node.textContent=text;
 return node;
}
function ui(exercise,key,fallback){return exercise.localizedUi[key]||fallback}
function termMap(){
 const registry=global.PokerAcademyTerminologyRegistry;
 return new Map(registry.terms.map(term=>[term.id,term]));
}
function appendSemanticText(parent,text,terms){
 let cursor=0;
 while(cursor<text.length){
  const start=text.indexOf("{POKER:",cursor);
  if(start<0){parent.append(global.document.createTextNode(text.slice(cursor)));return}
  if(start>cursor)parent.append(global.document.createTextNode(text.slice(cursor,start)));
  const end=text.indexOf("}",start+7);
  if(end<0){parent.append(global.document.createTextNode(text.slice(start)));return}
  const termId=text.slice(start+7,end),term=terms.get(termId);
  if(!term){parent.append(global.document.createTextNode(text.slice(start,end+1)))}else{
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
function formatAmount(value,unit){const n=Number(value);return `${Number.isInteger(n)?n:n.toFixed(1)} ${unit}`}
function cardNode(code,hidden=false){
 const card=element("span",hidden?"playing-card card-back":"playing-card");
 if(hidden){card.textContent="◆";return card}
 const match=/^([2-9TJQKA])([cdhs])$/i.exec(String(code||""));
 if(!match){card.textContent=String(code||"");return card}
 const rank=match[1].toUpperCase(),suit=SUITS[match[2].toLowerCase()]||"";
 card.textContent=`${rank}${suit}`;card.dataset.suit=match[2].toLowerCase();return card;
}
function renderCards(cards,hidden=false){const row=element("div","card-row");for(const card of cards)row.append(cardNode(card,hidden));return row}
function seatClass(seat){return `seat seat-${seat.toLowerCase().replace(/[^a-z0-9]+/g,"-").replace(/^-|-$/g,"")}`}
function shortSeatLabel(seat){return seat==="MP (LJ)"?"LJ":seat==="MP (HJ)"?"HJ":seat}

function renderTable(container,hand,snapshot,isDecision){
 container.replaceChildren();container.dir="ltr";
 const table=element("section","poker-table");table.setAttribute("aria-label","Poker table");
 const active=new Set(hand.participants||[]),villains=new Set(hand.display?.villainSeats||hand.villainSeats||[]);
 for(const seat of SEATS){
  const node=element("div",seatClass(seat));node.dataset.seat=seat;
  if(active.has(seat))node.classList.add("in-hand");else node.classList.add("inactive");
  if(snapshot.folded?.[seat])node.classList.add("folded");
  if(snapshot.actingSeat===seat)node.classList.add("acting");
  if(hand.display?.heroSeat===seat)node.classList.add("hero");
  if(villains.has(seat))node.classList.add("villain");
  const shortSeat=shortSeatLabel(seat);
  const isHero=hand.display?.heroSeat===seat,isVillain=villains.has(seat);
  const avatar=element("span","seat-avatar",shortSeat);
  const info=element("span","seat-info");
  info.append(element("strong","seat-name",isHero?`Hero • ${shortSeat}`:isVillain?`Villain • ${shortSeat}`:shortSeat));
  info.append(element("span","seat-stack",formatAmount(snapshot.stacks?.[seat]??hand.stack.startingValue,hand.stack.unit)));
  node.append(avatar,info);
  if(isHero){const cards=renderCards(hand.heroCards);cards.classList.add("hole-cards");node.append(cards)}
  else if(isVillain){const cards=renderCards(["?","?"],true);cards.classList.add("hole-cards");node.append(cards)}
  const commitment=Number(snapshot.commitments?.[seat]||0);
  if(active.has(seat)&&commitment>0){node.append(element("span","bet-marker",formatAmount(commitment,hand.stack.unit)))}
  table.append(node);
 }
 if(hand.buttonSeat){const button=element("span","dealer-button","D");button.dataset.seat=hand.buttonSeat;button.classList.add(`dealer-${hand.buttonSeat.toLowerCase().replace(/[^a-z0-9]+/g,"-")}`);table.append(button)}
 const center=element("div","table-center");
 const pot=element("p","pot-label",`Pot ${formatAmount(displayPot(hand,snapshot,isDecision),hand.stack.unit)}`);
 const board=renderCards(snapshot.board);board.classList.add("board-cards");
 const street=element("p","street-label",snapshot.street||"");
 center.append(pot,board,street);table.append(center);
 const action=element("p","last-action",snapshot.lastAction||"");table.append(action);
 container.append(table);
}

function classificationFor(hand,action){
 if(action.toLowerCase()===hand.decision.recommendedAction.toLowerCase())return "correct";
 if(hand.decision.strategy.kind==="mixed"&&(hand.decision.strategy.actionFrequencies[action]||0)>0)return "reasonable-alternative";
 return "incorrect";
}

function initialize(){
 const root=global.document.getElementById("exercise-root");
 try{
  const contract=global.PokerAcademyExportContract,bridgeApi=global.PokerAcademyEventBridge;
  if(!root||!contract||!bridgeApi)throw new Error(LOAD_ERROR);
  const exercise=contract.loadPublicExercise(global.PokerAcademyExerciseData),terms=termMap();
  const session=bridgeApi.createActionChoiceSession(exercise);
  let handIndex=0,replayIndex=0,questionRevealed=false,playTimer=null;
  const answered=new Map();

  root.replaceChildren();root.dir=exercise.localization?.direction||"ltr";
  const shell=element("article","exercise-shell");
  const counter=element("p","hand-counter");
  const tableContainer=element("div","table-container");
  const replayPanel=element("section","replay-panel");
  const previousStep=element("button","replay-step","◀");previousStep.type="button";previousStep.title="Previous action";
  const play=element("button","replay-play","Play");play.type="button";
  const nextStep=element("button","replay-step","▶");nextStep.type="button";nextStep.title="Next action";
  const replay=element("input","replay-control");replay.type="range";replay.min="0";replay.step="1";
  const replayPosition=element("span","replay-position");
  replayPanel.append(previousStep,play,nextStep,replay,replayPosition);

  const gate=element("section","question-gate");
  const gateText=element("p","question-gate-text","Replay the hand to Hero's decision before revealing the question.");
  const showQuestion=element("button","show-question","Show Question");showQuestion.type="button";showQuestion.disabled=true;gate.append(gateText,showQuestion);
  const question=element("section","question-panel");question.hidden=true;
  const prompt=element("p","question-prompt"),actions=element("div","action-options");
  const submit=element("button","submit-answer",ui(exercise,"submit","Submit answer"));submit.type="button";
  const feedback=element("section","answer-feedback");feedback.hidden=true;
  const navigation=element("nav","hand-navigation");
  const previous=element("button","previous-hand",ui(exercise,"previousHand","Previous hand"));
  const next=element("button","next-hand",ui(exercise,"nextHand","Next hand"));previous.type="button";next.type="button";navigation.append(previous,next);
  question.append(prompt,actions,submit,feedback);
  shell.append(counter,tableContainer,replayPanel,gate,question,navigation);root.append(shell);

  function stopPlayback(){if(playTimer){global.clearInterval(playTimer);playTimer=null}play.textContent="Play"}
  function currentHand(){return exercise.hands[handIndex]}
  function atDecision(){return replayIndex>=currentHand().decision.index}
  function showFeedback(hand,result){
   feedback.replaceChildren();if(!result){feedback.hidden=true;return}feedback.hidden=false;
   const label=result.classification==="correct"?ui(exercise,"correct","Correct"):result.classification==="reasonable-alternative"?ui(exercise,"reasonableAlternative","Reasonable alternative"):ui(exercise,"incorrect","Incorrect");
   feedback.append(textNode("h2",`result-${result.classification}`,label,terms));
   if(hand.teaching?.headline)feedback.append(textNode("h3","teaching-headline",hand.teaching.headline,terms));
   if(hand.teaching?.explanation)feedback.append(textNode("p","teaching-explanation",hand.teaching.explanation,terms));
   if(result.classification!=="correct"&&hand.teaching?.tip)feedback.append(textNode("p","teaching-tip",hand.teaching.tip,terms));
  }
  function renderQuestion(hand){
   prompt.replaceChildren();appendSemanticText(prompt,hand.teaching?.prompt||ui(exercise,"prompt","Choose the best action."),terms);
   actions.replaceChildren();
   for(const [index,action] of hand.decision.availableActions.entries()){
    const label=element("label","action-option"),input=element("input");input.type="radio";input.name="action";input.value=action;input.id=`action-${handIndex}-${index}`;input.disabled=answered.has(hand.handId);
    label.htmlFor=input.id;label.append(input,global.document.createTextNode(action));actions.append(label);
   }
   submit.disabled=answered.has(hand.handId);showFeedback(hand,answered.get(hand.handId));
  }
  function render(){
   const hand=currentHand();
   replayIndex=Math.max(0,Math.min(replayIndex,hand.decision.index));
   counter.textContent=`${ui(exercise,"hand","Hand")} ${handIndex+1} ${ui(exercise,"of","of")} ${exercise.hands.length}`;
   replay.max=String(hand.decision.index);replay.value=String(replayIndex);replayPosition.textContent=`${replayIndex}/${hand.decision.index}`;
   previousStep.disabled=replayIndex<=0;nextStep.disabled=replayIndex>=hand.decision.index;
   renderTable(tableContainer,hand,hand.replaySnapshots[replayIndex],replayIndex===hand.decision.index);
   const reached=atDecision();showQuestion.disabled=!reached;
   gateText.textContent=reached?"Hero's decision reached. You can reveal the question.":"Replay the hand to Hero's decision before revealing the question.";
   gate.hidden=questionRevealed;question.hidden=!questionRevealed;
   if(questionRevealed)renderQuestion(hand);
   previous.disabled=handIndex===0;next.disabled=handIndex===exercise.hands.length-1;
  }
  function setReplayIndex(index){replayIndex=Math.max(0,Math.min(index,currentHand().decision.index));render()}
  replay.addEventListener("input",()=>{stopPlayback();setReplayIndex(Number(replay.value)||0)});
  previousStep.addEventListener("click",()=>{stopPlayback();setReplayIndex(replayIndex-1)});
  nextStep.addEventListener("click",()=>{stopPlayback();setReplayIndex(replayIndex+1)});
  play.addEventListener("click",()=>{
   if(playTimer){stopPlayback();return}
   if(atDecision())replayIndex=0;
   play.textContent="Pause";render();
   playTimer=global.setInterval(()=>{if(atDecision()){stopPlayback();render();return}setReplayIndex(replayIndex+1)},700);
  });
  showQuestion.addEventListener("click",()=>{if(!atDecision())return;stopPlayback();questionRevealed=true;render()});
  submit.addEventListener("click",()=>{
   const hand=currentHand(),selected=actions.querySelector("input:checked");if(!selected)return;
   const classification=classificationFor(hand,selected.value),result=session.submitAnswer({handId:hand.handId,action:selected.value,classification});
   if(result.accepted)answered.set(hand.handId,{action:selected.value,classification});render();
  });
  previous.addEventListener("click",()=>{if(handIndex>0){stopPlayback();handIndex-=1;replayIndex=0;questionRevealed=answered.has(currentHand().handId);render()}});
  next.addEventListener("click",()=>{if(handIndex<exercise.hands.length-1){stopPlayback();handIndex+=1;replayIndex=0;questionRevealed=answered.has(currentHand().handId);render()}});
  render();
 }catch{if(root)root.replaceChildren(element("p","exercise-error",LOAD_ERROR))}
}

if(global.document.readyState==="complete")initialize();else global.document.addEventListener("DOMContentLoaded",initialize,{once:true});
})(window);
