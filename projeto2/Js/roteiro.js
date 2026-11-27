"use strict";

const idViagem = new URLSearchParams(window.location.search).get("id");
const listaPasseios = document.getElementById("activity-list");
const listaCompras = document.getElementById("shopping-list");
const statusSalvamento = document.getElementById("save-status");
const formularioPasseio = document.getElementById("activity-form");
const formularioCompras = document.getElementById("shopping-form");
const formularioCompartilhar = document.getElementById("sharing-form");
const statusCompartilhamento = document.getElementById("sharing-status");
const listaParticipantes = document.getElementById("participant-list");
let viagem = null;

function criarElemento(tag, texto, classe) {
  const elemento = document.createElement(tag);
  elemento.textContent = texto;
  if (classe) elemento.className = classe;
  return elemento;
}

function formatarData(data) {
  if (!data) return "Data não informada";
  return new Intl.DateTimeFormat("pt-BR", { dateStyle: "long", timeZone: "UTC" }).format(new Date(`${data}T00:00:00Z`));
}

async function requisitar(url, opcoes) {
  const resposta = await fetch(url, opcoes);
  const resultado = await resposta.json();
  if (resposta.status === 401) {
    window.location.href = "login.html";
    throw new Error(resultado.mensagem);
  }
  if (!resposta.ok || !resultado.sucesso) throw new Error(resultado.mensagem || "Não foi possível salvar as alterações.");
  return resultado;
}

function exibirErro(erro) {
  statusSalvamento.textContent = erro.message || "Não foi possível salvar. Tente novamente.";
}

function renderizarPasseios() {
  const passeios = [...viagem.roteiro].sort((a, b) => `${a.data}${a.horario || ""}`.localeCompare(`${b.data}${b.horario || ""}`));
  listaPasseios.replaceChildren();
  document.getElementById("activity-count").textContent = `${passeios.length} ${passeios.length === 1 ? "passeio" : "passeios"}`;
  if (!passeios.length) {
    listaPasseios.append(criarElemento("p", "Ainda não há passeios neste roteiro.", "planner-empty"));
    return;
  }

  passeios.forEach((passeio) => {
    const item = document.createElement("article");
    item.className = "activity-item";
    const informacao = document.createElement("div");
    informacao.className = "activity-information";
    informacao.append(criarElemento("p", formatarData(passeio.data), "activity-date"));
    informacao.append(criarElemento("h3", passeio.nome));
    if (passeio.horario) informacao.append(criarElemento("p", passeio.horario, "activity-time"));
    if (passeio.observacoes) informacao.append(criarElemento("p", passeio.observacoes, "activity-notes"));
    item.append(informacao);
    listaPasseios.append(item);
    if (!viagem.responsavel) return;
    const remover = criarElemento("button", "Remover", "remove-item");
    remover.type = "button";
    remover.setAttribute("aria-label", `Remover ${passeio.nome} do roteiro`);
    remover.addEventListener("click", async () => {
      remover.disabled = true;
      try {
        await requisitar("../php/roteiros.php", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ acao: "remover", viagem_id: viagem.id, id: passeio.id })
        });
        viagem.roteiro = viagem.roteiro.filter((registro) => registro.id !== passeio.id);
        statusSalvamento.textContent = "Passeio removido e alterações salvas.";
        renderizarPasseios();
      } catch (erro) {
        exibirErro(erro);
        remover.disabled = false;
      }
    });
    item.append(remover);
  });
}

