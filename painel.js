
/* Sessão privada Freitz Bank - cada usuário usa o próprio /exec */
const FREITZ_AUTH_KEY = "freitzBankUser";
const FREITZ_MAIN_API_URL = localStorage.getItem("freitzMainApiUrl") || "https://script.google.com/macros/s/AKfycbxY3B0lO9VD2cgIGPCQJbLloRvEGhXhDDOJ5gMKqsRNN_wyHAu8WDp5maVV1aFNLyak9g/exec";
const usuarioLogado = JSON.parse(localStorage.getItem(FREITZ_AUTH_KEY) || sessionStorage.getItem(FREITZ_AUTH_KEY) || "null");
const API_URL = usuarioLogado?.execUrl || "";

function bloquearPainelSemVinculo() {
  if (usuarioLogado && API_URL) return false;
  document.body.innerHTML = `
    <div class="private-lock-screen">
      <div class="private-lock-card">
        <i class="fa-solid fa-lock"></i>
        <h1>Painel bloqueado</h1>
        <p>Para proteger seus dados, o painel só abre depois do login e depois que sua conta tiver um Apps Script privado vinculado.</p>
        <a href="login.html"><i class="fa-solid fa-arrow-left"></i> Ir para o login</a>
      </div>
    </div>`;
  return true;
}

if (bloquearPainelSemVinculo()) {
  throw new Error("Sessão privada não encontrada ou Apps Script não vinculado.");
}
/* Freitz Bank - Controle de Gastos */
/* Desenvolvido por devfreitz */

let dadosPainel = null;
let jaMostrouAvisosIniciais = false;
let sistemaOcupado = false;

const frasesLoading = [
  "Bem-vindo ao seu controle financeiro.",
  "Organize hoje para respirar melhor amanhã.",
  "Pequenos gastos também merecem atenção.",
  "Controle, clareza e tranquilidade financeira.",
  "Seu dinheiro precisa trabalhar a seu favor."
];

document.addEventListener("DOMContentLoaded", () => {
  configurarSessaoPrivada();
  iniciarLoading();
  iniciarPainel();
  configurarMenu();
  configurarFormularios();
  configurarGastoRapido();
  configurarPreviewLogo();
  configurarTutorialFotoPerfil();
  travarCliquesRapidosGlobais();
});


function configurarSessaoPrivada() {
  const logoutBtn = document.getElementById("logoutBtn");
  if (logoutBtn) {
    logoutBtn.addEventListener("click", () => {
      localStorage.removeItem(FREITZ_AUTH_KEY);
      sessionStorage.removeItem(FREITZ_AUTH_KEY);
      window.location.href = "index.html";
    });
  }

  const execInput = document.getElementById("configExecUrl");
  const saveExecBtn = document.getElementById("btnSalvarExecUrl");
  if (execInput) execInput.value = API_URL;
  if (saveExecBtn) {
    saveExecBtn.addEventListener("click", async () => {
      const novoExec = (execInput.value || "").trim();
      if (!novoExec.includes("/exec")) {
        criarNotificacao({ tipo:"warning", titulo:"Link inválido", texto:"Cole o link final /exec do Web App." });
        return;
      }
      try {
        const teste = await fetch(`${novoExec}?action=ping`);
        const json = await teste.json();
        if (!json.success) throw new Error("ping inválido");
        usuarioLogado.execUrl = novoExec;
        localStorage.setItem(FREITZ_AUTH_KEY, JSON.stringify(usuarioLogado));
        if (FREITZ_MAIN_API_URL && !FREITZ_MAIN_API_URL.includes("COLE_AQUI")) {
          await fetch(FREITZ_MAIN_API_URL, { method:"POST", body: JSON.stringify({ action:"saveExecUrl", userId: usuarioLogado.userId, execUrl: novoExec }) });
        }
        criarNotificacao({ tipo:"success", titulo:"Vínculo atualizado", texto:"Seu painel agora usará o novo Apps Script privado." });
        setTimeout(()=>location.reload(), 1000);
      } catch (e) {
        criarNotificacao({ tipo:"danger", titulo:"Não conectou", texto:"Confira se o Apps Script foi publicado como Web App com acesso para qualquer pessoa." });
      }
    });
  }
}

function avaliarConfiguracoesObrigatorias() {
  if (!dadosPainel || !dadosPainel.pessoa) return;

  const p = dadosPainel.pessoa;
  const pendencias = [];

  if (!p.nome) pendencias.push("nome");
  if (!p.cidade) pendencias.push("cidade");
  if (!p.email) pendencias.push("email");
  if (!p.telefone) pendencias.push("telefone");
  if (!p.foto) pendencias.push("foto de perfil");
  if (!Number(p.renda)) pendencias.push("renda mensal");
  if (!Number(p.limite)) pendencias.push("limite mensal");

  if (!pendencias.length) return;

  tocarSom("soundAlert");
  criarNotificacao({
    tipo: "warning",
    titulo: "Complete suas configurações",
    texto: `Falta preencher: ${pendencias.join(", ")}. Clique para corrigir agora.`,
    acaoTexto: "Abrir configurações",
    acao: () => abrirPagina("config")
  });

  criarAlertaFixo({
    tipo: "warning",
    mensagem: `Complete seu perfil financeiro: ${pendencias.join(", ")}.`,
    botao: "Corrigir",
    pagina: "config"
  });
}

