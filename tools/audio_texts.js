// Prints every Portuguese and German text the app can read aloud, as JSON lines:
// {"lang":"pt","id":"…","text":"…"}. Used by tools/gen_audio.py.
const fs=require('fs'),path=require('path'),vm=require('vm');
const root=path.join(__dirname,'..');
const ctx={window:{}};vm.createContext(ctx);
vm.runInContext('window.COURSE_DATA=[];',ctx);
for(const l of ['a1','a2','b1','b2','c1','c2']){const f=path.join(root,'src','data',l+'.js');if(fs.existsSync(f))vm.runInContext(fs.readFileSync(f,'utf8'),ctx);}
vm.runInContext(fs.readFileSync(path.join(root,'src','speech_common.js'),'utf8')+';this.__all=allSpeechTexts(window.COURSE_DATA,SPEECH_TEST_LINES);',ctx);
for(const lang of ['pt','de'])for(const text of ctx.__all[lang])process.stdout.write(JSON.stringify({lang,id:vm.runInContext('audioKey',ctx)(lang,text),text,say:vm.runInContext('speechSay',ctx)(lang,text)})+'\n');