function renderizarCompras() {
  const itens = viagem.compras;
  const comprados = itens.filter((item) => item.comprado).length;
  document.getElementById("shopping-count").textContent = `${comprados}/${itens.length}`;
  listaCompras.replaceChildren();
  if (!itens.length) {
    listaCompras.append(criarElemento("li", "Ainda não há itens na checklist.", "planner-empty"));
    return;
  }

  itens.forEach((produto) => {
    const item = document.createElement("li");
    item.className = `shopping-item${produto.comprado ? " purchased" : ""}`;
    const label = document.createElement("label");
    const checkbox = document.createElement("input");
    checkbox.type = "checkbox";
    checkbox.checked = Boolean(produto.comprado);
    checkbox.disabled = !viagem.responsavel;
    label.append(checkbox, criarElemento("span", produto.nome));
    const quantidade = criarElemento("span", `× ${produto.quantidade}`, "shopping-quantity");
    item.append(label, quantidade);
    listaCompras.append(item);
    if (!viagem.responsavel) return;
    checkbox.addEventListener("change", async () => {
      const estadoAnterior = produto.comprado;
      checkbox.disabled = true;
      try {
        await requisitar("../php/compras.php", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            acao: "marcar",
            viagem_id: viagem.id,
            id: produto.id,
            comprado: checkbox.checked
          })
        });
        produto.comprado = checkbox.checked;
        statusSalvamento.textContent = "Checklist atualizada.";
        renderizarCompras();
      } catch (erro) {
        checkbox.checked = estadoAnterior;
        checkbox.disabled = false;
        exibirErro(erro);
      }
    });
    const remover = criarElemento("button", "×", "remove-item remove-shopping");
    remover.type = "button";
    remover.setAttribute("aria-label", `Remover ${produto.nome} da lista`);
    remover.addEventListener("click", async () => {
      remover.disabled = true;
      try {
        await requisitar("../php/compras.php", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ acao: "remover", viagem_id: viagem.id, id: produto.id })
        });
        viagem.compras = viagem.compras.filter((registro) => registro.id !== produto.id);
        statusSalvamento.textContent = "Item removido e alterações salvas.";
        renderizarCompras();
      } catch (erro) {
        exibirErro(erro);
        remover.disabled = false;
      }
    });
    item.append(remover);
  });
}

async function alterarCompartilhamento(dados, mensagem) {
  const resultado = await requisitar("../php/participantes.php", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ viagem_id: viagem.id, ...dados })
  });
  renderizarParticipantes(resultado.participantes);
  statusCompartilhamento.textContent = mensagem;
}

function renderizarParticipantes(participantes) {
  listaParticipantes.replaceChildren();
  if (!participantes.length) {
    listaParticipantes.append(criarElemento("li", "A viagem ainda não foi compartilhada.", "planner-empty"));
    return;
  }
  participantes.forEach((participante) => {
    const item = criarElemento("li", "", "activity-item");
    const remover = criarElemento("button", "Remover acesso", "remove-item");
    remover.type = "button";
    remover.setAttribute("aria-label", `Remover acesso de ${participante.nome}`);
    remover.addEventListener("click", async () => {
      remover.disabled = true;
      try {
        await alterarCompartilhamento({ acao: "remover", id: participante.id }, "Acesso removido.");
      } catch (erro) {
        statusCompartilhamento.textContent = erro.message;
        remover.disabled = false;
      }
    });
    item.append(criarElemento("span", participante.nome), remover);
    listaParticipantes.append(item);
  });
}

formularioCompartilhar.addEventListener("submit", async (event) => {
  event.preventDefault();
  if (!viagem?.responsavel) return;
  const botao = formularioCompartilhar.querySelector('button[type="submit"]');
  botao.disabled = true;
  try {
    const dados = new FormData(formularioCompartilhar);
    await alterarCompartilhamento({ acao: "adicionar", email: dados.get("email") }, "Viagem compartilhada.");
    formularioCompartilhar.reset();
  } catch (erro) {
    statusCompartilhamento.textContent = erro.message;
  } finally {
    botao.disabled = false;
  }
});