function configurarTutorialFotoPerfil() {
  const btn = document.getElementById("btnTutorialFoto");
  const modal = document.getElementById("fotoTutorialModal");
  const fechar = document.getElementById("closeFotoTutorial");

  if (!btn || !modal) return;

  btn.addEventListener("click", () => {
    modal.classList.add("show");
    tocarSom("soundSuccess");
  });

  if (fechar) {
    fechar.addEventListener("click", () => {
      modal.classList.remove("show");
      tocarSom("soundSuccess");
    });
  }

  modal.addEventListener("click", (event) => {
    if (event.target === modal) modal.classList.remove("show");
  });
}

/* LOADING */

function iniciarLoading() {
  const texto = document.getElementById("loadingPhrase");
  let i = 0;

  setInterval(() => {
    i = (i + 1) % frasesLoading.length;
    texto.style.opacity = 0;

    setTimeout(() => {
      texto.textContent = frasesLoading[i];
      texto.style.opacity = 1;
    }, 300);
  }, 2300);

  setTimeout(() => {
    document.getElementById("loadingScreen").classList.add("hide");
  }, 3600);
}

/* INICIAR */

async function iniciarPainel() {
  definirDataAtual();
  preencherDataAutomatica();
  await carregarDashboard();
  setTimeout(avaliarConfiguracoesObrigatorias, 900);
}

/* MENU */

function configurarMenu() {
  document.querySelectorAll(".menu-btn").forEach(botao => {
    botao.addEventListener("click", () => {
      if (sistemaOcupado) return;

      abrirPagina(botao.dataset.page);
      tocarSom("soundSuccess");
    });
  });

  document.getElementById("refreshBtn").addEventListener("click", async () => {
    if (sistemaOcupado) return;

    await executarComBotao(
      document.getElementById("refreshBtn"),
      "Atualizando...",
      async () => {
        criarNotificacao({
          tipo: "info",
          titulo: "Atualizando",
          texto: "Buscando os dados mais recentes..."
        });

        await carregarDashboard(false);
      }
    );
  });
}

/* FORMULÁRIOS */

function configurarFormularios() {
  document.getElementById("gastoForm").addEventListener("submit", salvarGasto);
  document.getElementById("contaForm").addEventListener("submit", salvarConta);
  document.getElementById("fixaForm").addEventListener("submit", salvarContaFixa);
  document.getElementById("faturaForm").addEventListener("submit", salvarFatura);
  document.getElementById("configForm").addEventListener("submit", salvarConfig);

  document.getElementById("clearAllBtn").addEventListener("click", limparTudo);
  document.getElementById("btnFinalizarMes").addEventListener("click", finalizarMes);
}

/* BLOQUEIO CONTRA FLOOD */

function travarCliquesRapidosGlobais() {
  document.querySelectorAll(".action-lock").forEach(botao => {
    botao.addEventListener("click", () => {
      if (botao.disabled) return false;
    });
  });
}

async function executarComBotao(botao, textoCarregando, callback) {
  if (sistemaOcupado || botao.disabled) return;

  const htmlOriginal = botao.innerHTML;

  sistemaOcupado = true;
  botao.disabled = true;
  botao.innerHTML = `<i class="fa-solid fa-spinner fa-spin"></i> ${textoCarregando}`;

  try {
    await callback();
  } finally {
    botao.disabled = false;
    botao.innerHTML = htmlOriginal;
    sistemaOcupado = false;
  }
}

/* GASTO RÁPIDO */

function configurarGastoRapido() {
  document.querySelectorAll(".quick-category").forEach(botao => {
    botao.addEventListener("click", () => {
      if (sistemaOcupado) return;

      document.getElementById("gastoCategoria").value = botao.dataset.cat;

      criarNotificacao({
        tipo: "success",
        titulo: "Categoria selecionada",
        texto: `${botao.dataset.cat} foi aplicada ao registro.`
      });

      tocarSom("soundSuccess");
    });
  });
}

/* LOGO */

function configurarPreviewLogo() {
  const input = document.getElementById("configFoto");
  const preview = document.getElementById("configPhotoPreview");

  input.addEventListener("input", () => {
    const url = converterLinkImagem(input.value.trim());
    preview.src = url || "https://i.imgur.com/6VBx3io.png";
  });

  preview.onerror = () => {
    preview.src = "https://i.imgur.com/6VBx3io.png";
  };
}

/* CARREGAR DADOS */

async function carregarDashboard(mostrarAvisos = true) {
  try {
    const resposta = await fetch(`${API_URL}?action=dashboard`);
    const data = await resposta.json();

    if (!data.success) {
      criarNotificacao({
        tipo: "danger",
        titulo: "Erro ao carregar",
        texto: data.message || "Não foi possível carregar os dados."
      });

      tocarSom("soundAlert");
      return;
    }

    dadosPainel = data;

    preencherPerfil(data.pessoa);
    preencherResumo(data.resumo);
    preencherConfig(data.pessoa);
    preencherHistorico(data.gastos, data.faturas);
    preencherFaturasDevendo(data.faturas);
    preencherPendentes(data.gastos, data.faturas);
    preencherPagos(data.gastos, data.faturas);
    preencherProximos(data.gastos, data.faturas);
    preencherContasFixas(data.contasFixas || []);
    preencherFechamentoMes(data.gastos, data.faturas, data.contasFixas || []);
    preencherMesesFinalizados(data.mesesFinalizados || []);

    montarAlertasFixos(data.resumo, data.gastos, data.faturas);
    aplicarTema(data.pessoa.tema);
    verificarLimite(data.resumo);

    if (mostrarAvisos && !jaMostrouAvisosIniciais) {
      verificarNotificacoesAutomaticas(data.resumo, data.gastos, data.faturas);
      jaMostrouAvisosIniciais = true;
    }

  } catch (erro) {
    console.error(erro);

    criarNotificacao({
      tipo: "danger",
      titulo: "Falha na conexão",
      texto: "Não consegui carregar seus dados."
    });

    tocarSom("soundAlert");
  }
}

