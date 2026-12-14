const {JSDOM}=require('jsdom');const fs=require('fs');
const html=fs.readFileSync(require('path').join(__dirname,'..','index.html'),'utf8');
const errors=[];
// Fake speech engine with a European Portuguese, a Brazilian and a German voice.
const spoken=[];const played=[];
const dom=new JSDOM(html,{runScripts:'dangerously',pretendToBeVisual:true,url:'https://example.com/#a1-01',beforeParse(win){
  win.SpeechSynthesisUtterance=function(t){this.text=t;};
  const voices=[{name:'Luciana',lang:'pt-BR',localService:true},{name:'Anna',lang:'de-DE',localService:true}];
  win.speechSynthesis={getVoices:()=>voices,speak:u=>spoken.push(u),cancel:()=>{},addEventListener:()=>{}};
  win.HTMLMediaElement.prototype.play=function(){played.push(this.src);return Promise.resolve();};
  win.HTMLMediaElement.prototype.pause=function(){};
}});
const w=dom.window;w.addEventListener('error',e=>errors.push(e.message));
w.scrollTo=()=>{};
const d=w.document;const $=s=>d.querySelector(s);const $$=s=>[...d.querySelectorAll(s)];
function click(el){if(!el)throw new Error('missing element');el.dispatchEvent(new w.MouseEvent('click',{bubbles:true}));}
const COURSE=w.COURSE_DATA;
// for every unit: open each tab, run each exercise to completion
let runs=0;
for(const LG of ['de','pt']){
click($$('#langSeg [data-lang]').find(x=>x.dataset.lang===LG));
for(const L of COURSE){for(const U of L.units){
  w.location.hash='#'+U.id;w.dispatchEvent(new w.Event('hashchange'));
  for(const t of ['learn','phrases','grammar','reading','practice']){const b=$$('[data-tab]').find(x=>x.dataset.tab===t);if(b)click(b);}
  // toggle all-three view
  const v=$$('[data-view]').find(x=>x.dataset.view==='table');if(v)click(v);
  const vb=$$('[data-view]').find(x=>x.dataset.view==='cards');if(vb)click(vb);
  click($$('[data-tab]').find(x=>x.dataset.tab==='practice'));
  const exIds=$$('[data-ex]').map(x=>x.dataset.ex);
  for(const ex of exIds){
    click($$('[data-ex]').find(x=>x.dataset.ex===ex));
    let guard=0;
    while(!$('#back')&&guard++<400){
      if(ex==='flash'){click($('#reveal'));click($('#yes'));}
      else if(ex==='mc'||ex==='mcrev'||ex==='cloze'){const c=$$('.choice').filter(x=>!x.disabled);click(c[0]);click($('#nx'));}
      else if(ex==='type'){const i=$('#ti');i.value='xyz';$('#tf').dispatchEvent(new w.Event('submit',{cancelable:true}));click($('#nx'));}
      else if(ex==='match'){// brute force: click each en then each target until matched
        const en=$$('.mcell[data-side="en"]').filter(x=>!x.classList.contains('gone'));if(!en.length)break;const k=en[0].dataset.k;click(en[0]);const tg=$$('.mcell[data-side="t"]').find(x=>x.dataset.k===k);click(tg);
        // after match of final pair, next is on timeout
        if(!$$('.mcell').some(x=>!x.classList.contains('gone'))){await_=true;break;}}
      else if(ex==='order'){const pool=$$('[data-p]');for(let i=0;i<pool.length;i++){click($$('[data-p]')[0]);}click($('#chk'));click($('#nx'));}
    }
    runs++;
    if(ex==='match'){/* wait timers */ }
    const back=$('#back');if(back)click(back);else{click($('#quit')||{dispatchEvent(){}});}
  }
}}}
w.location.hash='';w.dispatchEvent(new w.Event('hashchange'));click($('#brandBtn'));
if(!d.body.textContent.includes('Levels'))errors.push('home did not render');
if(d.body.textContent.includes('Who is studying'))errors.push('profiles still on home');
setTimeout(()=>{console.log('exercise runs:',runs,'errors:',errors.length);errors.slice(0,10).forEach(e=>console.log(' ',e));
// Audio checks
const player=w.ODK_AUDIO.player;const end=()=>player.dispatchEvent(new w.Event('ended'));
w.location.hash='#a1-01';w.dispatchEvent(new w.Event('hashchange'));
const pageBtns=$$('.vcard [data-say]');if(pageBtns.length<40)errors.push('expected listen buttons on every vocab card, got '+pageBtns.length);
played.length=0;spoken.length=0;click(pageBtns[0]);
if(!/static\/audio\/pt\/[0-9a-f]{14}\.mp3$/.test(played[0]||''))errors.push('first card should play a recorded pt clip, got '+played[0]);
if(spoken.length)errors.push('device voice used although a recording exists');
played.length=0;click(pageBtns[1]);if(!/\/de\//.test(played[0]||''))errors.push('second button should play German');
// "obrigado / obrigada" is recorded as one clip
const ty=$$('.vcard [data-say]').find(b=>b.dataset.say.startsWith('obrigado'));played.length=0;click(ty);if(played.length!==1)errors.push('thank-you should be one clip');
// reading: queued sentence by sentence
w.location.hash='#b1-08';w.dispatchEvent(new w.Event('hashchange'));click($$('[data-tab]').find(x=>x.dataset.tab==='reading'));
played.length=0;click($$('.readbtn').find(b=>b.dataset.sl==='de'));for(let i=0;i<40;i++)end();
if(played.length<8||played.some(u=>!/\/de\//.test(u)))errors.push('German reading should play sentence clips in order, got '+played.length);
// unrecorded Portuguese text: never fall back to the Brazilian device voice
const fake=d.createElement('button');fake.dataset.say='Esta frase não tem gravação nenhuma.';fake.dataset.sl='pt';d.body.appendChild(fake);
played.length=0;spoken.length=0;click(fake);if(spoken.length||played.length)errors.push('unrecorded pt text must stay silent without a pt-PT voice');
// flashcard: autoplay on reveal; listen button inside the card must not score it
click($$('[data-tab]').find(x=>x.dataset.tab==='practice'));click($$('[data-ex]').find(x=>x.dataset.ex==='flash'));
played.length=0;click($('#reveal'));if(!played.length)errors.push('flashcard reveal should autoplay');
const before=$('.progressline span:last-child').textContent;click($('#card [data-say]'));if($('.progressline span:last-child').textContent!==before)errors.push('listen button inside flashcard advanced the card');
console.log('audio checks:',errors.length?errors:'all passed');
process.exit(errors.length?1:0);},800);
