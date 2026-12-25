import { useState, useEffect, useRef } from "react";
import ToolShell from "./ToolShell.jsx";
import SignInModal from "./SignInModal.jsx";
import {
  LEVELS, SIGNIN_THEME, displayName, StepHead, TextField, ToggleGroup, CarriedPanel, Reading, SharpenPanel,
  OutputBox, NextOnRecord, AddedNote, ResultBar, LastFree, UpgradeModal, Drawer, DrawerItem, HowItWorks, ToolFoot,
} from "./ToolParts.jsx";

// PDF file names: tool, person, then what the work is about, so a saved file says what it is.
const pdfName = (...parts) => parts
  .map(s => String(s || "").replace(/[\\/:*?"<>|]+/g, " ").replace(/\s+/g, " ").trim().slice(0, 60).trim())
  .filter(Boolean).join(" - ") + ".pdf";

import {
  createSuiteClient,
  personIdFromUrl,
  loadPerson,
  loadManagerName,
  hasSuiteAccess,
  saveToolSession,
  parseSharpened,
  findPersonByName,
  createPerson,
  personRecordUrl,
  splitName,
  openNextTool,
  clearChainFromUrl,
  sourceSessionIdFromUrl,
  loadSourceSession,
  carriedFrom,
  fromLine,
} from "./mi-session.js";

const supabase = createSuiteClient({
  url: "https://fdiitxhgfytvlbtokbok.supabase.co",
  anonKey: "sb_publishable_JQMFDaTz5g-2ZlitosUTeA_C9B48-Lc",
});

// These colours are saved with each challenge zone. The page itself is styled by class in tool.css.
const COLORS = {
  navy: "#1b2a4a",        // ink: headlines, primary buttons
  navyMid: "#2a3d63",     // ink-2: body copy
  blue: "#2a3d63",
  blueLight: "#eef2f6",
  teal: "#0e7c7b",        // accent (was Goal green)
  tealLight: "#e9f3f3",   // accent-soft; text on it is ink
  slate: "#5d6b7f",
  slateLight: "#f6f8fb",  // canvas
  border: "#e2e7ee",      // rule
  text: "#1b2a4a",
  muted: "#5d6b7f",
  white: "#ffffff",
  amber: "#8a5300",       // warn
  amberLight: "#fff3e0",
  red: "#b3261e",         // danger
  green: "#1e6b45",
  greenLight: "#e8f4ec",
  canvas: "#f6f8fb",
  sunk: "#eef2f6",
};

const GOAL_TYPE_INFO = {
  SMART: { label: "SMART Goal", icon: "", desc: "Specific, Measurable, Achievable, Relevant, Timed. Best for structured thinkers and short-to-medium term goals.", color: COLORS.blue, colorLight: COLORS.blueLight },
  Descriptive: { label: "Descriptive Goal", icon: "", desc: "A vivid written vision of the desired future state. Best for creative thinkers and longer-term ambitions.", color: COLORS.teal, colorLight: COLORS.tealLight },
  NLP: { label: "NLP Outcome", icon: "", desc: "Issue → Outcome → Resources → Objections. Best for people who need both vision and structured accountability.", color: COLORS.navyMid, colorLight: COLORS.sunk },
};

function getChallengeZone(stretchLevel, skillLevel, confidenceLevel) {
  const highSkill = skillLevel === "High", medSkill = skillLevel === "Medium";
  const highConf = confidenceLevel === "High", medConf = confidenceLevel === "Medium", lowConf = confidenceLevel === "Low";
  const highStretch = stretchLevel === "High", medStretch = stretchLevel === "Medium";

  if (highStretch && highSkill && highConf) return { zone: "Growth Zone", color: COLORS.green, colorLight: COLORS.greenLight, icon: "", summary: "High challenge, high capability. This is the ideal stretch: ambitious enough to drive real development, achievable enough to succeed with commitment.", managerGuidance: "This person is ready for a genuine stretch. Set the goal boldly, agree a clear success picture, and then give them the room to work. Your role here is available coach, not close supervisor. Check in regularly but resist the urge to direct.", supportLevel: "High support available, applied lightly." };
  if (highStretch && (medSkill || highSkill) && (medConf || highConf)) return { zone: "Growth Zone", color: COLORS.green, colorLight: COLORS.greenLight, icon: "", summary: "Good capability meeting genuine stretch. Strong development territory: the goal will push them, and with the right support they will grow into it.", managerGuidance: "A real stretch for a capable person. Set the goal clearly and discuss honestly that it is meant to push them. Build in regular check-ins and make it easy to raise blockers early.", supportLevel: "Regular structured support. Weekly check-ins, clear escalation path." };
  if (highStretch && (!highSkill || !highConf)) return { zone: "Danger Zone", color: COLORS.red, colorLight: "#FEF2F2", icon: "", summary: "High stretch combined with lower skill or confidence creates real risk. Without active support, this goal is likely to damage confidence rather than build it.", managerGuidance: "Think carefully before proceeding with this level of stretch. If you do, the support structure must be intensive. Consider stepping down the stretch level and building up progressively.", supportLevel: "Intensive support required. Consider reducing stretch level first." };
  if (medStretch && (highSkill || medSkill) && (highConf || medConf)) return { zone: "Growth Zone", color: COLORS.green, colorLight: COLORS.greenLight, icon: "", summary: "Moderate stretch matched well to capability. Solid development goal: enough challenge to produce growth without excessive risk.", managerGuidance: "Good balance. Set the goal clearly, agree the success criteria, and give them the space to work. Regular light-touch check-ins are enough.", supportLevel: "Light-touch support. Fortnightly reviews, available on request." };
  if (!highStretch && !medStretch) return { zone: "Coasting", color: COLORS.amber, colorLight: COLORS.amberLight, icon: "", summary: "Low stretch for a capable person produces compliance, not growth. They may complete the goal, but they will not develop from it, and they will notice.", managerGuidance: "Raise the bar. A low-stretch goal for a capable person is a missed development opportunity and can signal that you underestimate them.", supportLevel: "Low support needed, but consider whether the goal itself needs revisiting." };
  return { zone: "Moderate Challenge", color: COLORS.teal, colorLight: COLORS.tealLight, icon: "", summary: "Reasonable challenge level. Not quite the growth zone but solid and productive. Consider whether you could push the stretch slightly.", managerGuidance: "A reasonable goal. Consider whether you could push the stretch level slightly without tipping into the danger zone.", supportLevel: "Moderate support. Weekly light check-ins, available for ad hoc questions." };
}

function getCadenceGuidance(stretchLevel, skillLevel, confidenceLevel, goalTimeframe) {
  const highStretch = stretchLevel === "High", medStretch = stretchLevel === "Medium";
  const highSkill = skillLevel === "High", lowSkill = skillLevel === "Low";
  const lowConf = confidenceLevel === "Low", medConf = confidenceLevel === "Medium", highConf = confidenceLevel === "High";
  const longTerm = goalTimeframe === "Long-term (6+ months)", medTerm = goalTimeframe === "Medium-term (1–6 months)";

  if (highStretch && lowSkill) return { frequency: "Weekly coaching conversations", format: "Structured 30-minute session with agreed action points and written log", rationale: "High stretch with developing skill requires active, close coaching. Weekly contact catches problems early and builds capability progressively.", managerNote: "Hold weekly 30-minute coaching sessions. Come prepared with 2-3 questions: what progress has been made, what obstacles have emerged, what is the next decision to face. Keep a simple written log of actions agreed.", delegateeNote: "I would like us to meet weekly to work through this goal together: 30 minutes, with a short written update from you beforehand covering progress, blockers, and anything you would like to think through." };
  if (highStretch && (medConf || lowConf)) return { frequency: "Weekly check-in with mid-week availability", format: "Weekly structured conversation plus an open channel for ad hoc contact", rationale: "A stretch goal with lower confidence needs consistent contact to prevent the self-doubt spiral before it starts.", managerNote: "Schedule weekly check-ins and make it explicit that you are available between sessions. Proactively reach out if you have not heard from them.", delegateeNote: "Let us keep weekly check-ins in place while you are working on this. I am also available between sessions if you want to think something through." };
  if (highStretch && highSkill && highConf) return { frequency: "Fortnightly review with monthly deep review", format: "Brief written update fortnightly, 45-minute development conversation monthly", rationale: "A capable, confident person on a stretch goal does not need close oversight but does need space to reflect and connect the work back to their development.", managerNote: "Trust them to work and check in fortnightly with a brief written update. Once a month have a proper development conversation: not just how is it going but what are they learning and how are they growing.", delegateeNote: "I would like a brief written update every fortnight. Then once a month let us have a proper conversation about how things are going and what you are learning." };
  if (medStretch && longTerm) return { frequency: "Monthly structured review", format: "30-minute progress review with written summary and actions", rationale: "A medium-stretch long-term goal needs a regular rhythm to prevent drift. Monthly is enough to maintain momentum without creating overhead.", managerNote: "Monthly reviews: 30 minutes, structured. Ask about progress against milestones, obstacles encountered, and what support is needed.", delegateeNote: "Let us keep a monthly review in the diary for this. Come with an update on milestones, any obstacles you have hit, and what you need from me." };
  if (medStretch && medTerm) return { frequency: "Every 3 weeks", format: "Structured progress conversation with milestone check", rationale: "Three-weekly contact balances momentum with autonomy: close enough to catch drift, light enough not to crowd the person.", managerNote: "A session every three weeks: focused on milestones and blockers. Ask one good question: what is the thing most likely to get in the way between now and when we next speak?", delegateeNote: "Let us check in every three weeks. Come with a milestone update and any blockers. If something significant comes up between sessions, just flag it." };
  if (!highStretch && highSkill && highConf) return { frequency: "At key milestones only", format: "Brief update at each milestone, conversation at completion", rationale: "A capable, confident person on a lower-stretch goal does not need managing. A milestone structure keeps you informed without implying oversight they do not need.", managerNote: "Set the milestones at the outset and ask for a brief update at each one. Stay available but do not manufacture contact.", delegateeNote: "I would like a brief update at each milestone. Otherwise this is yours to run. If anything significant shifts, just let me know." };
  return { frequency: "Monthly check-in", format: "Brief structured conversation or written update", rationale: "Regular monthly contact keeps the goal alive and visible without adding unnecessary overhead.", managerNote: "A monthly check-in: keep it focused. Progress, blockers, what is needed. Stay available for ad hoc contact if something comes up.", delegateeNote: "Let us keep a monthly check-in in place. Brief and purposeful: progress, anything that is getting in the way, anything you need from me." };
}

function generateICS({ goalTitle, personName, managerName, cadence }) {
  const freq = cadence.frequency.toLowerCase();
  let rrule = "RRULE:FREQ=MONTHLY", durationMins = 30;
  if (freq.includes("every 3 weeks")) { rrule = "RRULE:FREQ=WEEKLY;INTERVAL=3"; }
  else if (freq.includes("fortnightly")) { rrule = "RRULE:FREQ=WEEKLY;INTERVAL=2"; }
  else if (freq.includes("weekly")) { rrule = "RRULE:FREQ=WEEKLY"; }
  const now = new Date(), start = new Date(now);
  start.setDate(now.getDate() + 7);
  const day = start.getDay();
  if (day === 0) start.setDate(start.getDate() + 1);
  if (day === 6) start.setDate(start.getDate() + 2);
  start.setHours(9, 0, 0, 0);
  const end = new Date(start.getTime() + durationMins * 60000);
  const pad = (n) => String(n).padStart(2, "0");
  const fmt = (d) => `${d.getFullYear()}${pad(d.getMonth()+1)}${pad(d.getDate())}T${pad(d.getHours())}${pad(d.getMinutes())}00`;
  const lines = ["BEGIN:VCALENDAR","VERSION:2.0","PRODID:-//The Message Business//GoalIgnite//EN","CALSCALE:GREGORIAN","METHOD:PUBLISH","BEGIN:VEVENT",`UID:goalignite-${Date.now()}@themessagebusiness.com`,`SUMMARY:Goal review: ${goalTitle}, ${personName}`,`DTSTART:${fmt(start)}`,`DTEND:${fmt(end)}`,`DESCRIPTION:${cadence.managerNote.replace(/\n/g,"\\n")}`,`ORGANIZER;CN=${managerName}:mailto:organizer@goalignite.app`,rrule,"STATUS:CONFIRMED","BEGIN:VALARM","TRIGGER:-PT15M","ACTION:DISPLAY","DESCRIPTION:Reminder","END:VALARM","END:VEVENT","END:VCALENDAR"].join("\r\n");
  const blob = new Blob([lines], { type: "text/calendar;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url; a.download = `goalignite-${personName.replace(/\s+/g,"-").toLowerCase()}.ics`;
  document.body.appendChild(a); a.click(); document.body.removeChild(a); URL.revokeObjectURL(url);
}

function getUsageCount() { try { return parseInt(localStorage.getItem("gi_usage") || "0"); } catch { return 0; } }
function incrementUsage() { try { localStorage.setItem("gi_usage", String(getUsageCount() + 1)); } catch {} }
function getSavedGoals() { try { return JSON.parse(localStorage.getItem("gi_saved") || "[]"); } catch { return []; } }
function saveLocalGoal(data) { try { const s = getSavedGoals(); s.unshift({...data, id: Date.now(), date: new Date().toLocaleDateString("en-GB")}); localStorage.setItem("gi_saved", JSON.stringify(s.slice(0,20))); } catch {} }

const FREE_LIMIT = 3;

function HistoryPanel({ items, onClose }) {
  return (
    <Drawer title="Saved goals" onClose={onClose}>
      {items.length === 0 ? <p className="mi-text">No saved goals yet.</p> : items.map(item => (
        <DrawerItem key={item.id} title={item.goalTitle || "Untitled goal"} date={item.date || new Date(item.created_at).toLocaleDateString("en-GB")} line={`${item.managerName} to ${item.personName}`}>
          {item.goalType && <span className="mi-tag">{item.goalType}</span>}
        </DrawerItem>
      ))}
    </Drawer>
  );
}

export default function GoalIgnite() {
  const [form, setForm] = useState({ managerName:"", personName:"", goalTitle:"", goalDescription:"", successCriteria:"", deadline:"", goalTimeframe:"", stretchLevel:"", skillLevel:"", confidenceLevel:"", goalType:"", saveLocally:false });
  const [result, setResult] = useState(null);
  const [person, setPerson] = useState(null);
  const [saveState, setSaveState] = useState("idle");
  // The saved session, kept so the hand-over never saves twice.
  const [savedSession, setSavedSession] = useState(null);
  const [handOverState, setHandOverState] = useState("idle");
  // What the last tool handed over, shown exactly as the manager wrote it.
  const [carried, setCarried] = useState(null);
  const [carryError, setCarryError] = useState("");
  // Started in the tool rather than from the app: is this person already on the team?
  const [teamMatch, setTeamMatch] = useState(null);
  const [addedPerson, setAddedPerson] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [showUpgrade, setShowUpgrade] = useState(false);
  const [upgradeTrigger, setUpgradeTrigger] = useState("manual");
  const [showHistory, setShowHistory] = useState(false);
  const [showAuth, setShowAuth] = useState(false);
  const [usageCount, setUsageCount] = useState(getUsageCount());
  const [history, setHistory] = useState(getSavedGoals());
  // Access has one source: the signed-in account's subscription, read below.
  const [isPro, setIsPro] = useState(false);
  const [user, setUser] = useState(null);
  const [goalCheck, setGoalCheck] = useState(null);
  const [sharpenedGoal, setSharpenedGoal] = useState("");
  const [goalAccepted, setGoalAccepted] = useState(false);
  const [challengeZone, setChallengeZone] = useState(null);
  const [cadence, setCadence] = useState(null);
  const resultsRef = useRef(null);
  const f = (k) => (v) => setForm(p => ({...p, [k]:v}));

  useEffect(() => {
    supabase.auth.getSession().then(({data:{session}}) => { if(session?.user){setUser(session.user);} });
    const {data:{subscription}} = supabase.auth.onAuthStateChange((_,session) => { if(session?.user){setUser(session.user);}else{setUser(null);} });
    return () => subscription.unsubscribe();
  }, []);

  // The manager's name comes from their account. Keyed on the id, so it fills once and never
  // comes back over a name the manager has cleared or changed.
  useEffect(() => {
    if (!user?.id) return;
    let cancelled = false;
    loadManagerName(supabase, user.id).then(name => {
      if (!cancelled && name) setForm(prev => ({ ...prev, managerName: prev.managerName || name }));
    });
    return () => { cancelled = true; };
  }, [user?.id]);

  // The suite. Who is signed in, do they have access, and which person are
  // they working on. Entitlement is one call now, replacing the local flag.
  useEffect(() => {
    if (!user) { setPerson(null); setIsPro(false); return; }
    let cancelled = false;

    (async () => {
      const paid = await hasSuiteAccess(supabase);
      if (!cancelled && paid) setIsPro(true);

      // A hand-over: load the session it came from and carry what was decided.
      const fromId = sourceSessionIdFromUrl();
      if (fromId) {
        const { session: src, error: srcError } = await loadSourceSession(supabase, fromId);
        if (cancelled) return;
        if (srcError || !src) {
          setCarryError("The work this came from could not be loaded, so nothing was carried over.");
        } else {
          const c = carriedFrom(src);
          setCarried({ ...c, from: src });
          setForm(prev => ({ ...prev, goalTitle: prev.goalTitle || c.subject, skillLevel: prev.skillLevel || c.skill, confidenceLevel: prev.confidenceLevel || c.confidence }));
        }
      }

      const p = await loadPerson(supabase, personIdFromUrl());
      if (cancelled || !p) return;
      setPerson(p);

      setForm(prev => ({
        ...prev,
        personName: prev.personName
          || [p.first_name, p.last_name].filter(Boolean).join(" "),
      }));
    })();

    return () => { cancelled = true; };
  }, [user]);

  // Earlier versions kept a Pro flag in the browser. It no longer counts for anything.
  useEffect(() => { try { localStorage.removeItem("gi_pro"); } catch {} }, []);

  useEffect(() => {
    if(form.stretchLevel&&form.skillLevel&&form.confidenceLevel){
      setChallengeZone(getChallengeZone(form.stretchLevel,form.skillLevel,form.confidenceLevel));
      setCadence(getCadenceGuidance(form.stretchLevel,form.skillLevel,form.confidenceLevel,form.goalTimeframe));
    } else { setChallengeZone(null); setCadence(null); }
  }, [form.stretchLevel,form.skillLevel,form.confidenceLevel,form.goalTimeframe]);

  const validate = () => {
    if(!form.managerName.trim()) return "Manager name is required.";
    if(!form.personName.trim()) return "Person name is required.";
    if(!form.goalTitle.trim()) return "Goal title is required.";
    if(!form.goalDescription.trim()) return "Goal description is required.";
    if(!form.stretchLevel) return "Please select a stretch level.";
    if(!form.skillLevel) return "Please select a skill level.";
    if(!form.confidenceLevel) return "Please select a confidence level.";
    return null;
  };

  const buildCheckPrompt = () => `You are reviewing a manager's goal description before they generate a goal-setting guide.

GOAL TITLE: ${form.goalTitle}
GOAL DESCRIPTION: ${form.goalDescription}
SUCCESS CRITERIA: ${form.successCriteria||"Not specified"}

Decide whether the goal is specific enough to produce useful guidance.

A goal is TOO VAGUE if it describes intention rather than outcome, has no measurable success criteria, or could apply to almost anyone.
A goal is SPECIFIC ENOUGH if it describes a clear outcome and has some indication of what success looks like.

Respond in EXACTLY this format:

STATUS: [PASS or FAIL]
REASON: [One plain sentence.]
SHARPENED: [If FAIL, rewrite as outcome-focused. If PASS, repeat original unchanged. Give it as a single short paragraph and write nothing after it.]`;

  const buildPrompt = (desc) => {
    const zone = getChallengeZone(form.stretchLevel,form.skillLevel,form.confidenceLevel);
    const c = getCadenceGuidance(form.stretchLevel,form.skillLevel,form.confidenceLevel,form.goalTimeframe);
    const gtInfo = GOAL_TYPE_INFO[form.goalType]||null;
    return `You are an expert goal-setting coach. Generate detailed, practical goal-setting guidance.

INPUTS:
- Manager: ${form.managerName}
- Person: ${form.personName}
- Goal title: ${form.goalTitle}
- Goal description: ${desc}
- Success criteria: ${form.successCriteria||"Not specified"}
- Deadline: ${form.deadline||"Not specified"}
- Goal timeframe: ${form.goalTimeframe||"Not specified"}
- Stretch level: ${form.stretchLevel}
- Skill level: ${form.skillLevel}
- Confidence level: ${form.confidenceLevel}
- Preferred goal type: ${form.goalType||"Not specified: recommend one"}

CHALLENGE ZONE:
- Zone: ${zone.zone}
- Summary: ${zone.summary}
- Manager guidance: ${zone.managerGuidance}
- Support level: ${zone.supportLevel}

REVIEW CADENCE (use exactly):
- Frequency: ${c.frequency}
- Format: ${c.format}
- Rationale: ${c.rationale}
- Manager note: ${c.managerNote}
- Person note: ${c.delegateeNote}

GOAL TYPES:
- SMART: Specific, Measurable, Achievable, Relevant, Timed. Best for structured thinkers.
- Descriptive: Vivid written vision of the desired future state, written as if already achieved. Best for creative thinkers and bigger ambitions.
- NLP: Issue → Outcome → Resources → Objections. Best for people who need both vision and accountability.

${gtInfo?`Manager requested: ${gtInfo.label}`:"Recommend the most appropriate goal type."}

COACHING MODES: Direct (low skill/confidence), Coaching (developing skill/confidence), Supporting (high skill/lower confidence), Delegating (high skill/high confidence).

FIVE STEPS:
1. Right goal for this person: one step beyond current capability
2. Right goal type: match format to thinking style
3. Set it together, not to them
4. Make support explicit before it is needed
5. Build in honest feedback from the start

OUTPUT RULES (apply to every section below, without exception):
- Plain text only. No markdown of any kind. No asterisks for bold or emphasis, no ## or ### headings, no hyphen, asterisk, or bullet lists, no backticks. If you need to separate points, use short paragraphs, or a numbered list written inline as "1. ... 2. ... 3. ...".
- No exclamation marks anywhere.
- No rallying-cry or cheerleading closings. Do not end on lines like "you've got this", "you'll smash it", "this is your chance to shine", or "I believe in you". Close on something concrete and useful: the next step, the first action, or the date you will next speak. Confidence comes from the substance of the plan, not from encouragement bolted on the end.
- UK English throughout. Plain, direct, warm. Active voice.
- Do not use em dashes in the output: use a comma, a colon, or a full stop instead. Do not use the words "leverage", "empower", "unlock", "journey", "delve", "robust", "seamless", "inspire", or the phrase "moving forward".
- Write to and about ${form.personName} by first name. Do not feed evaluative ratings back to the reader: never write "your low confidence" or "given your medium skill". Write the implication instead (for example, "this goal will stretch you, so we will keep the check-ins close at first").

YOUR RESPONSE MUST USE EXACTLY THIS FORMAT:

GOAL_TYPE: [SMART, Descriptive, or NLP: one word]

COACHING_MODE: [Direct, Coaching, Supporting, or Delegating: one word]

GOAL_SETTING_ADVICE:
[Practical guidance for ${form.managerName} using the five steps above. Include goal type rationale, challenge zone implications, coaching mode application, and cadence woven naturally in. Minimum 400 words.]

GOAL_BRIEF:
[Written goal brief for ${form.personName}. First-person manager voice. Include goal in appropriate format, what success looks like, timeframe, level of challenge, support structure, and what to do if obstacles arise. Warm and plain. The warmth comes from being specific about the support on offer and honest about the challenge, not from praise or encouragement. Minimum 350 words.]

GOAL_TEMPLATE:
[Write the goal itself: fully drafted in the recommended format (SMART, Descriptive, or NLP Outcome). Fill in everything you can from the inputs above: the title, the description, the deadline, the timeframe, the success criteria, and anything else already supplied. Only leave a gap, shown as [square brackets], where the answer genuinely depends on something the person must supply themselves: a personal measure, their own motivation, a commitment only they can make, a specific milestone date not yet agreed. Do not leave a bracket where the input already gives you the answer. The gaps that remain should be the ones worth discussing together. If the recommended format is SMART, write the five elements as a numbered list, each one starting with its label and a colon in plain text, exactly like this: "1. Specific: ..." then "2. Measurable: ..." and so on. Never put asterisks, bold, or any other markup around the labels: the label is plain text followed by a colon. Begin with a brief note (one or two sentences, plain text, no markdown) explaining what the template is and how to use it. The template should feel like a working document: something the manager can take into the goal-setting conversation and complete together with ${form.personName}.]`;
  };

  const generate = async () => {
    const err = validate(); if(err){setError(err);return;}
    if(!isPro&&usageCount>=FREE_LIMIT){setUpgradeTrigger("limit");setShowUpgrade(true);return;}
    setError("");
    if(!goalAccepted){
      setLoading(true); setGoalCheck(null);
      try {
        const r=await fetch("/api/generate",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({messages:[{role:"user",content:buildCheckPrompt()}]})});
        const d=await r.json(); const text=d.choices?.[0]?.message?.content||"";
        const status=(text.match(/STATUS:\s*(PASS|FAIL)/i)?.[1]||"PASS").toUpperCase();
        const reason=text.match(/REASON:\s*(.+)/i)?.[1]?.trim()||"";
        const sharpened=parseSharpened(text, form.goalDescription);
        if(status==="PASS"){setSharpenedGoal(form.goalDescription);setGoalAccepted(true);await runGenerate(form.goalDescription);}
        else{setGoalCheck({reason,sharpened});setSharpenedGoal(sharpened);setLoading(false);}
      } catch { setError("Something went wrong. Please try again."); setLoading(false); }
      return;
    }
    await runGenerate(sharpenedGoal||form.goalDescription);
  };

  const runGenerate = async (desc) => {
    setLoading(true); setResult(null);
    try {
      const r=await fetch("/api/generate",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({messages:[{role:"user",content:buildPrompt(desc)}]})});
      const d=await r.json(); const text=d.choices?.[0]?.message?.content||"";
      const goalType=text.match(/GOAL_TYPE:\s*(\w+)/i)?.[1]||form.goalType||"SMART";
      const coachingMode=text.match(/COACHING_MODE:\s*(\w+)/i)?.[1]||"Coaching";
      const adviceStart=text.search(/GOAL_SETTING_ADVICE:/i);
      const briefStart=text.search(/GOAL_BRIEF:/i);
      const templateStart=text.search(/GOAL_TEMPLATE:/i);
      let advice="", brief="", goalTemplate="";
      if(adviceStart!==-1&&briefStart!==-1&&briefStart>adviceStart){
        advice=text.slice(adviceStart+"GOAL_SETTING_ADVICE:".length,briefStart).trim();
        if(templateStart!==-1&&templateStart>briefStart){
          brief=text.slice(briefStart+"GOAL_BRIEF:".length,templateStart).trim();
          goalTemplate=text.slice(templateStart+"GOAL_TEMPLATE:".length).trim();
        } else {
          brief=text.slice(briefStart+"GOAL_BRIEF:".length).trim();
        }
      } else if(adviceStart!==-1){advice=text.slice(adviceStart+"GOAL_SETTING_ADVICE:".length).trim();}
      else{advice=text.trim();}
      const parsed = { goalType, coachingMode, advice:advice||text, brief, goalTemplate, goalTitle:form.goalTitle, managerName:form.managerName, personName:form.personName, cadence:getCadenceGuidance(form.stretchLevel,form.skillLevel,form.confidenceLevel,form.goalTimeframe), challengeZone:getChallengeZone(form.stretchLevel,form.skillLevel,form.confidenceLevel) };
      setResult(parsed);
      if(!isPro){incrementUsage();setUsageCount(getUsageCount());}
      if(form.saveLocally){saveLocalGoal({goalTitle:parsed.goalTitle,managerName:parsed.managerName,personName:parsed.personName,goalType:parsed.goalType});setHistory(getSavedGoals());}
      setTimeout(()=>resultsRef.current?.scrollIntoView({behavior:"smooth"}),100);
    } catch { setError("Something went wrong. Please try again."); }
    finally { setLoading(false); }
  };

  const resetAll = () => { setSaveState("idle"); setSavedSession(null); clearChainFromUrl(); setAddedPerson(null); setGoalCheck(null);setSharpenedGoal("");setGoalAccepted(false);setResult(null);window.scrollTo({top:0,behavior:"smooth"}); };

  useEffect(() => {
    if (!result || !user || person) { setTeamMatch(null); return; }
    let cancelled = false;
    findPersonByName(supabase, (result?.personName || form.personName)).then(({ person: match, error: findError }) => {
      if (findError) console.error("findPersonByName failed:", findError.message);
      if (!cancelled) setTeamMatch(match || null);
    });
    return () => { cancelled = true; };
  }, [result, user, person]);

  const saveToPerson = async () => {
    if (!result) return;
    setSaveState("saving");

    // Three cases: sent here from the app with a person; started here with a name that is
    // already on the team; started here with someone new, who is added first.
    let target = person || teamMatch;
    if (!target) {
      const { person: created, error: addError } = await createPerson(supabase, (result?.personName || form.personName));
      if (addError || !created) {
        console.error("createPerson failed:", addError?.message);
        setSaveState("idle");
        setError("That person could not be added to your team, so nothing was saved.");
        return;
      }
      target = created;
      setAddedPerson(created);
    }
    setPerson(target);

    const { data: savedRow, error: saveError } = await saveToolSession(supabase, {
      tool: "goal",
      personId: target.id,
      title: result.goalTitle,
      inputs: form,
      outputs: {
        advice: result.advice,
        brief: result.brief,
        goalTemplate: result.goalTemplate,
        goalType: result.goalType,
        coachingMode: result.coachingMode,
        cadence: result.cadence,
        challengeZone: result.challengeZone,
      },
    });

    if (saveError) {
      setSaveState("idle");
      setError("That could not be saved to the person record.");
      return null;
    }
    setSavedSession(savedRow);
    setSaveState("saved");
    return { session: savedRow, person: target };
  };

  // A new result is a new piece of work until it is saved.
  useEffect(() => { if (!result) { setSavedSession(null); setSaveState("idle"); } }, [result]);

  // The chain. Save first and confirm the id, then open the next tool with it.
  const handOver = async () => {
    if (handOverState !== "idle") return;
    setHandOverState("saving");
    let session = savedSession;
    let target = person || teamMatch;
    if (!session) {
      const saved = await saveToPerson();
      if (!saved || !saved.session?.id) { setHandOverState("idle"); return; }
      session = saved.session;
      target = saved.person;
    }
    try {
      openNextTool("delegate", { personId: target.id, fromSessionId: session.id, threadId: session.thread_id });
    } catch (err) {
      console.error("handOver failed:", err.message);
      setHandOverState("idle");
      setError("The next tool could not be opened. Your work is saved.");
    }
  };

  const [downloadingPdf, setDownloadingPdf] = useState(false);
  const downloadPdf = async () => {
    if (!result) return;
    if (!isPro) { setUpgradeTrigger("pdf"); setShowUpgrade(true); return; }
    setDownloadingPdf(true);
    try {
      const res = await fetch("/api/generate-pdf", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ tool: "goal", form, result }) });
      if (!res.ok) throw new Error("PDF generation failed");
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = pdfName("Goal Ignite", result.personName || form.personName, form.goalTitle);
      document.body.appendChild(a); a.click(); a.remove();
      URL.revokeObjectURL(url);
    } catch (e) {
      setError("The PDF could not be generated. Please try again.");
    } finally {
      setDownloadingPdf(false);
    }
  };
  const signOut = async () => { await supabase.auth.signOut();setUser(null);setIsPro(false); };
  const remaining = isPro?null:Math.max(0,FREE_LIMIT-usageCount);

  const typedName = result?.personName || form.personName;
  const onTeam = person || teamMatch;
  const canSave = Boolean(user && splitName(typedName));
  const shortName = onTeam?.first_name || displayName(splitName(typedName)?.first_name || typedName);
  const upgrade = (trigger) => () => { setUpgradeTrigger(trigger); setShowUpgrade(true); };
  const stillTrue = (value) => (value ? ` (from the ${carried.noun}: still true?)` : "");

  return (
    <ToolShell
      tool="goal"
      tag="Purpose · the first P"
      line="Match the goal to the person. Get a practical goal-setting guide and a ready-to-use goal brief in seconds."
      methodSlug="goal-setting"
      user={user}
      isPro={isPro}
      remaining={remaining}
      onHistory={() => setShowHistory(true)}
      onSignIn={() => setShowAuth(true)}
      onSignOut={signOut}
      onUpgrade={upgrade("manual")}
    >
      {showUpgrade && <UpgradeModal toolName="Goal Ignite" limitHeading={`You have used your ${FREE_LIMIT} free goals`} onClose={() => setShowUpgrade(false)} triggered={upgradeTrigger} />}
      {showHistory && <HistoryPanel items={history} onClose={() => setShowHistory(false)} />}
      {showAuth && <SignInModal toolName="Goal Ignite" supabase={supabase} theme={SIGNIN_THEME} onClose={() => setShowAuth(false)} />}

      {carryError && <p role="alert" className="mi-alert">{carryError}</p>}

      <section className="mi-panel">
        <StepHead n="1">The goal and the person</StepHead>
        <div className="mi-stack">
          <CarriedPanel carried={carried} firstName={person?.first_name} />
          <div className="mi-two">
            <TextField label="Manager name" value={form.managerName} onChange={f("managerName")} placeholder="Your name" required />
            <TextField label="Person's name" value={form.personName} onChange={f("personName")} placeholder="Their name" required />
          </div>
          <TextField label="Goal title" value={form.goalTitle} onChange={f("goalTitle")} placeholder="e.g. Lead the Q3 client review process independently" required />
          <TextField label="Goal description" value={form.goalDescription} onChange={f("goalDescription")} placeholder="What does this goal involve? What change or achievement are you aiming for?" multiline required />
          <TextField label="What does success look like?" value={form.successCriteria} onChange={f("successCriteria")} placeholder="How will you and they know the goal has been achieved?" multiline />
          <TextField label="Deadline or target date" value={form.deadline} onChange={f("deadline")} placeholder="e.g. End of Q3 / 30 September" />
          <ToggleGroup label="Goal timeframe" value={form.goalTimeframe} onChange={f("goalTimeframe")} wide
            options={["Short-term (< 1 month)", "Medium-term (1–6 months)", "Long-term (6+ months)"].map(o => ({ value: o, label: o }))} />
        </div>
      </section>

      <section className="mi-panel">
        <StepHead n="2">Goal profile</StepHead>
        <div className="mi-stack">
          <ToggleGroup label="Stretch level" value={form.stretchLevel} onChange={f("stretchLevel")} options={LEVELS} />
          <ToggleGroup label="Goal type" hint="Optional: we'll recommend one if you leave it." value={form.goalType} onChange={f("goalType")} wide
            options={[{ value: "", label: "Recommend for me" }, { value: "SMART", label: "SMART" }, { value: "Descriptive", label: "Descriptive" }, { value: "NLP", label: "NLP Outcome" }]} />
        </div>
      </section>

      <section className="mi-panel">
        <StepHead n="3">About {displayName(form.personName) || "the person"}</StepHead>
        <div className="mi-two">
          <ToggleGroup label={"Skill level for this type of goal" + stillTrue(carried?.skill)} value={form.skillLevel} onChange={f("skillLevel")} options={LEVELS} />
          <ToggleGroup label={"Confidence level" + stillTrue(carried?.confidence)} value={form.confidenceLevel} onChange={f("confidenceLevel")} options={LEVELS} />
        </div>
        {challengeZone && cadence && (
          <div className="mi-two" style={{ marginTop: 24, alignItems: "stretch" }}>
            <Reading label="Challenge assessment" title={challengeZone.zone} lines={[challengeZone.summary, challengeZone.supportLevel]} />
            <Reading label="Suggested review cadence" title={cadence.frequency} lines={[cadence.format, cadence.rationale]} />
          </div>
        )}
        <div className="mi-stack" style={{ marginTop: 20 }}>
          <label className="mi-check">
            <input type="checkbox" checked={form.saveLocally} onChange={e => setForm(p => ({ ...p, saveLocally: e.target.checked }))} />
            Save this goal to history
          </label>
          {error && !result && <p role="alert" className="mi-error">{error}</p>}
          <div>
            <button type="button" className="mi-btn main" onClick={generate} disabled={loading}>
              {loading ? "Generating your goal-setting guide..." : "Generate goal-setting guide"}
            </button>
          </div>
          {!isPro && remaining <= 1 && !loading && <LastFree remaining={remaining} noun="goal" onUpgrade={upgrade("limit")} />}
        </div>
      </section>

      {goalCheck && !goalAccepted && (
        <SharpenPanel title="Your goal needs sharpening" reason={goalCheck.reason} value={sharpenedGoal} onChange={setSharpenedGoal}
          onUse={() => { setGoalAccepted(true); runGenerate(sharpenedGoal); }}
          onKeep={() => { setGoalCheck(null); setGoalAccepted(true); setSharpenedGoal(form.goalDescription); runGenerate(form.goalDescription); }} />
      )}

      {result && (
        <div ref={resultsRef} className="mi-stack" style={{ gap: 24 }}>
          <h2 className="mi-h2" style={{ fontSize: 32 }}>Your goal-setting guide</h2>

          <section className="mi-navy">
            <p className="mi-label" style={{ margin: 0 }}>Challenge assessment</p>
            <h3 className="mi-big">{result.challengeZone.zone}</h3>
            <p className="mi-text" style={{ marginTop: 14, fontSize: 17, maxWidth: 820 }}>{result.challengeZone.summary}</p>
            <p className="mi-text" style={{ marginTop: 8, maxWidth: 820 }}>{result.challengeZone.supportLevel}</p>
            <div className="mi-inset">
              <div>
                <p className="mi-label">Goal type</p>
                <h4 className="mi-h3">{GOAL_TYPE_INFO[result.goalType]?.label || result.goalType}</h4>
                <p className="mi-text" style={{ marginTop: 6 }}>{GOAL_TYPE_INFO[result.goalType]?.desc}</p>
              </div>
              <div>
                <p className="mi-label">Coaching mode</p>
                <h4 className="mi-h3">{result.coachingMode}</h4>
                <p className="mi-text" style={{ marginTop: 6 }}>{{ Direct: "Clear guidance and close involvement.", Coaching: "Questions that build their thinking.", Supporting: "Encouragement and evidence of capability.", Delegating: "Clear goal, agreed freedom, then trust." }[result.coachingMode] || ""}</p>
              </div>
            </div>
          </section>

          <div className="mi-two outputs">
            <OutputBox toolName="Goal Ignite" kind="send" label={`For ${shortName} · ready to send`} title="Goal brief" shareTitle={`Goal brief for ${displayName(result.personName)}`} content={result.brief} />
            <OutputBox toolName="Goal Ignite" kind="private" label="For you · private" title="Your coaching notes" shareTitle="Advice for the manager" content={result.advice}>
              <div className="mi-cadence">
                <p className="mi-label">Recommended review cadence</p>
                <h3 className="mi-h3">{result.cadence.frequency}</h3>
                <p className="mi-text" style={{ marginTop: 10 }}><strong>Format:</strong> {result.cadence.format}</p>
                <p className="mi-text" style={{ marginTop: 8 }}>{result.cadence.rationale}</p>
                {!result.cadence.frequency.toLowerCase().includes("milestone") && (
                  <button type="button" className="mi-btn on-navy" style={{ marginTop: 16 }} onClick={() => generateICS({ goalTitle: result.goalTitle, personName: result.personName, managerName: result.managerName, cadence: result.cadence })}>Add to calendar</button>
                )}
              </div>
            </OutputBox>
          </div>
          {result.goalTemplate && <OutputBox toolName="Goal Ignite" kind="send" label="For the two of you · use in your conversation" title="Goal template" shareTitle="Goal template" content={result.goalTemplate} />}

          {error && <p role="alert" className="mi-error">{error}</p>}

          {canSave && (
            <NextOnRecord tool="delegate" name={shortName} onTeam={onTeam} line="Delegation, to put the goal to work."
              saveState={saveState} onSave={saveToPerson} handOverState={handOverState} onHandOver={handOver} action="Hand over the first piece of work" />
          )}
          {addedPerson && saveState === "saved" && <AddedNote person={addedPerson} />}

          <ResultBar note="Every output is editable. Adjust it to fit your voice before sharing.">
            <button type="button" className="mi-btn ghost" onClick={downloadPdf} disabled={downloadingPdf}>{downloadingPdf ? "Preparing PDF..." : (isPro ? "Download PDF" : "Download PDF (Pro)")}</button>
            <button type="button" className="mi-btn ghost" onClick={resetAll}>New goal</button>
          </ResultBar>
        </div>
      )}

      {!result && !loading && (
        <HowItWorks steps={[
          ["Describe the goal", "Tell us what you are aiming for and for whom."],
          ["Profile the person", "Skill, confidence, and stretch level shape the right approach."],
          ["Get your guide", "Receive a goal-setting plan and a ready goal brief."],
        ]} />
      )}

      <ToolFoot toolName="Goal Ignite" isPro={isPro} remaining={remaining} onUpgrade={upgrade("manual")} />
    </ToolShell>
  );
}