/* PERFIL */

function preencherPerfil(pessoa) {
  const logo = converterLinkImagem(pessoa.foto || "");
  const nomeSessao = usuarioLogado?.nome || usuarioLogado?.usuario || "Usuário";

  document.getElementById("profileName").textContent = pessoa.nome || nomeSessao;
  document.getElementById("profileCity").textContent = pessoa.cidade || usuarioLogado?.cidade || "Controle financeiro";

  const profileLogo = document.getElementById("profileLogo");
  const loadingLogo = document.getElementById("loadingLogo");
  const defaultLogo = "logo-freitz-bank.png";

  profileLogo.src = logo || defaultLogo;
  loadingLogo.src = logo || defaultLogo;

  profileLogo.onerror = () => {
    profileLogo.src = defaultLogo;
  };

  loadingLogo.onerror = () => {
    loadingLogo.src = defaultLogo;
  };
}

/* RESUMO */

function preencherResumo(resumo) {
  document.getElementById("rendaMensal").textContent = formatarMoeda(resumo.renda);
  document.getElementById("totalGastos").textContent = formatarMoeda(resumo.gastos);
  document.getElementById("saldoPrevisto").textContent = formatarMoeda(resumo.saldo);
  document.getElementById("limiteMensal").textContent = formatarMoeda(resumo.limite);

  document.getElementById("totalRegistros").textContent = resumo.totalRegistros || 0;
  document.getElementById("contasPendentes").textContent = resumo.contasPendentes || 0;
  document.getElementById("contasVencidas").textContent = resumo.contasVencidas || 0;
  document.getElementById("faturasPendentes").textContent = resumo.faturasPendentes || 0;

  document.getElementById("gastosPix").textContent = formatarMoeda(resumo.gastosPix);
  document.getElementById("gastosDinheiro").textContent = formatarMoeda(resumo.gastosDinheiro);
  document.getElementById("gastosDebito").textContent = formatarMoeda(resumo.gastosDebito);
  document.getElementById("gastosCredito").textContent = formatarMoeda(resumo.gastosCredito);

  const percentual = Math.round(resumo.percentualLimite || 0);

  document.getElementById("limitBar").style.width = Math.min(percentual, 100) + "%";
  document.getElementById("limitText").textContent = `${percentual}% do limite usado`;
}

/* CONFIG */

function preencherConfig(pessoa) {
  const logo = converterLinkImagem(pessoa.foto || "");

  document.getElementById("configNome").value = pessoa.nome || usuarioLogado?.nome || "";
  document.getElementById("configFoto").value = pessoa.foto || "";
  document.getElementById("configEmail").value = pessoa.email || usuarioLogado?.email || "";
  document.getElementById("configTelefone").value = pessoa.telefone || usuarioLogado?.telefone || "";
  document.getElementById("configCidade").value = pessoa.cidade || usuarioLogado?.cidade || "";
  document.getElementById("configTema").value = pessoa.tema || "azul";
  document.getElementById("configRenda").value = pessoa.renda || "";
  document.getElementById("configLimite").value = pessoa.limite || "";

  document.getElementById("configPhotoPreview").src =
    logo || "logo-freitz-bank.png";
}

/* ALERTAS FIXOS */

function montarAlertasFixos(resumo, gastos, faturas) {
  const alertsBox = document.getElementById("alertsBox");
  alertsBox.innerHTML = "";

  const proximasContas = filtrarProximos(gastos, "conta");
  const proximasFaturas = filtrarProximos(faturas, "fatura");

  if (resumo.contasVencidas > 0) {
    criarAlertaFixo({
      tipo: "danger",
      mensagem: `Você tem ${resumo.contasVencidas} conta(s) vencida(s).`,
      botao: "Ver",
      pagina: "historicoPendente"
    });
  }

  if (resumo.faturasVencidas > 0) {
    criarAlertaFixo({
      tipo: "danger",
      mensagem: `Você tem ${resumo.faturasVencidas} fatura(s) vencida(s).`,
      botao: "Ver",
      pagina: "faturasDevendo"
    });
  }

  if (proximasContas.length > 0) {
    criarAlertaFixo({
      tipo: "warning",
      mensagem: `${proximasContas.length} conta(s) vencem em até 3 dias.`,
      botao: "Ver",
      pagina: "historicoPendente"
    });
  }

  if (proximasFaturas.length > 0) {
    criarAlertaFixo({
      tipo: "warning",
      mensagem: `${proximasFaturas.length} fatura(s) vencem em até 3 dias.`,
      botao: "Ver",
      pagina: "faturasDevendo"
    });
  }

  if (resumo.limite > 0 && resumo.percentualLimite >= 100) {
    criarAlertaFixo({
      tipo: "danger",
      mensagem: "Você ultrapassou o limite mensal de gastos.",
      botao: "Ver",
      pagina: "historicoPendente"
    });
  }

  if (resumo.limite > 0 && resumo.percentualLimite >= 80 && resumo.percentualLimite < 100) {
    criarAlertaFixo({
      tipo: "warning",
      mensagem: "Você já usou mais de 80% do limite mensal.",
      botao: "Ver",
      pagina: "historicoPendente"
    });
  }

  if (
    resumo.contasVencidas <= 0 &&
    resumo.faturasVencidas <= 0 &&
    proximasContas.length === 0 &&
    proximasFaturas.length === 0 &&
    resumo.percentualLimite < 80
  ) {
    criarAlertaFixo({
      tipo: "success-clean",
      mensagem: "Tudo certo: sem contas vencidas, sem faturas vencidas e limite sob controle.",
      botao: "OK",
      pagina: "dashboard"
    });
  }
}

