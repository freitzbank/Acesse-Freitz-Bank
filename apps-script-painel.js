const ABA_CONFIG = "Config";
const ABA_GASTOS = "Gastos";
const ABA_FATURAS = "Faturas";
const ABA_FIXAS = "ContasFixas";
const ABA_MESES = "MesesFinalizados";

function doGet(e) {
  criarAbasSeNaoExistir();

  const action = e.parameter.action;

  if (action === "ping") return resposta({ success: true, message: "Apps Script privado conectado.", app: "Freitz Bank Privado" });
  if (action === "dashboard") return dashboard();

  return resposta({
    success: false,
    message: "Ação inválida."
  });
}

function doPost(e) {
  criarAbasSeNaoExistir();

  const data = JSON.parse(e.postData.contents);
  const action = data.action;

  if (action === "salvarConfig") return salvarConfig(data);
  if (action === "addGasto") return addGasto(data);
  if (action === "addConta") return addConta(data);
  if (action === "addContaFixa") return addContaFixa(data);
  if (action === "addFatura") return addFatura(data);
  if (action === "marcarPago") return marcarPago(data);
  if (action === "excluir") return excluirRegistro(data);
  if (action === "limparTudo") return limparTudo();
  if (action === "finalizarMes") return finalizarMes();

  return resposta({
    success: false,
    message: "Ação inválida."
  });
}

function criarAbasSeNaoExistir() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();

  if (!ss.getSheetByName(ABA_CONFIG)) {
    const sh = ss.insertSheet(ABA_CONFIG);
    sh.appendRow([
      "nomePessoa", "fotoPerfil", "rendaMensal", "limiteMensal",
      "email", "telefone", "cidade", "tema", "desenvolvedor"
    ]);
    sh.appendRow([
      "", "", 0, 0,
      "", "", "", "azul", "devfreitz"
    ]);
  }

  if (!ss.getSheetByName(ABA_GASTOS)) {
    const sh = ss.insertSheet(ABA_GASTOS);
    sh.appendRow([
      "id", "tipo", "categoria", "descricao", "valor", "formaPagamento",
      "dataCompra", "vencimento", "status", "observacao", "classificacao", "criadoEm"
    ]);
  }

  if (!ss.getSheetByName(ABA_FATURAS)) {
    const sh = ss.insertSheet(ABA_FATURAS);
    sh.appendRow([
      "id", "banco", "cartao", "valor", "vencimento",
      "status", "observacao", "criadoEm"
    ]);
  }

  if (!ss.getSheetByName(ABA_FIXAS)) {
    const sh = ss.insertSheet(ABA_FIXAS);
    sh.appendRow([
      "id", "categoria", "descricao", "valor", "diaVencimento",
      "formaPagamento", "observacao", "status", "criadoEm"
    ]);
  }

  if (!ss.getSheetByName(ABA_MESES)) {
    const sh = ss.insertSheet(ABA_MESES);
    sh.appendRow([
      "id", "mes", "total", "totalRegistros", "data", "observacao"
    ]);
  }
}

