"use strict";

const formulario = document.getElementById("trip-form");
const campoDestino = document.getElementById("destino");
const campoDataInicio = document.getElementById("data_inicio");
const campoDataFim = document.getElementById("data_fim");
const campoOrcamento = document.getElementById("orcamento");
const campoParticipantes = document.getElementById("participantes");
const campoDescricao = document.getElementById("descricao");
const mensagemErro = document.getElementById("form-error");
const contadorDescricao = document.getElementById("description-count");
const previewOrcamento = document.getElementById("budget-preview");
const parametros = new URLSearchParams(window.location.search);
const idEdicao = parametros.get("editar");
const botaoSalvar = formulario.querySelector(".submit-trip");
let viagemEditando = null;

async function requisitar(url, opcoes) {
  const resposta = await fetch(url, opcoes);
  const resultado = await resposta.json();
  if (resposta.status === 401) {
    window.location.href = "login.html";
    throw new Error(resultado.mensagem);
  }
  if (!resposta.ok || !resultado.sucesso) throw new Error(resultado.mensagem || "Não foi possível salvar a viagem.");
  return resultado;
}

function atualizarEstimativa() {
  const total = Number(campoOrcamento.value || 0) * Number(campoParticipantes.value || 0);
  previewOrcamento.textContent = `Estimativa total do grupo: ${total.toLocaleString("pt-BR", { style: "currency", currency: "BRL" })}`;
}

function preencherFormulario(viagem) {
  document.getElementById("nome").value = viagem.nome || "";
  campoDestino.value = viagem.destino || "";
  campoDataInicio.value = viagem.dataInicio || "";
  campoDataFim.value = viagem.dataFim || "";
  campoOrcamento.value = viagem.orcamento ?? "";
  campoParticipantes.value = viagem.participantes || 1;
  document.getElementById("transporte").value = viagem.transporte || "";
  document.getElementById("hospedagem").value = viagem.hospedagem || "";
  campoDescricao.value = viagem.descricao || "";
  document.getElementById("form-title").textContent = "Editar planejamento";
  document.querySelector(".submit-trip").textContent = "Salvar alterações";
  contadorDescricao.textContent = campoDescricao.value.length;
  campoDataFim.min = viagem.dataInicio || "";
  atualizarEstimativa();
}

const destinoSugerido = parametros.get("destino");
if (destinoSugerido) campoDestino.value = destinoSugerido;

const hoje = new Date();
const dataLocal = new Date(hoje.getTime() - hoje.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
campoDataInicio.min = dataLocal;
campoDataFim.min = dataLocal;

campoDataInicio.addEventListener("change", () => {
  campoDataFim.min = campoDataInicio.value || dataLocal;
  if (campoDataFim.value && campoDataFim.value < campoDataInicio.value) campoDataFim.value = "";
  campoDataFim.setCustomValidity("");
});
campoDataFim.addEventListener("change", () => campoDataFim.setCustomValidity(""));
campoDescricao.addEventListener("input", () => {
  contadorDescricao.textContent = campoDescricao.value.length;
});
campoOrcamento.addEventListener("input", atualizarEstimativa);
campoParticipantes.addEventListener("input", atualizarEstimativa);

formulario.addEventListener("submit", async (event) => {
  event.preventDefault();
  if (botaoSalvar.disabled || (idEdicao !== null && !viagemEditando)) return;
  mensagemErro.textContent = "";
  if (campoDataFim.value < campoDataInicio.value) {
    campoDataFim.setCustomValidity("A data de volta deve ser igual ou posterior à data de ida.");
    campoDataFim.reportValidity();
    return;
  }

  const botao = botaoSalvar;
  botao.disabled = true;
  botao.textContent = "Salvando...";
  try {
    const viagem = {
      acao: viagemEditando ? "atualizar" : "criar",
      id: viagemEditando ? viagemEditando.id : undefined,
      nome: document.getElementById("nome").value.trim(),
      destino: campoDestino.value.trim(),
      dataInicio: campoDataInicio.value,
      dataFim: campoDataFim.value,
      orcamento: Number(campoOrcamento.value),
      participantes: Number(campoParticipantes.value),
      transporte: document.getElementById("transporte").value,
      hospedagem: document.getElementById("hospedagem").value.trim(),
      descricao: campoDescricao.value.trim()
    };
    const resultado = await requisitar("../php/viagens.php", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(viagem)
    });
    const id = viagemEditando ? viagemEditando.id : resultado.id;
    const estado = viagemEditando ? "atualizada=1" : "nova=1";
    window.location.href = `roteiro-viagem.html?id=${encodeURIComponent(id)}&${estado}`;
  } catch (erro) {
    if (erro.message) mensagemErro.textContent = erro.message;
    botao.disabled = false;
    botao.innerHTML = `${viagemEditando ? "Salvar alterações" : "Salvar planejamento"} <span aria-hidden="true">↗</span>`;
  }
});

async function inicializar() {
  atualizarEstimativa();
  botaoSalvar.disabled = true;
  try {
    const respostaAuth = await fetch("../php/auth.php");
    const auth = await respostaAuth.json();
    if (!respostaAuth.ok || !auth.sucesso) throw new Error(auth.mensagem || "Não foi possível verificar sua sessão.");
    if (!auth.logado) {
      window.location.href = "login.html";
      return;
    }
    if (idEdicao === null) {
      botaoSalvar.disabled = false;
      return;
    }
    const resultado = await requisitar(`../php/viagens.php?id=${encodeURIComponent(idEdicao)}`);
    if (!resultado.viagem.responsavel) throw new Error("Somente quem criou a viagem pode editar o planejamento.");
    if (resultado.viagem.concluida) throw new Error("Viagens concluídas não podem ser editadas.");
    viagemEditando = resultado.viagem;
    campoDataInicio.removeAttribute("min");
    preencherFormulario(viagemEditando);
    botaoSalvar.disabled = false;
  } catch (erro) {
    mensagemErro.textContent = erro.message || "Não foi possível carregar essa viagem.";
  }
}

inicializar();