function criarAlertaFixo({ tipo, mensagem, botao, pagina }) {
  const div = document.createElement("div");
  div.className = `alert-item alert-${tipo}`;

  div.innerHTML = `
    <div class="alert-item-content">
      <span class="alert-item-message">${mensagem}</span>
      <button class="alert-mini-btn" type="button">${botao}</button>
    </div>
  `;

  div.querySelector("button").addEventListener("click", () => {
    abrirPagina(pagina);
    tocarSom("soundSuccess");
  });

  document.getElementById("alertsBox").appendChild(div);
}

/* NOTIFICAÇÕES AUTOMÁTICAS */

function verificarNotificacoesAutomaticas(resumo, gastos, faturas) {
  const proximasContas = filtrarProximos(gastos, "conta");
  const proximasFaturas = filtrarProximos(faturas, "fatura");

  if (resumo.contasVencidas > 0) {
    tocarSom("soundBill");

    criarNotificacao({
      tipo: "danger",
      titulo: "Conta vencida",
      texto: `Você possui ${resumo.contasVencidas} conta(s) vencida(s).`,
      acaoTexto: "Ver contas",
      acao: () => abrirPagina("historicoPendente")
    });
  }

  if (resumo.faturasVencidas > 0) {
    tocarSom("soundBill");

    criarNotificacao({
      tipo: "danger",
      titulo: "Fatura vencida",
      texto: `Você possui ${resumo.faturasVencidas} fatura(s) vencida(s).`,
      acaoTexto: "Ver faturas",
      acao: () => abrirPagina("faturasDevendo")
    });
  }

  if (proximasContas.length > 0) {
    tocarSom("soundAlert");

    criarNotificacao({
      tipo: "warning",
      titulo: "Conta chegando",
      texto: `${proximasContas.length} conta(s) vencem em até 3 dias.`,
      acaoTexto: "Ver contas",
      acao: () => abrirPagina("historicoPendente")
    });
  }

  if (proximasFaturas.length > 0) {
    tocarSom("soundAlert");

    criarNotificacao({
      tipo: "warning",
      titulo: "Fatura chegando",
      texto: `${proximasFaturas.length} fatura(s) vencem em até 3 dias.`,
      acaoTexto: "Ver faturas",
      acao: () => abrirPagina("faturasDevendo")
    });
  }

  if (resumo.limite > 0 && resumo.percentualLimite >= 100) {
    tocarSom("soundLimit");

    criarNotificacao({
      tipo: "danger",
      titulo: "Limite ultrapassado",
      texto: "Você passou do limite mensal configurado.",
      acaoTexto: "Ver gastos",
      acao: () => abrirPagina("historicoPendente")
    });
  }
}

/* NOTIFICAÇÃO FLUTUANTE */

function criarNotificacao({ tipo = "info", titulo = "", texto = "", acaoTexto = null, acao = null }) {
  const area = document.getElementById("notifyArea");
  const notify = document.createElement("div");

  notify.className = `system-notify notify-${tipo}`;

  let icone = "fa-circle-info";
  if (tipo === "danger") icone = "fa-triangle-exclamation";
  if (tipo === "warning") icone = "fa-bell";
  if (tipo === "success") icone = "fa-circle-check";

  notify.innerHTML = `
    <div class="notify-icon">
      <i class="fa-solid ${icone}"></i>
    </div>

    <div>
      <strong>${titulo}</strong>
      <p>${texto}</p>

      ${
        acaoTexto
          ? `<div class="notify-actions">
              <button class="notify-action-btn" type="button">${acaoTexto}</button>
            </div>`
          : ""
      }
    </div>
  `;

  area.appendChild(notify);

  if (acaoTexto && acao) {
    notify.querySelector(".notify-action-btn").addEventListener("click", () => {
      acao();
      notify.remove();
    });
  }

  setTimeout(() => {
    notify.classList.add("hide");
    setTimeout(() => notify.remove(), 350);
  }, 6000);
}

/* LIMITE */

function verificarLimite(resumo) {
  const box = document.getElementById("limitDangerBox");

  if (resumo.limite > 0 && resumo.percentualLimite >= 100) {
    box.classList.add("show");
  } else {
    box.classList.remove("show");
  }
}

/* SALVAR GASTO */

async function salvarGasto(e) {
  e.preventDefault();

  const botao = document.getElementById("btnSalvarGasto");

  const payload = {
    action: "addGasto",
    categoria: pegarValor("gastoCategoria"),
    descricao: pegarValor("gastoDescricao"),
    formaPagamento: pegarValor("gastoForma"),
    valor: pegarValor("gastoValor"),
    dataCompra: pegarValor("gastoData"),
    observacao: pegarValor("gastoObs"),
    classificacao: "diario"
  };

  if (!validarCampos(payload.categoria, payload.descricao, payload.formaPagamento, payload.valor, payload.dataCompra)) {
    tocarSom("soundAlert");
    criarNotificacao({
      tipo: "warning",
      titulo: "Campos incompletos",
      texto: "Preencha os dados obrigatórios do gasto."
    });
    return;
  }

  await executarComBotao(botao, "Registrando...", async () => {
    tocarSom("soundSave");

    criarNotificacao({
      tipo: "info",
      titulo: "Aguarde",
      texto: "Registrando gasto diário..."
    });

    await enviarDados(payload);

    document.getElementById("gastoForm").reset();
    preencherDataAutomatica();
    await carregarDashboard(false);

    tocarSom("soundSuccess");

    criarNotificacao({
      tipo: "success",
      titulo: "Gasto registrado",
      texto: "O gasto foi salvo com sucesso."
    });

    abrirPagina("dashboard");
  });
}

