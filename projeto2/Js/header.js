"use strict";

const cabecalho = document.querySelector(".site-header");
let ultimaPosicao = window.scrollY;
let aguardandoAtualizacao = false;

function atualizarCabecalho() {
  const posicaoAtual = window.scrollY;
  const descendo = posicaoAtual > ultimaPosicao;
  const passouDoTopo = posicaoAtual > cabecalho.offsetHeight;

  cabecalho.classList.toggle("is-hidden", descendo && passouDoTopo);
  cabecalho.classList.toggle("scrolled", passouDoTopo);
  ultimaPosicao = posicaoAtual;
  aguardandoAtualizacao = false;
}

if (cabecalho) {
  window.addEventListener("scroll", () => {
    if (!aguardandoAtualizacao) {
      window.requestAnimationFrame(atualizarCabecalho);
      aguardandoAtualizacao = true;
    }
  }, { passive: true });

  const acoes = cabecalho.querySelector('.nav-actions');
  const marca = cabecalho.querySelector('.brand');
  if (acoes && marca) {

    const baseProjeto = new URL('.', new URL(marca.getAttribute('href'), window.location.href));
    const endpointAuth = new URL('php/auth.php', baseProjeto);
    const endpointPerfil = new URL('html/perfil.html', baseProjeto);

    fetch(endpointAuth, { credentials: 'same-origin' })
      .then((resposta) => resposta.json())
      .then((resultado) => {
        if (!resultado.sucesso || !resultado.logado) return;
        const usuario = resultado.usuario;
        acoes.querySelectorAll('a').forEach((link) => {
          if (/login\.html|cadastro\.html/.test(link.href)) link.remove();
        });

        if (!acoes.querySelector('.profile-link')) {
          const perfil = document.createElement('a');
          perfil.className = 'profile-link';
          perfil.href = endpointPerfil.href;
          perfil.textContent = 'Meu perfil';
          acoes.append(perfil);
        }

        const saudacao = document.createElement('span');
        saudacao.className = 'account-greeting';
        saudacao.textContent = `Olá, ${usuario.nome}`;
        saudacao.setAttribute('aria-label', `Conectado como ${usuario.nome}`);

        const sair = document.createElement('button');
        sair.className = 'logout-btn';
        sair.type = 'button';
        sair.textContent = 'Sair';
        sair.addEventListener('click', async () => {
          sair.disabled = true;
          try {
            const resposta = await fetch(endpointAuth, { method: 'POST', credentials: 'same-origin' });
            const resultadoLogout = await resposta.json();
            if (!resposta.ok || !resultadoLogout.sucesso) throw new Error('Não foi possível encerrar a sessão.');
            window.location.reload();
          } catch (erro) {
            window.alert(erro.message || 'Não foi possível encerrar a sessão. Tente novamente.');
            sair.disabled = false;
          }
        });

        acoes.append(saudacao, sair);
      })
      .catch((erro) => console.error('Não foi possível verificar a sessão GoTogether:', erro));
  }
}