function dashboard() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();

  const config = ss.getSheetByName(ABA_CONFIG).getDataRange().getValues();
  const gastos = ss.getSheetByName(ABA_GASTOS).getDataRange().getValues();
  const faturas = ss.getSheetByName(ABA_FATURAS).getDataRange().getValues();
  const fixas = ss.getSheetByName(ABA_FIXAS).getDataRange().getValues();
  const meses = ss.getSheetByName(ABA_MESES).getDataRange().getValues();

  const pessoa = {
    nome: config[1]?.[0] || "",
    foto: config[1]?.[1] || "",
    renda: Number(config[1]?.[2] || 0),
    limite: Number(config[1]?.[3] || 0),
    email: config[1]?.[4] || "",
    telefone: config[1]?.[5] || "",
    cidade: config[1]?.[6] || "",
    tema: config[1]?.[7] || "azul",
    desenvolvedor: config[1]?.[8] || "devfreitz"
  };

  let totalGastos = 0;
  let gastosCredito = 0;
  let gastosDebito = 0;
  let gastosPix = 0;
  let gastosDinheiro = 0;

  let contasPendentes = 0;
  let contasVencidas = 0;
  let faturasPendentes = 0;
  let faturasVencidas = 0;

  const hoje = zerarHora(new Date());

  let listaGastos = [];
  let listaFaturas = [];
  let listaFixas = [];
  let listaMeses = [];

  for (let i = 1; i < gastos.length; i++) {
    const item = {
      id: gastos[i][0],
      tipo: gastos[i][1],
      categoria: gastos[i][2],
      descricao: gastos[i][3],
      valor: Number(gastos[i][4] || 0),
      formaPagamento: gastos[i][5],
      dataCompra: formatarData(gastos[i][6]),
      vencimento: formatarData(gastos[i][7]),
      status: gastos[i][8],
      observacao: gastos[i][9],
      classificacao: gastos[i][10] || "diario"
    };

    if (item.status !== "arquivado") {
      totalGastos += item.valor;
    }

    if (item.formaPagamento === "credito") gastosCredito += item.valor;
    if (item.formaPagamento === "debito") gastosDebito += item.valor;
    if (item.formaPagamento === "pix") gastosPix += item.valor;
    if (item.formaPagamento === "dinheiro") gastosDinheiro += item.valor;

    if (item.tipo === "conta" && item.status === "pendente") {
      contasPendentes++;

      if (item.vencimento && new Date(item.vencimento + "T00:00:00") < hoje) {
        contasVencidas++;
      }
    }

    if (item.status !== "arquivado") {
      listaGastos.push(item);
    }
  }

  for (let i = 1; i < faturas.length; i++) {
    const item = {
      id: faturas[i][0],
      banco: faturas[i][1],
      cartao: faturas[i][2],
      valor: Number(faturas[i][3] || 0),
      vencimento: formatarData(faturas[i][4]),
      status: faturas[i][5],
      observacao: faturas[i][6]
    };

    if (item.status === "pendente") {
      faturasPendentes++;

      if (item.vencimento && new Date(item.vencimento + "T00:00:00") < hoje) {
        faturasVencidas++;
      }
    }

    if (item.status !== "arquivado") {
      listaFaturas.push(item);
    }
  }

  for (let i = 1; i < fixas.length; i++) {
    const item = {
      id: fixas[i][0],
      categoria: fixas[i][1],
      descricao: fixas[i][2],
      valor: Number(fixas[i][3] || 0),
      diaVencimento: fixas[i][4],
      formaPagamento: fixas[i][5],
      observacao: fixas[i][6],
      status: fixas[i][7]
    };

    listaFixas.push(item);
  }

  for (let i = 1; i < meses.length; i++) {
    const item = {
      id: meses[i][0],
      mes: meses[i][1],
      total: Number(meses[i][2] || 0),
      totalRegistros: meses[i][3],
      data: formatarData(meses[i][4]),
      observacao: meses[i][5]
    };

    listaMeses.push(item);
  }

  const saldo = pessoa.renda - totalGastos;
  const percentualLimite = pessoa.limite > 0
    ? Math.min((totalGastos / pessoa.limite) * 100, 999)
    : 0;

  return resposta({
    success: true,
    pessoa,
    resumo: {
      renda: pessoa.renda,
      gastos: totalGastos,
      saldo,
      limite: pessoa.limite,
      percentualLimite,
      gastosCredito,
      gastosDebito,
      gastosPix,
      gastosDinheiro,
      contasPendentes,
      contasVencidas,
      faturasPendentes,
      faturasVencidas,
      totalRegistros: listaGastos.length + listaFaturas.length
    },
    gastos: listaGastos.reverse(),
    faturas: listaFaturas.reverse(),
    contasFixas: listaFixas.reverse(),
    mesesFinalizados: listaMeses.reverse()
  });
}

function salvarConfig(data) {
  const sh = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(ABA_CONFIG);

  sh.getRange(2, 1).setValue(data.nomePessoa || "");
  sh.getRange(2, 2).setValue(data.fotoPerfil || "");
  sh.getRange(2, 3).setValue(Number(data.rendaMensal || 0));
  sh.getRange(2, 4).setValue(Number(data.limiteMensal || 0));
  sh.getRange(2, 5).setValue(data.email || "");
  sh.getRange(2, 6).setValue(data.telefone || "");
  sh.getRange(2, 7).setValue(data.cidade || "");
  sh.getRange(2, 8).setValue(data.tema || "azul");
  sh.getRange(2, 9).setValue("devfreitz");

  return resposta({
    success: true,
    message: "Configurações salvas com sucesso."
  });
}

function addGasto(data) {
  const sh = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(ABA_GASTOS);

  sh.appendRow([
    "G" + Date.now(),
    "gasto",
    data.categoria,
    data.descricao,
    Number(data.valor),
    data.formaPagamento,
    data.dataCompra,
    "",
    "pago",
    data.observacao || "",
    data.classificacao || "diario",
    new Date()
  ]);

  return resposta({
    success: true,
    message: "Gasto registrado com sucesso."
  });
}

function addConta(data) {
  const sh = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(ABA_GASTOS);

  sh.appendRow([
    "C" + Date.now(),
    "conta",
    data.categoria,
    data.descricao,
    Number(data.valor),
    data.formaPagamento || "boleto/pix",
    data.dataCompra || "",
    data.vencimento,
    "pendente",
    data.observacao || "",
    data.classificacao || "mensal",
    new Date()
  ]);

  return resposta({
    success: true,
    message: "Conta registrada com sucesso."
  });
}

function addContaFixa(data) {
  const sh = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(ABA_FIXAS);

  sh.appendRow([
    "FX" + Date.now(),
    data.categoria,
    data.descricao,
    Number(data.valor),
    Number(data.diaVencimento),
    data.formaPagamento || "boleto/pix",
    data.observacao || "",
    "ativa",
    new Date()
  ]);

  return resposta({
    success: true,
    message: "Conta fixa salva com sucesso."
  });
}

