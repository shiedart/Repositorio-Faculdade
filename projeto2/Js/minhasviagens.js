"use strict";

const listaViagens = document.querySelector(".viagens");
let viagens = [];
let filtroAtual = "todas";

function criarTexto(tag, texto, classe) {
  const elemento = document.createElement(tag);
  elemento.textContent = texto;
  if (classe) elemento.className = classe;
  return elemento;
}

function formatarData(data) {
  if (!data) return "Data não informada";
  return new Intl.DateTimeFormat("pt-BR", { dateStyle: "medium", timeZone: "UTC" }).format(new Date(`${data}T00:00:00Z`));
}

async function requisitar(url, opcoes) {
  const resposta = await fetch(url, opcoes);
  const resultado = await resposta.json();
  if (resposta.status === 401) {
    window.location.href = "login.html";
    throw new Error(resultado.mensagem);
  }
  if (!resposta.ok || !resultado.sucesso) throw new Error(resultado.mensagem || "Não foi possível acessar as viagens.");
  return resultado;
}

function atualizarContagens() {
  document.querySelector('[data-count="todas"]').textContent = viagens.length;
  document.querySelector('[data-count="planejamento"]').textContent = viagens.filter((viagem) => !viagem.concluida).length;
  document.querySelector('[data-count="concluidas"]').textContent = viagens.filter((viagem) => viagem.concluida).length;
}

