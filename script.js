const MAIN_API_URL = "https://script.google.com/macros/s/AKfycbxY3B0lO9VD2cgIGPCQJbLloRvEGhXhDDOJ5gMKqsRNN_wyHAu8WDp5maVV1aFNLyak9g/exec";
const AUTH_KEY = "freitzBankUser";
let currentStep = 0;
let execOk = false;

const $ = id => document.getElementById(id);

const notifyIcons = { success:"fa-circle-check", danger:"fa-triangle-exclamation", warning:"fa-bell", info:"fa-circle-info" };

const audioCtx = { ctx:null };
function beep(type="info"){
  try{
    audioCtx.ctx = audioCtx.ctx || new (window.AudioContext || window.webkitAudioContext)();
    const ctx = audioCtx.ctx;
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    const freq = type === "success" ? 760 : type === "danger" ? 180 : type === "warning" ? 420 : 560;
    o.type = "sine"; o.frequency.value = freq;
    g.gain.setValueAtTime(.001, ctx.currentTime);
    g.gain.exponentialRampToValueAtTime(.08, ctx.currentTime + .02);
    g.gain.exponentialRampToValueAtTime(.001, ctx.currentTime + .18);
    o.connect(g); g.connect(ctx.destination); o.start(); o.stop(ctx.currentTime + .2);
  }catch(e){}
}

function notify({tipo="info", titulo="Freitz Bank", texto=""}){
  beep(tipo);
  const area = $("notifyArea");
  const div = document.createElement("div");
  div.className = `notify ${tipo}`;
  div.innerHTML = `<div class="notify-icon"><i class="fa-solid ${notifyIcons[tipo] || notifyIcons.info}"></i></div><div><strong>${titulo}</strong><p>${texto}</p></div>`;
  area.appendChild(div);
  setTimeout(()=>{div.classList.add("hide"); setTimeout(()=>div.remove(),320);},4200);
}

function setBusy(btn, busy, text){
  if(!btn) return;
  if(busy){ btn.dataset.old = btn.innerHTML; btn.disabled = true; btn.innerHTML = `<i class="fa-solid fa-spinner fa-spin"></i> ${text}`; }
  else{ btn.disabled = false; if(btn.dataset.old) btn.innerHTML = btn.dataset.old; }
}

document.addEventListener("DOMContentLoaded", () => {
  localStorage.setItem("freitzMainApiUrl", MAIN_API_URL);
  setupTabs(); setupWizard(); setupPreview(); setupLogin(); setupCopy(); setupExecTest(); setupInputSounds();
  const saved = localStorage.getItem(AUTH_KEY);
  if (saved) { try { const u=JSON.parse(saved); if(u?.execUrl) location.href='painel.html'; } catch(e){} }
});