function addFatura(data) {
  const sh = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(ABA_FATURAS);

  sh.appendRow([
    "F" + Date.now(),
    data.banco,
    data.cartao,
    Number(data.valor),
    data.vencimento,
    "pendente",
    data.observacao || "",
    new Date()
  ]);

  return resposta({
    success: true,
    message: "Fatura registrada com sucesso."
  });
}

function marcarPago(data) {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const aba = data.tipo === "fatura" ? ABA_FATURAS : ABA_GASTOS;
  const sh = ss.getSheetByName(aba);
  const rows = sh.getDataRange().getValues();

  for (let i = 1; i < rows.length; i++) {
    if (rows[i][0] === data.id) {
      if (aba === ABA_FATURAS) {
        sh.getRange(i + 1, 6).setValue("pago");
      } else {
        sh.getRange(i + 1, 9).setValue("pago");
      }

      return resposta({
        success: true,
        message: "Marcado como pago."
      });
    }
  }

  return resposta({
    success: false,
    message: "Registro não encontrado."
  });
}

function excluirRegistro(data) {
  const ss = SpreadsheetApp.getActiveSpreadsheet();

  let aba = ABA_GASTOS;

  if (data.tipo === "fatura") aba = ABA_FATURAS;
  if (data.tipo === "fixa") aba = ABA_FIXAS;

  const sh = ss.getSheetByName(aba);
  const rows = sh.getDataRange().getValues();

  for (let i = 1; i < rows.length; i++) {
    if (rows[i][0] === data.id) {
      sh.deleteRow(i + 1);

      return resposta({
        success: true,
        message: "Registro excluído."
      });
    }
  }

  return resposta({
    success: false,
    message: "Registro não encontrado."
  });
}

function finalizarMes() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const gastos = ss.getSheetByName(ABA_GASTOS);
  const meses = ss.getSheetByName(ABA_MESES);

  const rows = gastos.getDataRange().getValues();

  let total = 0;
  let totalRegistros = 0;

  const hoje = new Date();
  const mesTexto = Utilities.formatDate(hoje, "GMT-3", "MM/yyyy");

  for (let i = 1; i < rows.length; i++) {
    const id = rows[i][0];
    const valor = Number(rows[i][4] || 0);
    const status = rows[i][8];
    const classificacao = rows[i][10];

    if (classificacao === "diario" && status !== "arquivado") {
      total += valor;
      totalRegistros++;

      gastos.getRange(i + 1, 9).setValue("arquivado");
    }
  }

  meses.appendRow([
    "M" + Date.now(),
    mesTexto,
    total,
    totalRegistros,
    new Date(),
    "Mês finalizado"
  ]);

  gerarContasFixasDoMes();

  return resposta({
    success: true,
    message: "Mês finalizado com sucesso."
  });
}

function gerarContasFixasDoMes() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();

  const fixas = ss.getSheetByName(ABA_FIXAS).getDataRange().getValues();
  const gastos = ss.getSheetByName(ABA_GASTOS);

  const hoje = new Date();
  const ano = hoje.getFullYear();
  const mes = hoje.getMonth();

  for (let i = 1; i < fixas.length; i++) {
    const categoria = fixas[i][1];
    const descricao = fixas[i][2];
    const valor = Number(fixas[i][3] || 0);
    const diaVencimento = Number(fixas[i][4] || 1);
    const formaPagamento = fixas[i][5];
    const observacao = fixas[i][6];
    const status = fixas[i][7];

    if (status !== "ativa") continue;

    const ultimoDia = new Date(ano, mes + 1, 0).getDate();
    const diaFinal = Math.min(diaVencimento, ultimoDia);

    const vencimento = Utilities.formatDate(
      new Date(ano, mes, diaFinal),
      "GMT-3",
      "yyyy-MM-dd"
    );

    gastos.appendRow([
      "CF" + Date.now() + i,
      "conta",
      categoria,
      descricao,
      valor,
      formaPagamento || "boleto/pix",
      "",
      vencimento,
      "pendente",
      observacao || "",
      "fixa",
      new Date()
    ]);
  }
}

function limparTudo() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();

  limparAba(ABA_GASTOS);
  limparAba(ABA_FATURAS);
  limparAba(ABA_FIXAS);
  limparAba(ABA_MESES);

  return resposta({
    success: true,
    message: "Todos os registros foram apagados."
  });
}

function limparAba(nome) {
  const sh = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(nome);

  if (sh.getLastRow() > 1) {
    sh.deleteRows(2, sh.getLastRow() - 1);
  }
}

function formatarData(valor) {
  if (!valor) return "";

  if (Object.prototype.toString.call(valor) === "[object Date]") {
    return Utilities.formatDate(valor, "GMT-3", "yyyy-MM-dd");
  }

  return valor;
}

function zerarHora(data) {
  return new Date(data.getFullYear(), data.getMonth(), data.getDate());
}

function resposta(obj) {
  return ContentService
    .createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}