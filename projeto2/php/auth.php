<?php
require_once __DIR__ . '/_api.php';

iniciarSessao();

if ($_SERVER['REQUEST_METHOD'] === 'GET') {
    if (empty($_SESSION['usuario_id'])) {
        responderJson(200, ['sucesso' => true, 'logado' => false]);
    }

    require_once __DIR__ . '/conexao.php';
    $consulta = $conexao->prepare('SELECT nome, email FROM usuarios WHERE id = :id');
    $consulta->execute(['id' => (int) $_SESSION['usuario_id']]);
    $usuario = $consulta->fetch();
    if (!$usuario) {
        $_SESSION = [];
        session_destroy();
        responderJson(200, ['sucesso' => true, 'logado' => false]);
    }

    responderJson(200, ['sucesso' => true, 'logado' => true, 'usuario' => $usuario]);
}

if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    responderJson(405, ['sucesso' => false, 'mensagem' => 'Método não permitido.']);
}

$_SESSION = [];
if (ini_get('session.use_cookies')) {
    $parametros = session_get_cookie_params();
    setcookie(session_name(), '', time() - 42000, $parametros['path'], $parametros['domain'], $parametros['secure'], $parametros['httponly']);
}
session_destroy();
responderJson(200, ['sucesso' => true]);
