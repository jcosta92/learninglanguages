/* Shared by the page (inlined by build.js) and by the audio tools (tools/*.js).
   Keep these functions pure: the page and the generator must split and key text identically,
   or the page will not find the recorded file for a sentence. */

// What gets read aloud: no gap brackets, no notes in parentheses, "a / b" read as "a, b".
function speakable(t){return String(t==null?'':t).replace(/\[|\]/g,'').replace(/\([^)]*\)/g,'').replace(/\s+\/\s+/g,', ').replace(/…/g,'').replace(/\s+/g,' ').trim();}

// Long text is read sentence by sentence (one recording per sentence).
// A full stop after a title or abbreviation (Exmo., Sr., Dr., Nr., z. B. …) does not end the sentence.
const SPEECH_ABBREV=/(?:^|\s)(?:Exmos?|Exmas?|Sras?|Srs?|Dras?|Dr|Prof|Profa|Eng|D|n\.º|Nr|Hr|Fr|St|Abs|bzw|ca|usw|etc|ggf|evtl|inkl|z|B|vs|Tel|Mio|Mrd)\.$/;
function speechChunks(t){const out=[];for(const line of String(t==null?'':t).split('\n')){let buf='';
  for(const part of speakable(line).split(/(?<=[.!?:;»“”"])\s+/)){buf=buf?buf+' '+part:part;if(!SPEECH_ABBREV.test(buf))
    {out.push(buf.trim());buf='';}}
  if(buf.trim())out.push(buf.trim());}
  return out.filter(Boolean);}

// Stable id of a recording: cyrb53 hash of "lang|text", 14 hex digits.
function audioKey(lang,text){const str=lang+'|'+text;let h1=0xdeadbeef,h2=0x41c6ce57;
  for(let i=0;i<str.length;i++){const ch=str.charCodeAt(i);h1=Math.imul(h1^ch,2654435761);h2=Math.imul(h2^ch,1597334677);}
  h1=Math.imul(h1^(h1>>>16),2246822507)^Math.imul(h2^(h2>>>13),3266489909);
  h2=Math.imul(h2^(h2>>>16),2246822507)^Math.imul(h1^(h1>>>13),3266489909);
  return (h2>>>0).toString(16).padStart(8,'0').slice(-6)+(h1>>>0).toString(16).padStart(8,'0');}

// Every text the page can read aloud, per language. Used by the generator and by the coverage check.
function allSpeechTexts(course,extra){const out={pt:new Set(),de:new Set()};
  const add=(lang,t)=>{for(const c of speechChunks(t))out[lang].add(c);};
  for(const L of course)for(const U of L.units){
    for(const v of (U.vocab||[]))for(const k of ['pt','de'])add(k,v[k]);
    for(const p of (U.phrases||[]))for(const k of ['pt','de']){add(k,p[k]);add(k,String(p[k]).replace(/\[|\]/g,'').split(' / ')[0]);}
    for(const g of (U.grammar||[]))for(const e of (g.examples||[]))for(const k of ['pt','de'])add(k,e[k]);
    if(U.reading)for(const k of ['pt','de'])add(k,U.reading[k]);
  }
  for(const [k,t] of (extra||[]))add(k,t);
  return out;}

const SPEECH_TEST_LINES=[['pt','Obrigado, até amanhã!'],['de','Danke, bis morgen!']];

// Spoken form of abbreviations (display text and file names stay unchanged).
const SPEECH_EXPAND={
  pt:[[/\bExmos\./g,'Excelentíssimos'],[/\bExmo\./g,'Excelentíssimo'],[/\bExmas\./g,'Excelentíssimas'],[/\bExma\./g,'Excelentíssima'],
      [/\bSra\./g,'Senhora'],[/\bSr\./g,'Senhor'],[/\bDra\./g,'Doutora'],[/\bDr\./g,'Doutor'],[/\bD\.(?=\s+[A-ZÀ-Ý])/g,'Dona'],[/\bn\.º\s*/g,'número '],[/\bV\. Exa\./g,'Vossa Excelência']],
  de:[[/\bNr\./g,'Nummer'],[/\bDr\./g,'Doktor'],[/\bz\.\s?B\./g,'zum Beispiel'],[/\bbzw\./g,'beziehungsweise'],[/\busw\./g,'und so weiter'],[/\bca\./g,'circa'],[/\bggf\./g,'gegebenenfalls'],[/\bMwSt\./g,'Mehrwertsteuer']]
};
function speechSay(lang,chunk){let s=chunk;for(const [re,rep] of (SPEECH_EXPAND[lang]||[]))s=s.replace(re,rep);return s;}
