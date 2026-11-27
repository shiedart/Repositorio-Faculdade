<?php
require_once __DIR__ . '/_api.php';
$usuarioId = exigirUsuario();
require_once __DIR__ . '/conexao.php';
$dados = lerJson();
$acao = campoTexto($dados, 'acao');
$viagemId = filter_var($dados['viagem_id'] ?? null, FILTER_VALIDATE_INT);
if ($viagemId === false || !viagemDoUsuario($conexao, (int) $viagemId, $usuarioId)) {
    responderJson(404, ['sucesso' => false, 'mensagem' => 'Viagem não encontrada.']);
}

if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    responderJson(405, ['sucesso' => false, 'mensagem' => 'Método não permitido.']);
}

$itemId = filter_var($dados['id'] ?? null, FILTER_VALIDATE_INT);
if ($acao === 'adicionar') {
    $nome = campoTexto($dados, 'nome');
    $quantidade = filter_var($dados['quantidade'] ?? null, FILTER_VALIDATE_INT);
    if ($nome === '' || tamanhoTexto($nome) > 100 || $quantidade === false || $quantidade < 1 || $quantidade > 999) {
        responderJson(422, ['sucesso' => false, 'mensagem' => 'Confira o nome e a quantidade do item.']);
    }
    $consulta = $conexao->prepare(
        'INSERT INTO compras (viagem_id, nome, quantidade) VALUES (:viagem_id, :nome, :quantidade)'
    );
    $consulta->execute(['viagem_id' => (int) $viagemId, 'nome' => $nome, 'quantidade' => $quantidade]);
    responderJson(201, ['sucesso' => true, 'id' => (int) $conexao->lastInsertId()]);
}

if ($itemId === false) {
    responderJson(422, ['sucesso' => false, 'mensagem' => 'Item inválido.']);
}
if ($acao === 'marcar') {
    $comprado = filter_var($dados['comprado'] ?? null, FILTER_VALIDATE_BOOLEAN, FILTER_NULL_ON_FAILURE);
    if ($comprado === null) {
        responderJson(422, ['sucesso' => false, 'mensagem' => 'Estado do item inválido.']);
    }
    $consulta = $conexao->prepare(
        'UPDATE compras SET comprado = :comprado WHERE id = :id AND viagem_id = :viagem_id'
    );
    $consulta->execute(['comprado' => (int) $comprado, 'id' => (int) $itemId, 'viagem_id' => (int) $viagemId]);
} elseif ($acao === 'remover') {
    $consulta = $conexao->prepare('DELETE FROM compras WHERE id = :id AND viagem_id = :viagem_id');
    $consulta->execute(['id' => (int) $itemId, 'viagem_id' => (int) $viagemId]);
} else {
    responderJson(400, ['sucesso' => false, 'mensagem' => 'Ação inválida.']);
}

if ($consulta->rowCount() === 0) {
    $consulta = $conexao->prepare('SELECT id FROM compras WHERE id = :id AND viagem_id = :viagem_id');
    $consulta->execute(['id' => (int) $itemId, 'viagem_id' => (int) $viagemId]);
    if ($consulta->fetch()) {
        responderJson(200, ['sucesso' => true]);
    }
    responderJson(404, ['sucesso' => false, 'mensagem' => 'Item não encontrado.']);
}
responderJson(200, ['sucesso' => true]);