/* SALVAR CONTA */

async function salvarConta(e) {
  e.preventDefault();

  const botao = document.getElementById("btnSalvarConta");

  const payload = {
    action: "addConta",
    categoria: pegarValor("contaCategoria"),
    descricao: pegarValor("contaDescricao"),
    formaPagamento: pegarValor("contaForma"),
    valor: pegarValor("contaValor"),
    vencimento: pegarValor("contaVencimento"),
    observacao: pegarValor("contaObs"),
    classificacao: "mensal"
  };

  if (!validarCampos(payload.categoria, payload.descricao, payload.valor, payload.vencimento)) {
    tocarSom("soundAlert");
    criarNotificacao({
      tipo: "warning",
      titulo: "Campos incompletos",
      texto: "Preencha os dados obrigatórios da conta."
    });
    return;
  }

  await executarComBotao(botao, "Registrando...", async () => {
    tocarSom("soundSave");

    criarNotificacao({
      tipo: "info",
      titulo: "Aguarde",
      texto: "Registrando conta..."
    });

    await enviarDados(payload);

    document.getElementById("contaForm").reset();
    await carregarDashboard(false);

    tocarSom("soundSuccess");

    criarNotificacao({
      tipo: "success",
      titulo: "Conta registrada",
      texto: "A conta foi salva com sucesso."
    });

    abrirPagina("historicoPendente");
  });
}

/* SALVAR CONTA FIXA */

async function salvarContaFixa(e) {
  e.preventDefault();

  const botao = document.getElementById("btnSalvarFixa");

  const payload = {
    action: "addContaFixa",
    categoria: pegarValor("fixaCategoria"),
    descricao: pegarValor("fixaDescricao"),
    valor: pegarValor("fixaValor"),
    diaVencimento: pegarValor("fixaDia"),
    formaPagamento: pegarValor("fixaForma"),
    observacao: pegarValor("fixaObs")
  };

  if (!validarCampos(payload.categoria, payload.descricao, payload.valor, payload.diaVencimento)) {
    tocarSom("soundAlert");
    criarNotificacao({
      tipo: "warning",
      titulo: "Campos incompletos",
      texto: "Preencha os dados obrigatórios da conta fixa."
    });
    return;
  }

  await executarComBotao(botao, "Salvando...", async () => {
    tocarSom("soundSave");

    criarNotificacao({
      tipo: "info",
      titulo: "Aguarde",
      texto: "Salvando conta fixa..."
    });

    await enviarDados(payload);

    document.getElementById("fixaForm").reset();
    await carregarDashboard(false);

    tocarSom("soundSuccess");

    criarNotificacao({
      tipo: "success",
      titulo: "Conta fixa salva",
      texto: "Essa conta continuará disponível para os próximos meses."
    });
  });
}

/* SALVAR FATURA */

async function salvarFatura(e) {
  e.preventDefault();

  const botao = document.getElementById("btnSalvarFatura");

  const payload = {
    action: "addFatura",
    banco: pegarValor("faturaBanco"),
    cartao: pegarValor("faturaCartao"),
    valor: pegarValor("faturaValor"),
    vencimento: pegarValor("faturaVencimento"),
    observacao: pegarValor("faturaObs")
  };

  if (!validarCampos(payload.banco, payload.cartao, payload.valor, payload.vencimento)) {
    tocarSom("soundAlert");
    criarNotificacao({
      tipo: "warning",
      titulo: "Campos incompletos",
      texto: "Preencha os dados obrigatórios da fatura."
    });
    return;
  }

  await executarComBotao(botao, "Registrando...", async () => {
    tocarSom("soundSave");

    criarNotificacao({
      tipo: "info",
      titulo: "Aguarde",
      texto: "Registrando fatura..."
    });

    await enviarDados(payload);

    document.getElementById("faturaForm").reset();
    await carregarDashboard(false);

    tocarSom("soundSuccess");

    criarNotificacao({
      tipo: "success",
      titulo: "Fatura registrada",
      texto: "A fatura foi salva com sucesso."
    });

    abrirPagina("faturasDevendo");
  });
}

/* SALVAR CONFIG */

async function salvarConfig(e) {
  e.preventDefault();

  const botao = document.getElementById("btnSalvarConfig");

  const payload = {
    action: "salvarConfig",
    nomePessoa: pegarValor("configNome"),
    fotoPerfil: pegarValor("configFoto"),
    email: pegarValor("configEmail"),
    telefone: pegarValor("configTelefone"),
    cidade: pegarValor("configCidade"),
    tema: pegarValor("configTema"),
    rendaMensal: pegarValor("configRenda"),
    limiteMensal: pegarValor("configLimite")
  };

  await executarComBotao(botao, "Salvando...", async () => {
    tocarSom("soundSave");

    criarNotificacao({
      tipo: "info",
      titulo: "Aguarde",
      texto: "Salvando configurações..."
    });

    await enviarDados(payload);
    await carregarDashboard(false);

    tocarSom("soundSuccess");

    criarNotificacao({
      tipo: "success",
      titulo: "Configurações salvas",
      texto: "Seu painel foi atualizado."
    });

    abrirPagina("dashboard");
  });
}

