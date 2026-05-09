const ABA_USERS = "Usuarios";

function doGet(e){
  criarAbaUsuarios();
  return resposta({success:true, message:"Freitz Bank Login API online."});
}

function doPost(e){
  criarAbaUsuarios();
  const data = JSON.parse(e.postData.contents || "{}");
  if(data.action === "register") return registrarUsuario(data);
  if(data.action === "login") return loginUsuario(data);
  if(data.action === "saveExecUrl") return salvarExecUrl(data);
  return resposta({success:false, message:"Ação inválida."});
}

function criarAbaUsuarios(){
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let sh = ss.getSheetByName(ABA_USERS);
  if(!sh){
    sh = ss.insertSheet(ABA_USERS);
    sh.appendRow(["userId","nome","usuario","email","senhaHash","telefone","cidade","execUrl","status","criadoEm","atualizadoEm"]);
  }
}

function registrarUsuario(data){
  const sh = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(ABA_USERS);
  const rows = sh.getDataRange().getValues();
  const usuario = limparUsuario(data.usuario);
  const email = usuario + "@bank.com";
  if(!usuario || !data.nome || !data.senhaHash || !data.execUrl) return resposta({success:false, message:"Dados incompletos."});
  for(let i=1;i<rows.length;i++){
    if(String(rows[i][2]).toLowerCase() === usuario || String(rows[i][3]).toLowerCase() === email){
      return resposta({success:false, message:"Esse usuário já existe."});
    }
  }
  const userId = "FB" + Date.now() + Math.floor(Math.random()*999);
  const now = new Date();
  sh.appendRow([userId, data.nome, usuario, email, data.senhaHash, data.telefone || "", data.cidade || "", data.execUrl, "ativo", now, now]);
  return resposta({success:true, message:"Conta criada.", user:publicUser({userId,nome:data.nome,usuario,email,telefone:data.telefone,cidade:data.cidade,execUrl:data.execUrl})});
}

function loginUsuario(data){
  const sh = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(ABA_USERS);
  const rows = sh.getDataRange().getValues();
  const login = String(data.login || "").toLowerCase().trim();
  for(let i=1;i<rows.length;i++){
    const ativo = rows[i][8] === "ativo";
    const userOk = String(rows[i][2]).toLowerCase() === login || String(rows[i][3]).toLowerCase() === login;
    const passOk = String(rows[i][4]) === String(data.senhaHash || "");
    if(ativo && userOk && passOk){
      return resposta({success:true, message:"Login aprovado.", user: publicUser({userId:rows[i][0],nome:rows[i][1],usuario:rows[i][2],email:rows[i][3],telefone:rows[i][5],cidade:rows[i][6],execUrl:rows[i][7]})});
    }
  }
  return resposta({success:false, message:"Usuário ou senha incorretos."});
}

function salvarExecUrl(data){
  const sh = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(ABA_USERS);
  const rows = sh.getDataRange().getValues();
  for(let i=1;i<rows.length;i++){
    if(String(rows[i][0]) === String(data.userId)){
      sh.getRange(i+1,8).setValue(data.execUrl || "");
      sh.getRange(i+1,11).setValue(new Date());
      return resposta({success:true, message:"Exec URL atualizado."});
    }
  }
  return resposta({success:false, message:"Usuário não encontrado."});
}

function publicUser(u){ return {userId:u.userId,nome:u.nome,usuario:u.usuario,email:u.email,telefone:u.telefone||"",cidade:u.cidade||"",execUrl:u.execUrl||""}; }
function limparUsuario(v){ return String(v||"").toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-z0-9._-]/g,'').replace(/^[._-]+|[._-]+$/g,''); }
function resposta(obj){ return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON); }