function mostrarViagens() {
  listaViagens.replaceChildren();
  atualizarContagens();
  const filtradas = viagens.filter((viagem) =>
    filtroAtual === "todas" || (filtroAtual === "concluidas" ? viagem.concluida : !viagem.concluida)
  );

  if (!filtradas.length) {
    const texto = viagens.length === 0 ? "Você ainda não criou viagens. Comece planejando sua próxima aventura!"
      : filtroAtual === "concluidas" ? "Ainda não há viagens concluídas."
        : "Não há viagens em planejamento.";
    const vazio = criarTexto("p", texto, "empty-state");
    if (filtroAtual !== "concluidas") {
      const link = document.createElement("a");
      link.href = "criarviagem.html";
      link.className = "trip-action";
      link.textContent = "Planejar uma viagem";
      vazio.append(document.createElement("br"), link);
    }
    listaViagens.append(vazio);
    return;
  }

  filtradas.forEach((viagem) => {
    const cartao = document.createElement("article");
    cartao.className = `viagem${viagem.concluida ? " concluida" : ""}`;
    const topo = document.createElement("div");
    topo.className = "trip-card-top";
    topo.append(criarTexto("span", viagem.concluida ? "Concluída" : "Em planejamento", `trip-badge${viagem.concluida ? " done" : ""}`));
    if (!viagem.responsavel) topo.append(criarTexto("span", "Compartilhada", "trip-badge done"));
    cartao.append(topo, criarTexto("h2", viagem.nome), criarTexto("p", `📍 ${viagem.destino}`, "trip-destination"));

    const detalhes = document.createElement("dl");
    detalhes.className = "trip-details-list";
    const campos = [
      ["Datas", `${formatarData(viagem.dataInicio)} – ${formatarData(viagem.dataFim)}`],
      ["Grupo", `${viagem.participantes || 1} ${Number(viagem.participantes) === 1 ? "pessoa" : "pessoas"}`],
      ["Orçamento por pessoa", Number(viagem.orcamento || 0).toLocaleString("pt-BR", { style: "currency", currency: "BRL" })],
      ["Transporte", viagem.transporte || "A definir"]
    ];
    if (viagem.participantes) {
      campos.push(["Estimativa do grupo", (Number(viagem.orcamento || 0) * Number(viagem.participantes)).toLocaleString("pt-BR", { style: "currency", currency: "BRL" })]);
    }
    if (viagem.hospedagem) campos.push(["Hospedagem", viagem.hospedagem]);
    campos.forEach(([rotulo, valor]) => {
      const item = document.createElement("div");
      item.append(criarTexto("dt", rotulo), criarTexto("dd", valor));
      detalhes.append(item);
    });
    cartao.append(detalhes, criarTexto("p", viagem.descricao, "trip-description"));

    const acoes = document.createElement("div");
    acoes.className = "acoes";
    const avaliar = document.createElement("a");
    avaliar.className = "trip-action-button";
    avaliar.href = `avaliar-viagem.html?id=${encodeURIComponent(viagem.id)}`;
    avaliar.textContent = viagem.concluida
      ? (viagem.avaliacao ? `Ver avaliação · ${viagem.avaliacao.nota}/5 ★` : "Avaliar viagem")
      : "Concluir e avaliar";
    if (viagem.responsavel || viagem.concluida) acoes.append(avaliar);

    const avaliacoes = document.createElement("a");
    avaliacoes.className = "trip-edit-link";
    avaliacoes.href = `avaliacao-viagem.html?id=${encodeURIComponent(viagem.id)}`;
    avaliacoes.textContent = "Avaliações";
    acoes.append(avaliacoes);

    const roteiro = document.createElement("a");
    roteiro.className = "trip-edit-link";
    roteiro.href = `roteiro-viagem.html?id=${encodeURIComponent(viagem.id)}`;
    roteiro.textContent = `Roteiro (${viagem.roteiroQuantidade || 0})`;
    acoes.append(roteiro);
    if (viagem.responsavel) {
      const compartilhar = criarTexto("a", "Compartilhar", "trip-edit-link");
      compartilhar.href = `${roteiro.href}#sharing-card`;
      acoes.append(compartilhar);
    }

    if (viagem.responsavel && !viagem.concluida) {
      const editar = document.createElement("a");
      editar.className = "trip-edit-link";
      editar.href = `criarviagem.html?editar=${encodeURIComponent(viagem.id)}`;
      editar.textContent = "Editar";
      acoes.append(editar);
    }

    const apagar = criarTexto("button", "Apagar", "apagar");
    apagar.type = "button";
    apagar.addEventListener("click", async () => {
      if (!window.confirm(`Apagar “${viagem.nome}”? Esta ação não pode ser desfeita.`)) return;
      apagar.disabled = true;
      try {
        await requisitar("../php/viagens.php", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ acao: "excluir", id: viagem.id })
        });
        viagens = viagens.filter((item) => item.id !== viagem.id);
        mostrarViagens();
      } catch (erro) {
        window.alert(erro.message || "Não foi possível apagar a viagem.");
        apagar.disabled = false;
      }
    });
    if (viagem.responsavel) acoes.append(apagar);
    cartao.append(acoes);
    listaViagens.append(cartao);
  });
}

document.querySelectorAll("[data-filter]").forEach((botao) => {
  botao.addEventListener("click", () => {
    filtroAtual = botao.dataset.filter;
    document.querySelectorAll("[data-filter]").forEach((aba) => aba.setAttribute("aria-pressed", String(aba === botao)));
    mostrarViagens();
  });
});

const parametros = new URLSearchParams(window.location.search);
if (parametros.get("criada") === "1" || parametros.get("atualizada") === "1" || parametros.get("concluida") === "1") {
  const textoAviso = parametros.get("atualizada") === "1" ? "Alterações salvas no planejamento."
    : parametros.get("concluida") === "1" ? "Viagem concluída. Obrigado por registrar sua experiência!"
      : "Viagem salva! Ela já está disponível no seu planejamento.";
  const aviso = criarTexto("p", textoAviso, "trip-notice");
  document.querySelector(".trips-heading").after(aviso);
}

async function carregarViagens() {
  try {
    const resultado = await requisitar("../php/viagens.php");
    viagens = resultado.viagens;
    mostrarViagens();
  } catch (erro) {
    if (erro.message) listaViagens.replaceChildren(criarTexto("p", erro.message, "empty-state"));
  }
}

carregarViagens();