/* FINALIZAR MÊS */

async function finalizarMes() {
  const botao = document.getElementById("btnFinalizarMes");

  const confirmar = confirm(
    "Finalizar o mês atual? Os gastos diários serão arquivados e o próximo mês ficará limpo."
  );

  if (!confirmar) return;

  await executarComBotao(botao, "Finalizando...", async () => {
    tocarSom("soundSave");

    criarNotificacao({
      tipo: "info",
      titulo: "Finalizando mês",
      texto: "Organizando registros do mês atual..."
    });

    await enviarDados({
      action: "finalizarMes"
    });

    await carregarDashboard(false);

    tocarSom("soundSuccess");

    criarNotificacao({
      tipo: "success",
      titulo: "Mês finalizado",
      texto: "O mês foi encerrado com sucesso."
    });

    abrirPagina("historicoPago");
  });
}

/* LIMPAR */

async function limparTudo() {
  const botao = document.getElementById("clearAllBtn");

  const confirmar = confirm("Tem certeza que deseja apagar TODOS os registros?");

  if (!confirmar) return;

  await executarComBotao(botao, "Limpando...", async () => {
    await enviarDados({
      action: "limparTudo"
    });

    await carregarDashboard(false);

    tocarSom("soundAlert");

    criarNotificacao({
      tipo: "warning",
      titulo: "Dados apagados",
      texto: "Todos os registros foram removidos."
    });

    abrirPagina("dashboard");
  });
}

/* ENVIAR */

async function enviarDados(payload) {
  try {
    const resposta = await fetch(API_URL, {
      method: "POST",
      body: JSON.stringify(payload)
    });

    return await resposta.json();

  } catch (erro) {
    console.error(erro);

    tocarSom("soundAlert");

    criarNotificacao({
      tipo: "danger",
      titulo: "Erro ao salvar",
      texto: "Não consegui concluir essa ação."
    });
  }
}

/* HISTÓRICO GERAL */

function preencherHistorico(gastos, faturas) {
  const gastosList = document.getElementById("gastosList");
  const faturasList = document.getElementById("faturasList");

  gastosList.innerHTML = "";
  faturasList.innerHTML = "";

  if (!gastos || gastos.length === 0) {
    gastosList.innerHTML = `<p class="empty-msg">Nenhum gasto ou conta registrada.</p>`;
  } else {
    gastos.forEach(item => {
      gastosList.appendChild(criarCardGasto(item));
    });
  }

  if (!faturas || faturas.length === 0) {
    faturasList.innerHTML = `<p class="empty-msg">Nenhuma fatura registrada.</p>`;
  } else {
    faturas.forEach(item => {
      faturasList.appendChild(criarCardFatura(item));
    });
  }
}

/* FATURAS DEVENDO */

function preencherFaturasDevendo(faturas) {
  const lista = document.getElementById("faturasDevendoList");
  lista.innerHTML = "";

  const devendo = (faturas || []).filter(item => item.status === "pendente");

  if (devendo.length === 0) {
    lista.innerHTML = `<p class="empty-msg">Nenhuma fatura devendo no momento.</p>`;
    return;
  }

  devendo.forEach(item => {
    lista.appendChild(criarCardFatura(item));
  });
}

/* PENDENTES */

function preencherPendentes(gastos, faturas) {
  const lista = document.getElementById("pendentesList");
  lista.innerHTML = "";

  const pendentesGastos = (gastos || []).filter(item => item.status === "pendente");
  const pendentesFaturas = (faturas || []).filter(item => item.status === "pendente");

  if (pendentesGastos.length === 0 && pendentesFaturas.length === 0) {
    lista.innerHTML = `<p class="empty-msg">Nada pendente no momento.</p>`;
    return;
  }

  pendentesGastos.forEach(item => lista.appendChild(criarCardGasto(item)));
  pendentesFaturas.forEach(item => lista.appendChild(criarCardFatura(item)));
}

/* PAGOS */

function preencherPagos(gastos, faturas) {
  const lista = document.getElementById("pagosList");
  lista.innerHTML = "";

  const pagosGastos = (gastos || []).filter(item => item.status === "pago");
  const pagosFaturas = (faturas || []).filter(item => item.status === "pago");

  if (pagosGastos.length === 0 && pagosFaturas.length === 0) {
    lista.innerHTML = `<p class="empty-msg">Nenhum pagamento registrado ainda.</p>`;
    return;
  }

  pagosGastos.forEach(item => lista.appendChild(criarCardGasto(item)));
  pagosFaturas.forEach(item => lista.appendChild(criarCardFatura(item)));
}

/* PRÓXIMOS */

function preencherProximos(gastos, faturas) {
  const lista = document.getElementById("proximosList");
  lista.innerHTML = "";

  const proximasContas = filtrarProximos(gastos, "conta");
  const proximasFaturas = filtrarProximos(faturas, "fatura");

  if (proximasContas.length === 0 && proximasFaturas.length === 0) {
    lista.innerHTML = `<p class="empty-msg">Nenhum vencimento próximo.</p>`;
    return;
  }

  proximasContas.forEach(item => lista.appendChild(criarCardGasto(item)));
  proximasFaturas.forEach(item => lista.appendChild(criarCardFatura(item)));
}

