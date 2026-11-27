'use strict';

const formPerfil = document.getElementById('form-perfil');
const statusPerfil = document.getElementById('profile-status');
const camposEditaveis = ['nome', 'sobrenome', 'email', 'celular'];
let dadosOriginais = {};

async function requisitar(opcoes) {
  const resposta = await fetch('../php/perfil.php', opcoes);
  const resultado = await resposta.json();
  if (resposta.status === 401) {
    window.location.replace('login.html');
    throw new Error(resultado.mensagem);
  }
  if (!resposta.ok || !resultado.sucesso) throw new Error(resultado.mensagem || 'Não foi possível carregar o perfil.');
  return resultado;
}

async function carregarPerfil() {
  try {
    const resultado = await requisitar();
    dadosOriginais = resultado.usuario;
    ['nome', 'sobrenome', 'email', 'celular', 'cidade', 'uf'].forEach((id) => {
      document.getElementById(id).value = dadosOriginais[id] || '';
    });
    document.getElementById('profile-avatar').textContent =
      (dadosOriginais.nome || 'G').charAt(0).toLocaleUpperCase('pt-BR');
  } catch (error) {
    statusPerfil.textContent = error.message || 'Não foi possível carregar seus dados.';
    formPerfil.hidden = true;
  }
}

function encerrarEdicao() {
  camposEditaveis.forEach((id) => {
    document.getElementById(id).disabled = true;
    document.getElementById(id).value = dadosOriginais[id] || '';
  });
  document.getElementById('edit-profile').hidden = false;
  document.getElementById('cancel-edit').hidden = true;
  document.getElementById('save-profile').hidden = true;
}

document.getElementById('edit-profile').addEventListener('click', () => {
  camposEditaveis.forEach((id) => { document.getElementById(id).disabled = false; });
  document.getElementById('edit-profile').hidden = true;
  document.getElementById('cancel-edit').hidden = false;
  document.getElementById('save-profile').hidden = false;
  statusPerfil.textContent = '';
  document.getElementById('nome').focus();
});

document.getElementById('cancel-edit').addEventListener('click', () => {
  encerrarEdicao();
  statusPerfil.textContent = 'Alterações canceladas.';
});

formPerfil.addEventListener('submit', async (event) => {
  event.preventDefault();
  const email = document.getElementById('email').value.trim();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    statusPerfil.textContent = 'Informe um e-mail válido.';
    document.getElementById('email').focus();
    return;
  }

  const atualizado = {};
  camposEditaveis.forEach((id) => { atualizado[id] = document.getElementById(id).value.trim(); });
  const botaoSalvar = document.getElementById('save-profile');
  botaoSalvar.disabled = true;
  try {
    const resultado = await requisitar({
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(atualizado)
    });
    dadosOriginais = { ...dadosOriginais, ...atualizado };
    document.getElementById('profile-avatar').textContent =
      (atualizado.nome || 'G').charAt(0).toLocaleUpperCase('pt-BR');
    statusPerfil.textContent = resultado.mensagem;
    encerrarEdicao();
  } catch (error) {
    statusPerfil.textContent = error.message || 'Não foi possível salvar as alterações. Tente novamente.';
  } finally {
    botaoSalvar.disabled = false;
  }
});

carregarPerfil();