function setupInputSounds(){
  document.querySelectorAll("input,button").forEach(el=>{
    el.addEventListener("focus",()=>beep("info"));
    if(el.tagName === "BUTTON") el.addEventListener("click",()=>beep("info"));
  });
}
function setupTabs(){ $("tabLogin").onclick=()=>showTab('login'); $("tabCadastro").onclick=()=>showTab('cadastro'); }
function showTab(tab){
  $("tabLogin").classList.toggle('active',tab==='login');
  $("tabCadastro").classList.toggle('active',tab==='cadastro');
  $("loginForm").classList.toggle('active',tab==='login');
  $("cadastroForm").classList.toggle('active',tab==='cadastro');
  notify({tipo:"info", titulo: tab==='login'?"Tela de login":"Cadastro guiado", texto: tab==='login'?"Entre com seu acesso Freitz Bank.":"Siga os passos para liberar sua conta privada."});
}
function setupWizard(){
  $("prevStep").onclick=()=>{ if(currentStep>0){currentStep--; renderStep(); notify({tipo:"info", titulo:"Etapa anterior", texto:"Você voltou um passo no cadastro."});} };
  $("nextStep").onclick=()=>{ if(!validStep())return; currentStep++; renderStep(); notify({tipo:"success", titulo:"Etapa concluída", texto:"Próximo passo liberado."}); };
  renderStep(); $("cadastroForm").onsubmit=finishRegister;
}
function renderStep(){
  document.querySelectorAll('.wizard-step').forEach((s,i)=>s.classList.toggle('active',i===currentStep));
  document.querySelectorAll('.step-dot').forEach((s,i)=>s.classList.toggle('active',i<=currentStep));
  $("prevStep").style.visibility=currentStep===0?'hidden':'visible';
  $("nextStep").classList.toggle('hide',currentStep===4);
  $("finishCadastro").classList.toggle('hide',currentStep!==4);
}
function cleanUser(v){ return String(v||'').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-z0-9._-]/g,'').replace(/^[._-]+|[._-]+$/g,''); }
function setupPreview(){ $("cadUsuario").addEventListener('input',()=>{ const u=cleanUser($("cadUsuario").value); $("cadUsuario").value=u; $("emailPreview").textContent=(u||'usuario')+'@bank.com'; }); }
function validStep(){
  if(currentStep===0 && (!$("cadNome").value.trim() || !$("cadCidade").value.trim())) return notify({tipo:'warning',titulo:'Campos incompletos',texto:'Preencha nome e cidade para continuar.'}),false;
  if(currentStep===1 && !cleanUser($("cadUsuario").value)) return notify({tipo:'warning',titulo:'Usuário inválido',texto:'Crie um usuário válido para gerar seu @bank.com.'}),false;
  if(currentStep===2){ if($("cadSenha").value.length<6) return notify({tipo:'warning',titulo:'Senha curta',texto:'A senha precisa ter pelo menos 6 caracteres.'}),false; if($("cadSenha").value!==$("cadSenha2").value) return notify({tipo:'danger',titulo:'Senhas diferentes',texto:'As senhas não conferem.'}),false; }
  if(currentStep===3 && !$("cadTelefone").value.trim()) return notify({tipo:'warning',titulo:'Telefone obrigatório',texto:'Informe seu telefone para continuar.'}),false;
  return true;
}
async function sha256(text){ const buf=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(text)); return [...new Uint8Array(buf)].map(b=>b.toString(16).padStart(2,'0')).join(''); }
function setupCopy(){ $("copyPrivateScript").onclick=async()=>{ try{ const r=await fetch('apps-script-painel.js'); const code=await r.text(); await navigator.clipboard.writeText(code); notify({tipo:'success',titulo:'Código copiado',texto:'Cole esse código no Apps Script da planilha privada do usuário.'}); }catch(e){ notify({tipo:'warning',titulo:'Copie manualmente',texto:'Abra pelo Live Server/hospedagem. O arquivo apps-script-painel.js está na pasta.'}); } }; }
function setupExecTest(){ $("testExecBtn").onclick=async()=>{
  const btn=$("testExecBtn"), status=$("execStatus"), url=$("cadExecUrl").value.trim();
  execOk=false; status.className="exec-status"; status.innerHTML='<i class="fa-solid fa-spinner fa-spin"></i> Testando conexão privada...';
  if(!url.includes('/exec')){ status.className="exec-status error"; status.innerHTML='<i class="fa-solid fa-triangle-exclamation"></i> Cole um link que termine com /exec.'; notify({tipo:'warning',titulo:'Link inválido',texto:'O link precisa ser o /exec da implantação do Apps Script.'}); return; }
  setBusy(btn,true,"Verificando...");
  try{ const r=await fetch(`${url}?action=ping`); const j=await r.json(); if(j.success){ execOk=true; status.className="exec-status success"; status.innerHTML='<i class="fa-solid fa-circle-check"></i> Conectado! Sua planilha privada está pronta.'; notify({tipo:'success',titulo:'Apps Script conectado',texto:'A planilha privada respondeu corretamente.'}); miniConfetti(); } else throw new Error(); }
  catch(e){ status.className="exec-status error"; status.innerHTML='<i class="fa-solid fa-circle-xmark"></i> Falhou. Confira implantação: App da Web, executar como Eu e acesso Qualquer pessoa.'; notify({tipo:'danger',titulo:'Conexão recusada',texto:'Não consegui conectar no /exec privado. Revise a implantação.'}); }
  finally{ setBusy(btn,false); }
}; }
async function finishRegister(e){
  e.preventDefault();
  if(!execOk) return notify({tipo:'warning',titulo:'Teste obrigatório',texto:'Teste o Apps Script privado antes de criar a conta.'});
  if(!MAIN_API_URL.includes('/exec')) return notify({tipo:'danger',titulo:'API principal ausente',texto:'Configure o MAIN_API_URL no login.js com o /exec principal.'});
  const btn=$("finishCadastro"); setBusy(btn,true,"Criando conta...");
  const usuario=cleanUser($("cadUsuario").value);
  const payload={action:'register',nome:$("cadNome").value.trim(),usuario,email:usuario+'@bank.com',senhaHash:await sha256($("cadSenha").value),telefone:$("cadTelefone").value.trim(),cidade:$("cadCidade").value.trim(),execUrl:$("cadExecUrl").value.trim()};
  try{
    notify({tipo:'info',titulo:'Criando conta',texto:'Salvando cadastro e vinculando sua planilha privada...'});
    const r=await fetch(MAIN_API_URL,{method:'POST',body:JSON.stringify(payload)}); const j=await r.json();
    if(!j.success){ setBusy(btn,false); return notify({tipo:'danger',titulo:'Erro ao cadastrar',texto:j.message||'Não foi possível criar sua conta.'}); }
    localStorage.setItem(AUTH_KEY,JSON.stringify(j.user));
    showSuccess();
  }catch(err){ setBusy(btn,false); notify({tipo:'danger',titulo:'Erro de conexão',texto:'Não consegui conectar no Apps Script principal.'}); }
}
function setupLogin(){ $("loginForm").onsubmit=async(e)=>{
  e.preventDefault();
  if(!MAIN_API_URL.includes('/exec')) return notify({tipo:'danger',titulo:'API principal ausente',texto:'Configure o MAIN_API_URL no login.js com o /exec principal.'});
  const btn=$("btnLogin"); setBusy(btn,true,"Entrando...");
  try{
    notify({tipo:'info',titulo:'Verificando login',texto:'Conferindo suas credenciais com segurança...'});
    const login=$("loginEmail").value.trim(); const senhaHash=await sha256($("loginSenha").value);
    const r=await fetch(MAIN_API_URL,{method:'POST',body:JSON.stringify({action:'login',login,senhaHash})}); const j=await r.json();
    if(!j.success){ setBusy(btn,false); return notify({tipo:'danger',titulo:'Login não autorizado',texto:j.message||'Usuário ou senha inválidos.'}); }
    const store=$("lembrarAcesso").checked?localStorage:sessionStorage; store.setItem(AUTH_KEY,JSON.stringify(j.user));
    notify({tipo:'success',titulo:'Login aprovado',texto:'Abrindo seu painel financeiro...'}); miniConfetti();
    setTimeout(()=>location.href='painel.html',1300);
  }catch(err){ setBusy(btn,false); notify({tipo:'danger',titulo:'Falha de conexão',texto:'Erro ao conectar no servidor principal.'}); }
}; }
function showSuccess(){
  $("authBox").style.display="none";
  $("successScreen").classList.add("show");
  notify({tipo:'success',titulo:'Conta criada!',texto:'Parabéns! Sua conta foi criada e o painel será aberto automaticamente.'});
  bigConfetti();
  setTimeout(()=>location.href='painel.html',5200);
}
function confetti(amount=80, power=1){
  const canvas=$("confettiCanvas"), ctx=canvas.getContext('2d');
  canvas.width=innerWidth; canvas.height=innerHeight;
  const pieces=Array.from({length:amount},()=>({x:innerWidth/2,y:innerHeight*.35,r:Math.random()*6+3,vx:(Math.random()-.5)*10*power,vy:(Math.random()*-8-4)*power,g:.22+Math.random()*.12,a:Math.random()*Math.PI,c:["#0b63ff","#00d4ff","#14d99b","#ffffff","#ffd43b"][Math.floor(Math.random()*5)]}));
  let frame=0; function draw(){ ctx.clearRect(0,0,canvas.width,canvas.height); pieces.forEach(p=>{p.x+=p.vx;p.y+=p.vy;p.vy+=p.g;p.a+=.12;ctx.save();ctx.translate(p.x,p.y);ctx.rotate(p.a);ctx.fillStyle=p.c;ctx.fillRect(-p.r/2,-p.r/2,p.r,p.r*1.6);ctx.restore();}); if(frame++<150) requestAnimationFrame(draw); else ctx.clearRect(0,0,canvas.width,canvas.height); } draw();
}
function miniConfetti(){ confetti(35,.65); beep('success'); }
function bigConfetti(){ confetti(120,1.05); setTimeout(()=>confetti(100,.9),700); beep('success'); }
