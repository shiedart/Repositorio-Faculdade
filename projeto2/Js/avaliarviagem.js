"use strict";

const idViagem = new URLSearchParams(window.location.search).get("id");
const formulario = document.getElementById("review-form");
const botoesNota = [...document.querySelectorAll("[data-rating]")];
const mensagemErro = document.getElementById("review-error");
const status = document.getElementById("review-status");
const botaoPular = document.getElementById("finish-without-review");
let viagem = null;
let notaSelecionada = 0;

async function requisitar(url, opcoes) {
  const resposta = await fetch(url, opcoes);
  const resultado = await resposta.json();
  if (resposta.status === 401) {
    window.location.href = "login.html";
    throw new Error(resultado.mensagem);
  }
  if (!resposta.ok || !resultado.sucesso) throw new Error(resultado.mensagem || "Não foi possível salvar a avaliação.");
  return resultado;
}

function renderNota() {
  botoesNota.forEach((botao) => {
    const ativo = Number(botao.dataset.rating) <= notaSelecionada;
    botao.classList.toggle("selected", ativo);
    botao.setAttribute("aria-pressed", String(Number(botao.dataset.rating) === notaSelecionada));
  });
  const labels = ["", "Não foi uma boa viagem", "Poderia ter sido melhor", "Foi uma boa viagem", "Foi muito boa", "Foi incrível"];
  document.getElementById("rating-label").textContent = labels[notaSelecionada] || "Selecione de 1 a 5 estrelas";
}

function formatarData(data) {
  if (!data) return "Data não informada";
  return new Intl.DateTimeFormat("pt-BR", { dateStyle: "long", timeZone: "UTC" }).format(new Date(`${data}T00:00:00Z`));
}

async function salvarConclusao(comAvaliacao) {
  if (!viagem) return;
  const concluindo = !viagem.concluida;
  const botoes = [...formulario.querySelectorAll("button")];
  botoes.forEach((botao) => { botao.disabled = true; });
  status.textContent = "Salvando...";
  try {
    await requisitar("../php/avaliacoes.php", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(comAvaliacao ? {
        acao: concluindo ? "concluir_avaliar" : "salvar",
        viagem_id: viagem.id,
        nota: notaSelecionada,
        comentario: document.getElementById("comment").value.trim(),
        recomendaria: document.getElementById("recomendaria").checked
      } : {
        acao: "concluir",
        viagem_id: viagem.id
      })
    });
    status.textContent = comAvaliacao ? "Avaliação salva." : "Viagem concluída sem avaliação.";
    const destino = concluindo ? "minhas-viagens.html?concluida=1"
      : `avaliacao-viagem.html?id=${encodeURIComponent(viagem.id)}`;
    window.setTimeout(() => { window.location.href = destino; }, 700);
  } catch (erro) {
    status.textContent = erro.message || "Não foi possível salvar. Tente novamente.";
    botoes.forEach((botao) => { botao.disabled = false; });
  }
}

async function carregarViagem() {
  if (!idViagem) {
    document.getElementById("review-trip-name").textContent = "Viagem não selecionada";
    document.getElementById("review-trip-destination").textContent = "Volte à lista de viagens e escolha uma viagem.";
    formulario.hidden = true;
    return;
  }
  try {
    const resultado = await requisitar(`../php/viagens.php?id=${encodeURIComponent(idViagem)}`);
    viagem = resultado.viagem;
    document.getElementById("review-trip-name").textContent = viagem.nome;
    document.getElementById("review-trip-destination").textContent = viagem.destino;
    document.getElementById("review-trip-dates").textContent =
      `${formatarData(viagem.dataInicio)} – ${formatarData(viagem.dataFim)}`;
    if (!viagem.responsavel && !viagem.concluida) {
      document.getElementById("review-trip-dates").append(" · A avaliação estará disponível após a conclusão.");
      return;
    }
    botaoPular.hidden = viagem.concluida;
    if (viagem.concluida) {
      document.querySelector(".review-submit").textContent = viagem.avaliacao ? "Atualizar avaliação" : "Enviar avaliação";
    }
    if (viagem.avaliacao) {
      notaSelecionada = viagem.avaliacao.nota;
      document.getElementById("comment").value = viagem.avaliacao.comentario || "";
      document.getElementById("comment-count").textContent = document.getElementById("comment").value.length;
      document.getElementById("recomendaria").checked = Boolean(viagem.avaliacao.recomendaria);
    }
    renderNota();
    formulario.hidden = false;
  } catch (erro) {
    document.getElementById("review-trip-name").textContent = "Viagem não encontrada";
    document.getElementById("review-trip-destination").textContent = erro.message || "Volte à lista e selecione uma viagem válida.";
    formulario.hidden = true;
  }
}

botoesNota.forEach((botao) => botao.addEventListener("click", () => {
  notaSelecionada = Number(botao.dataset.rating);
  mensagemErro.textContent = "";
  renderNota();
}));

document.getElementById("comment").addEventListener("input", (event) => {
  document.getElementById("comment-count").textContent = event.target.value.length;
});

formulario.addEventListener("submit", (event) => {
  event.preventDefault();
  if (!viagem) return;
  if (notaSelecionada < 1 || notaSelecionada > 5) {
    mensagemErro.textContent = "Escolha uma nota para salvar a avaliação.";
    return;
  }
  salvarConclusao(true);
});

botaoPular.addEventListener("click", () => salvarConclusao(false));
carregarViagem();
renderNota();