async function carregarViagem() {
  if (!idViagem) {
    document.querySelector(".itinerary-heading h1").textContent = "Não encontramos essa viagem.";
    document.querySelector(".itinerary-heading p:last-child").textContent = "Volte à lista e abra o roteiro de uma viagem salva.";
    formularioPasseio.hidden = true;
    formularioCompras.hidden = true;
    statusSalvamento.textContent = "";
    return;
  }

  try {
    const resultado = await requisitar(`../php/viagens.php?id=${encodeURIComponent(idViagem)}`);
    viagem = resultado.viagem;
    viagem.roteiro = viagem.roteiro || [];
    viagem.compras = viagem.compras || [];
    document.getElementById("trip-summary").textContent =
      `${viagem.nome} · ${viagem.destino} · ${formatarData(viagem.dataInicio)} – ${formatarData(viagem.dataFim)}`;
    const campoDataPasseio = document.getElementById("activity-date");
    campoDataPasseio.min = viagem.dataInicio || "";
    campoDataPasseio.max = viagem.dataFim || "";
    renderizarPasseios();
    renderizarCompras();
    formularioPasseio.hidden = !viagem.responsavel;
    formularioCompras.hidden = !viagem.responsavel;
    statusSalvamento.textContent = viagem.responsavel ? "As alterações são salvas automaticamente."
      : "Somente quem criou a viagem pode alterar o roteiro e a checklist.";
    if (viagem.responsavel) {
      try {
        const resultadoGrupo = await requisitar(`../php/participantes.php?viagem_id=${encodeURIComponent(viagem.id)}`);
        renderizarParticipantes(resultadoGrupo.participantes);
      } catch (erro) {
        statusCompartilhamento.textContent = erro.message;
      } finally {
        const painel = document.getElementById("sharing-card");
        painel.hidden = false;
        if (window.location.hash === "#sharing-card") painel.scrollIntoView();
      }
    }
  } catch (erro) {
    document.querySelector(".itinerary-heading h1").textContent = "Não foi possível carregar essa viagem.";
    document.querySelector(".itinerary-heading p:last-child").textContent = erro.message || "Tente novamente mais tarde.";
    formularioPasseio.hidden = true;
    formularioCompras.hidden = true;
    statusSalvamento.textContent = "";
  }
}

formularioPasseio.addEventListener("submit", async (event) => {
  event.preventDefault();
  if (!viagem?.responsavel) return;
  const botao = formularioPasseio.querySelector('button[type="submit"]');
  botao.disabled = true;
  try {
    const dados = new FormData(formularioPasseio);
    const resultado = await requisitar("../php/roteiros.php", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        acao: "adicionar",
        viagem_id: viagem.id,
        nome: String(dados.get("nome")).trim(),
        data: String(dados.get("data")),
        horario: String(dados.get("horario") || ""),
        observacoes: String(dados.get("observacoes") || "").trim()
      })
    });
    viagem.roteiro.push({
      id: resultado.id,
      nome: String(dados.get("nome")).trim(),
      data: String(dados.get("data")),
      horario: String(dados.get("horario") || ""),
      observacoes: String(dados.get("observacoes") || "").trim()
    });
    statusSalvamento.textContent = "Passeio adicionado ao roteiro.";
    formularioPasseio.reset();
    renderizarPasseios();
  } catch (erro) {
    exibirErro(erro);
  } finally {
    botao.disabled = false;
  }
});

formularioCompras.addEventListener("submit", async (event) => {
  event.preventDefault();
  if (!viagem?.responsavel) return;
  const botao = formularioCompras.querySelector('button[type="submit"]');
  botao.disabled = true;
  try {
    const dados = new FormData(formularioCompras);
    const resultado = await requisitar("../php/compras.php", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        acao: "adicionar",
        viagem_id: viagem.id,
        nome: String(dados.get("nome")).trim(),
        quantidade: Number(dados.get("quantidade"))
      })
    });
    viagem.compras.push({
      id: resultado.id,
      nome: String(dados.get("nome")).trim(),
      quantidade: Number(dados.get("quantidade")),
      comprado: false
    });
    statusSalvamento.textContent = "Item adicionado à checklist.";
    formularioCompras.reset();
    document.getElementById("shopping-quantity").value = "1";
    renderizarCompras();
  } catch (erro) {
    exibirErro(erro);
  } finally {
    botao.disabled = false;
  }
});

carregarViagem();