/* CONTAS FIXAS */

function preencherContasFixas(contasFixas) {
  const lista = document.getElementById("contasFixasList");
  lista.innerHTML = "";

  if (!contasFixas || contasFixas.length === 0) {
    lista.innerHTML = `<p class="empty-msg">Nenhuma conta fixa cadastrada.</p>`;
    return;
  }

  contasFixas.forEach(item => {
    const div = document.createElement("div");
    div.className = "list-item fixa";

    div.innerHTML = `
      <h4>${item.descricao || "Conta fixa"}</h4>

      <p>
        Categoria: ${item.categoria || "Sem categoria"}<br>
        Dia do vencimento: ${item.diaVencimento || "Não informado"}<br>
        Pagamento: ${traduzirPagamento(item.formaPagamento)}
        ${item.observacao ? `<br>Obs: ${item.observacao}` : ""}
      </p>

      <strong>${formatarMoeda(item.valor)}</strong>

      <div class="item-actions">
        <button class="delete-btn" onclick="excluirItem('${item.id}', 'fixa')">
          <i class="fa-solid fa-trash"></i> Excluir
        </button>
      </div>
    `;

    lista.appendChild(div);
  });
}

/* MESES FINALIZADOS */

function preencherMesesFinalizados(meses) {
  const lista = document.getElementById("mesesFinalizadosList");
  lista.innerHTML = "";

  if (!meses || meses.length === 0) {
    lista.innerHTML = `<p class="empty-msg">Nenhum mês finalizado ainda.</p>`;
    return;
  }

  meses.forEach(item => {
    const div = document.createElement("div");
    div.className = "list-item fechamento";

    div.innerHTML = `
      <h4>${item.mes || "Mês finalizado"}</h4>

      <p>
        Registros arquivados: ${item.totalRegistros || 0}<br>
        Data: ${formatarDataBR(item.data || "")}
      </p>

      <strong>${formatarMoeda(item.total || 0)}</strong>
    `;

    lista.appendChild(div);
  });
}

/* FECHAMENTO */

function preencherFechamentoMes(gastos, faturas, contasFixas) {
  const gastosDiarios = (gastos || []).filter(item => item.classificacao === "diario").length;
  const fixas = (contasFixas || []).length;

  const pendenciasGastos = (gastos || []).filter(item => item.status === "pendente").length;
  const pendenciasFaturas = (faturas || []).filter(item => item.status === "pendente").length;

  document.getElementById("fecharGastosDiarios").textContent = gastosDiarios;
  document.getElementById("fecharContasFixas").textContent = fixas;
  document.getElementById("fecharPendencias").textContent = pendenciasGastos + pendenciasFaturas;
}

/* CARDS */

function criarCardGasto(item) {
  const div = document.createElement("div");
  div.className = `list-item ${item.tipo || "gasto"}`;

  div.innerHTML = `
    <h4>${item.descricao || "Sem descrição"}</h4>

    <p>
      Categoria: ${item.categoria || "Sem categoria"}<br>
      Pagamento: ${traduzirPagamento(item.formaPagamento)}<br>
      Data: ${formatarDataBR(item.dataCompra)}
      ${item.vencimento ? `<br>Vencimento: ${formatarDataBR(item.vencimento)}` : ""}
      <br>Status: ${traduzirStatus(item.status)}
      ${item.classificacao ? `<br>Tipo: ${traduzirClassificacao(item.classificacao)}` : ""}
      ${item.observacao ? `<br>Obs: ${item.observacao}` : ""}
    </p>

    <strong>${formatarMoeda(item.valor)}</strong>

    <div class="item-actions">
      ${
        item.status === "pendente"
          ? `<button class="pay-btn" onclick="marcarPago('${item.id}', 'gasto')">
              <i class="fa-solid fa-check"></i> Marcar pago
            </button>`
          : ""
      }

      <button class="delete-btn" onclick="excluirItem('${item.id}', 'gasto')">
        <i class="fa-solid fa-trash"></i> Excluir
      </button>
    </div>
  `;

  return div;
}

function criarCardFatura(item) {
  const div = document.createElement("div");
  div.className = "list-item fatura";

  div.innerHTML = `
    <h4>${item.banco || "Banco não informado"} - ${item.cartao || "Cartão"}</h4>

    <p>
      Vencimento: ${formatarDataBR(item.vencimento)}<br>
      Status: ${traduzirStatus(item.status)}
      ${item.observacao ? `<br>Obs: ${item.observacao}` : ""}
    </p>

    <strong>${formatarMoeda(item.valor)}</strong>

    <div class="item-actions">
      ${
        item.status === "pendente"
          ? `<button class="pay-btn" onclick="marcarPago('${item.id}', 'fatura')">
              <i class="fa-solid fa-check"></i> Marcar pago
            </button>`
          : ""
      }

      <button class="delete-btn" onclick="excluirItem('${item.id}', 'fatura')">
        <i class="fa-solid fa-trash"></i> Excluir
      </button>
    </div>
  `;

  return div;
}

/* AÇÕES */

async function marcarPago(id, tipo) {
  if (sistemaOcupado) return;

  sistemaOcupado = true;

  await enviarDados({
    action: "marcarPago",
    id,
    tipo
  });

  await carregarDashboard(false);

  sistemaOcupado = false;

  tocarSom("soundSuccess");

  criarNotificacao({
    tipo: "success",
    titulo: "Registro pago",
    texto: "O item foi marcado como pago."
  });
}

