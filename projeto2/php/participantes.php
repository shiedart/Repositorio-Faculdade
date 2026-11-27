<?php
require_once __DIR__ . '/_api.php';
$usuarioId = exigirUsuario();
require_once __DIR__ . '/conexao.php';

$metodo = $_SERVER['REQUEST_METHOD'];
if ($metodo !== 'GET' && $metodo !== 'POST') {
    responderJson(405, ['sucesso' => false, 'mensagem' => 'Método não permitido.']);
}

$dados = $metodo === 'GET' ? $_GET : lerJson();
$viagemId = filter_var($dados['viagem_id'] ?? null, FILTER_VALIDATE_INT);
$alterando = $metodo === 'POST';
if ($alterando) {
    $conexao->beginTransaction();
}
if ($viagemId === false || !viagemDoUsuario($conexao, $viagemId, $usuarioId, $alterando)) {
    if ($alterando) {
        $conexao->rollBack();
    }
    responderJson(404, ['sucesso' => false, 'mensagem' => 'Viagem não encontrada.']);
}

if ($alterando) {
    $acao = campoTexto($dados, 'acao');
    if ($acao === 'adicionar') {
        $email = strtolower(campoTexto($dados, 'email'));
        if (!filter_var($email, FILTER_VALIDATE_EMAIL) || tamanhoTexto($email) > 150) {
            $conexao->rollBack();
            responderJson(422, ['sucesso' => false, 'mensagem' => 'Informe um e-mail válido.']);
        }
        $consulta = $conexao->prepare('SELECT id FROM usuarios WHERE email = :email');
        $consulta->execute(['email' => $email]);
        $participanteId = $consulta->fetchColumn();
        if (!$participanteId || (int) $participanteId === $usuarioId) {
            $conexao->rollBack();
            responderJson(422, ['sucesso' => false, 'mensagem' => 'Informe o e-mail cadastrado de outra pessoa.']);
        }
        $consulta = $conexao->prepare(
            'INSERT INTO participantes (viagem_id, usuario_id) VALUES (:viagem, :pessoa)
             ON DUPLICATE KEY UPDATE data_entrada = data_entrada'
        );
        $consulta->execute(['viagem' => $viagemId, 'pessoa' => $participanteId]);
    } elseif ($acao === 'remover') {
        $participanteId = filter_var($dados['id'] ?? null, FILTER_VALIDATE_INT, ['options' => ['min_range' => 1]]);
        if ($participanteId === false) {
            $conexao->rollBack();
            responderJson(422, ['sucesso' => false, 'mensagem' => 'Participante inválido.']);
        }
        $consulta = $conexao->prepare('DELETE FROM participantes WHERE viagem_id = :viagem AND usuario_id = :pessoa');
        $consulta->execute(['viagem' => $viagemId, 'pessoa' => $participanteId]);
    } else {
        $conexao->rollBack();
        responderJson(400, ['sucesso' => false, 'mensagem' => 'Ação inválida.']);
    }
}

$consulta = $conexao->prepare(
    'SELECT u.id, CONCAT_WS(" ", u.nome, u.sobrenome) AS nome
     FROM participantes p JOIN usuarios u ON u.id = p.usuario_id
     WHERE p.viagem_id = :viagem ORDER BY u.nome, u.sobrenome, u.id'
);
$consulta->execute(['viagem' => $viagemId]);
$participantes = $consulta->fetchAll();
if ($alterando) {
    $conexao->commit();
}
responderJson(200, ['sucesso' => true, 'participantes' => $participantes]);
