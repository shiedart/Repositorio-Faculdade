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

if ($acao === 'adicionar') {
    $nome = campoTexto($dados, 'nome');
    $data = campoTexto($dados, 'data');
    $horario = campoTexto($dados, 'horario');
    $observacoes = campoTexto($dados, 'observacoes');
    if ($nome === '' || tamanhoTexto($nome) > 150 || !dataIsoValida($data) ||
        ($horario !== '' && !preg_match('/^(?:[01]\d|2[0-3]):[0-5]\d$/', $horario)) ||
        tamanhoTexto($observacoes) > 240) {
        responderJson(422, ['sucesso' => false, 'mensagem' => 'Confira os dados do passeio.']);
    }
    $conexao->beginTransaction();
    $viagem = viagemDoUsuario($conexao, $viagemId, $usuarioId, true);
    if (!$viagem) {
        $conexao->rollBack();
        responderJson(404, ['sucesso' => false, 'mensagem' => 'Viagem não encontrada.']);
    }
    if ($data < $viagem['data_inicio'] || $data > $viagem['data_fim']) {
        $conexao->rollBack();
        responderJson(422, ['sucesso' => false, 'mensagem' => 'A data do passeio deve estar dentro do período da viagem.']);
    }
    $consulta = $conexao->prepare(
        'INSERT INTO roteiros (viagem_id, atividade, descricao, data_atividade, horario)
         VALUES (:viagem_id, :atividade, :descricao, :data, :horario)'
    );
    $consulta->execute([
        'viagem_id' => (int) $viagemId,
        'atividade' => $nome,
        'descricao' => $observacoes !== '' ? $observacoes : null,
        'data' => $data,
        'horario' => $horario !== '' ? $horario : null
    ]);
    $id = (int) $conexao->lastInsertId();
    $conexao->commit();
    responderJson(201, ['sucesso' => true, 'id' => $id]);
}

if ($acao === 'remover') {
    $roteiroId = filter_var($dados['id'] ?? null, FILTER_VALIDATE_INT);
    if ($roteiroId === false) {
        responderJson(422, ['sucesso' => false, 'mensagem' => 'Passeio inválido.']);
    }
    $consulta = $conexao->prepare('DELETE FROM roteiros WHERE id = :id AND viagem_id = :viagem_id');
    $consulta->execute(['id' => (int) $roteiroId, 'viagem_id' => (int) $viagemId]);
    if ($consulta->rowCount() === 0) {
        responderJson(404, ['sucesso' => false, 'mensagem' => 'Passeio não encontrado.']);
    }
    responderJson(200, ['sucesso' => true]);
}

responderJson(400, ['sucesso' => false, 'mensagem' => 'Ação inválida.']);