async function excluirItem(id, tipo) {
  if (sistemaOcupado) return;

  const confirmar = confirm("Tem certeza que deseja excluir este registro?");

  if (!confirmar) return;

  sistemaOcupado = true;

  await enviarDados({
    action: "excluir",
    id,
    tipo
  });

  await carregarDashboard(false);

  sistemaOcupado = false;

  tocarSom("soundAlert");

  criarNotificacao({
    tipo: "warning",
    titulo: "Registro excluído",
    texto: "O item foi removido."
  });
}

/* PÁGINAS */

function abrirPagina(pagina) {
  document.querySelectorAll(".page").forEach(page => {
    page.classList.remove("active");
  });

  const destino = document.getElementById(pagina);

  if (!destino) return;

  destino.classList.add("active");

  document.querySelectorAll(".menu-btn").forEach(btn => {
    btn.classList.remove("active");

    if (btn.dataset.page === pagina) {
      btn.classList.add("active");
    }
  });

  if (pagina === "gastos") {
    preencherDataAutomatica();
  }
}

/* TEMA */

function aplicarTema(tema) {
  document.body.classList.remove("tema-roxo", "tema-verde", "tema-dark");

  if (tema === "roxo") document.body.classList.add("tema-roxo");
  if (tema === "verde") document.body.classList.add("tema-verde");
  if (tema === "dark") document.body.classList.add("tema-dark");
}

/* AUXILIARES */

function filtrarProximos(lista, tipo) {
  const hoje = zerarData(new Date());

  return (lista || []).filter(item => {
    if (tipo === "conta" && item.tipo !== "conta") return false;
    if (item.status !== "pendente") return false;

    const vencimento = item.vencimento ? new Date(item.vencimento + "T00:00:00") : null;

    if (!vencimento) return false;

    const diff = Math.ceil((zerarData(vencimento) - hoje) / (1000 * 60 * 60 * 24));

    return diff >= 0 && diff <= 3;
  });
}

function zerarData(data) {
  return new Date(data.getFullYear(), data.getMonth(), data.getDate());
}

function preencherDataAutomatica() {
  const campo = document.getElementById("gastoData");

  if (!campo) return;

  const hoje = new Date();
  const ano = hoje.getFullYear();
  const mes = String(hoje.getMonth() + 1).padStart(2, "0");
  const dia = String(hoje.getDate()).padStart(2, "0");

  campo.value = `${ano}-${mes}-${dia}`;
}

function converterLinkImagem(url) {
  if (!url) return "";

  const limpo = url.trim();

  if (limpo.includes("drive.google.com")) {
    const id = extrairIdGoogleDrive(limpo);

    if (id) {
      return `https://lh3.googleusercontent.com/d/${id}=w1000`;
    }
  }

  if (limpo.includes("uc?export=view&id=")) {
    const id = limpo.split("id=")[1]?.split("&")[0];

    if (id) {
      return `https://lh3.googleusercontent.com/d/${id}=w1000`;
    }
  }

  return limpo;
}

function extrairIdGoogleDrive(url) {
  let id = "";

  if (url.includes("/file/d/")) {
    id = url.split("/file/d/")[1]?.split("/")[0];
  }

  if (!id && url.includes("id=")) {
    id = url.split("id=")[1]?.split("&")[0];
  }

  if (!id && url.includes("/d/")) {
    id = url.split("/d/")[1]?.split("/")[0];
  }

  return id || "";
}

function tocarSom(id) {
  const audio = document.getElementById(id);

  if (!audio) return;

  audio.currentTime = 0;
  audio.play().catch(() => {});
}

function definirDataAtual() {
  const hoje = new Date();

  const texto = hoje.toLocaleDateString("pt-BR", {
    weekday: "long",
    day: "2-digit",
    month: "long",
    year: "numeric"
  });

  document.getElementById("todayText").textContent = `Hoje é ${texto}`;
}

function pegarValor(id) {
  const elemento = document.getElementById(id);

  if (!elemento) return "";

  return elemento.value.trim();
}

function validarCampos(...campos) {
  return campos.every(campo => campo !== "" && campo !== null && campo !== undefined);
}

function formatarMoeda(valor) {
  return Number(valor || 0).toLocaleString("pt-BR", {
    style: "currency",
    currency: "BRL"
  });
}

function formatarDataBR(data) {
  if (!data) return "Não informado";

  const partes = String(data).split("-");

  if (partes.length === 3) {
    return `${partes[2]}/${partes[1]}/${partes[0]}`;
  }

  return data;
}

function traduzirPagamento(valor) {
  const mapa = {
    pix: "Pix",
    dinheiro: "Dinheiro",
    debito: "Débito",
    credito: "Crédito",
    "boleto/pix": "Boleto/Pix"
  };

  return mapa[valor] || valor || "Não informado";
}

function traduzirStatus(valor) {
  const mapa = {
    pago: "Pago",
    pendente: "Pendente",
    vencido: "Vencido"
  };

  return mapa[valor] || valor || "Sem status";
}

function traduzirClassificacao(valor) {
  const mapa = {
    diario: "Gasto diário",
    mensal: "Conta mensal",
    fixa: "Conta fixa"
  };

  return mapa[valor] || valor || "Registro";
}

function mostrarToast(mensagem) {
  const toast = document.getElementById("toast");

  toast.textContent = mensagem;
  toast.classList.add("show");

  setTimeout(() => {
    toast.classList.remove("show");
  }, 3000);
}