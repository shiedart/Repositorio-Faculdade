"use strict";

const idViagem = new URLSearchParams(window.location.search).get("id");
let viagem = null;
let selectedRating = 0;
let reviews = [];

const starButtons = [...document.querySelectorAll(".star-button")];
const ratingLabel = document.getElementById("rating-label");
const commentInput = document.getElementById("comment");
const form = document.getElementById("review-form");
const formError = document.getElementById("form-error");
const charCount = document.getElementById("char-count");
const reviewsList = document.getElementById("reviews-list");
const averageScore = document.getElementById("average-score");
const reviewCount = document.getElementById("review-count");
const successMessage = document.getElementById("success-message");
const tripMessage = document.getElementById("trip-message");
const submitButton = form.querySelector('button[type="submit"]');
const reviewCard = document.querySelector(".review-form-card");
const contentGrid = document.querySelector(".content-grid");

const ratingDescriptions = {
  1: "1 de 5 estrelas — Ruim",
  2: "2 de 5 estrelas — Poderia melhorar",
  3: "3 de 5 estrelas — Boa",
  4: "4 de 5 estrelas — Muito boa",
  5: "5 de 5 estrelas — Excelente"
};

async function requisitar(url, opcoes) {
  const resposta = await fetch(url, opcoes);
  const resultado = await resposta.json();
  if (resposta.status === 401) {
    window.location.href = "login.html";
    throw new Error(resultado.mensagem);
  }
  if (!resposta.ok || !resultado.sucesso) throw new Error(resultado.mensagem || "Não foi possível carregar as avaliações.");
  return resultado;
}

function paintStars(rating, preview = false) {
  starButtons.forEach((button) => {
    const value = Number(button.dataset.rating);
    button.classList.toggle("selected", !preview && value <= selectedRating);
    button.classList.toggle("preview", preview && value <= rating);
    button.setAttribute("aria-pressed", String(value === selectedRating));
  });
}

function criarTexto(tag, texto, classe) {
  const elemento = document.createElement(tag);
  elemento.textContent = texto;
  if (classe) elemento.className = classe;
  return elemento;
}

function formatarData(valor) {
  if (!valor) return "Data não informada";
  const data = new Date(valor.replace(" ", "T"));
  return new Intl.DateTimeFormat("pt-BR", { dateStyle: "medium" }).format(data);
}

starButtons.forEach((button) => {
  button.addEventListener("click", () => {
    selectedRating = Number(button.dataset.rating);
    paintStars(selectedRating);
    ratingLabel.textContent = ratingDescriptions[selectedRating];
    formError.textContent = "";
  });
  button.addEventListener("mouseenter", () => paintStars(Number(button.dataset.rating), true));
  button.addEventListener("focus", () => paintStars(Number(button.dataset.rating), true));
});
document.querySelector(".rating-picker").addEventListener("mouseleave", () => paintStars(selectedRating));
document.querySelector(".rating-picker").addEventListener("focusout", () => {
  window.setTimeout(() => {
    if (!document.querySelector(".rating-picker").contains(document.activeElement)) paintStars(selectedRating);
  }, 0);
});

commentInput.addEventListener("input", () => {
  charCount.textContent = `${commentInput.value.length}/${commentInput.maxLength}`;
  if (commentInput.value.trim()) formError.textContent = "";
});

function renderReviews() {
  reviewsList.replaceChildren();
  if (!reviews.length) {
    reviewsList.appendChild(criarTexto("p", "Ainda não há avaliações para esta viagem.", "empty-state"));
  } else {
    reviews.forEach((review) => {
      const item = document.createElement("article");
      item.className = "review-item";
      const avatar = criarTexto("div", review.nome.split(/\s+/).slice(0, 2).map((parte) => parte.charAt(0)).join("").toLocaleUpperCase("pt-BR"), "avatar avatar-review");
      avatar.setAttribute("aria-hidden", "true");
      const person = document.createElement("div");
      person.className = "review-person";
      person.append(criarTexto("strong", review.nome));

      const body = document.createElement("div");
      body.className = "review-body";
      const meta = document.createElement("div");
      meta.className = "review-meta";
      const stars = criarTexto("span", "★".repeat(review.nota) + "☆".repeat(5 - review.nota), "review-stars");
      stars.setAttribute("aria-label", `${review.nota} de 5 estrelas`);
      meta.append(stars, criarTexto("span", formatarData(review.data), "review-date"));
      body.append(meta);
      if (review.comentario) body.append(criarTexto("p", review.comentario, "review-comment"));
      if (!review.recomendaria) body.append(criarTexto("p", "Não recomendaria esta viagem.", "review-comment"));
      item.append(avatar, person, body);
      reviewsList.appendChild(item);
    });
  }

  const average = reviews.length ? reviews.reduce((sum, review) => sum + review.nota, 0) / reviews.length : 0;
  averageScore.textContent = reviews.length
    ? average.toLocaleString("pt-BR", { minimumFractionDigits: 1, maximumFractionDigits: 1 })
    : "—";
  reviewCount.textContent = String(reviews.length);
}

function atualizarSituacao() {
  const status = document.querySelector(".trip-status");
  status.textContent = viagem.concluida ? "Viagem concluída" : "Em planejamento";
  status.hidden = false;
  reviewCard.hidden = !viagem.responsavel && !viagem.concluida;
  contentGrid.classList.toggle("reviews-only", reviewCard.hidden);
  tripMessage.textContent = reviewCard.hidden ? "As avaliações serão abertas quando a viagem for concluída." : "";
  tripMessage.hidden = !reviewCard.hidden;
  submitButton.textContent = !viagem.concluida ? "Concluir e avaliar"
    : viagem.avaliacao ? "Atualizar avaliação" : "Enviar avaliação";
}

async function carregarAvaliacoes() {
  if (!idViagem) {
    document.getElementById("trip-name").textContent = "Viagem não selecionada";
    tripMessage.textContent = "Volte à lista e escolha uma viagem para ver as avaliações.";
    return;
  }

  try {
    const [resultadoViagem, resultadoAvaliacoes] = await Promise.all([
      requisitar(`../php/viagens.php?id=${encodeURIComponent(idViagem)}`),
      requisitar(`../php/avaliacoes.php?viagem_id=${encodeURIComponent(idViagem)}`)
    ]);
    viagem = resultadoViagem.viagem;
    reviews = resultadoAvaliacoes.avaliacoes;
    document.getElementById("trip-name").textContent = viagem.nome;
    document.querySelector(".trip-meta").hidden = false;
    document.querySelector(".trip-meta span:first-child").textContent =
      `${viagem.destino} · ${viagem.dataInicio} a ${viagem.dataFim}`;
    document.querySelector(".trip-meta span:nth-child(3)").textContent =
      `${viagem.participantes} participantes`;

    if (viagem.avaliacao) {
      selectedRating = viagem.avaliacao.nota;
      commentInput.value = viagem.avaliacao.comentario || "";
      document.getElementById("recommend-trip").checked = Boolean(viagem.avaliacao.recomendaria);
      charCount.textContent = `${commentInput.value.length}/${commentInput.maxLength}`;
      ratingLabel.textContent = ratingDescriptions[selectedRating];
    }
    paintStars(selectedRating);
    atualizarSituacao();
    renderReviews();
    contentGrid.hidden = false;
    document.querySelector(".reviews-card").hidden = false;
  } catch (erro) {
    document.getElementById("trip-name").textContent = "Não foi possível carregar esta viagem";
    tripMessage.textContent = erro.message || "Tente novamente mais tarde.";
  }
}

form.addEventListener("submit", async (event) => {
  event.preventDefault();
  formError.textContent = "";
  successMessage.hidden = true;
  if (!viagem) return;
  if (selectedRating < 1 || selectedRating > 5) {
    formError.textContent = "Selecione uma nota de 1 a 5 estrelas.";
    ratingLabel.textContent = "Você ainda não selecionou uma nota";
    return;
  }

  submitButton.disabled = true;
  try {
    const concluindo = !viagem.concluida;
    const resultado = await requisitar("../php/avaliacoes.php", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        acao: concluindo ? "concluir_avaliar" : "salvar",
        viagem_id: viagem.id,
        nota: selectedRating,
        comentario: commentInput.value.trim(),
        recomendaria: document.getElementById("recommend-trip").checked
      })
    });
    reviews = resultado.avaliacoes;
    viagem.concluida = true;
    viagem.avaliacao = { nota: selectedRating };
    atualizarSituacao();
    renderReviews();
    successMessage.querySelector("p").textContent = concluindo
      ? "A viagem foi concluída e sua avaliação foi registrada." : "Sua avaliação foi registrada.";
    successMessage.hidden = false;
    successMessage.scrollIntoView({ behavior: "smooth", block: "nearest" });
  } catch (erro) {
    formError.textContent = erro.message || "Não foi possível salvar sua avaliação.";
  } finally {
    submitButton.disabled = false;
  }
});

carregarAvaliacoes();
