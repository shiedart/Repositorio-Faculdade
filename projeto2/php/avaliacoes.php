<?php
require_once __DIR__ . '/_api.php';
$usuarioId = exigirUsuario();
require_once __DIR__ . '/conexao.php';

function listarAvaliacoes(PDO $conexao, int $viagemId): array
{
    $consulta = $conexao->prepare(
        'SELECT a.nota, a.comentario, a.recomendaria, a.data_avaliacao, u.nome, u.sobrenome
         FROM avaliacoes a JOIN usuarios u ON u.id = a.usuario_id
         WHERE a.viagem_id = :viagem_id ORDER BY a.data_avaliacao DESC'
    );
    $consulta->execute(['viagem_id' => $viagemId]);
    return array_map(static function (array $linha): array {
        return [
            'nota' => (int) $linha['nota'],
            'comentario' => $linha['comentario'],
            'recomendaria' => (bool) $linha['recomendaria'],
            'data' => $linha['data_avaliacao'],
            'nome' => $linha['nome'] . ' ' . $linha['sobrenome']
        ];
    }, $consulta->fetchAll());
}

if ($_SERVER['REQUEST_METHOD'] === 'GET') {
    $viagemId = filter_var($_GET['viagem_id'] ?? null, FILTER_VALIDATE_INT);
    if ($viagemId === false || !viagemAcessivel($conexao, $viagemId, $usuarioId)) {
        responderJson(404, ['sucesso' => false, 'mensagem' => 'Viagem não encontrada.']);
    }
    responderJson(200, ['sucesso' => true, 'avaliacoes' => listarAvaliacoes($conexao, $viagemId)]);
}

if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    responderJson(405, ['sucesso' => false, 'mensagem' => 'Método não permitido.']);
}

$dados = lerJson();
$acao = campoTexto($dados, 'acao');
$viagemId = filter_var($dados['viagem_id'] ?? null, FILTER_VALIDATE_INT);
if ($viagemId === false) {
    responderJson(404, ['sucesso' => false, 'mensagem' => 'Viagem não encontrada.']);
}

if ($acao === 'concluir') {
    if (!viagemDoUsuario($conexao, $viagemId, $usuarioId)) {
        responderJson(404, ['sucesso' => false, 'mensagem' => 'Viagem não encontrada.']);
    }
    $consulta = $conexao->prepare("UPDATE viagens SET status = 'concluida' WHERE id = :id AND usuario_id = :usuario_id");
    $consulta->execute(['id' => (int) $viagemId, 'usuario_id' => $usuarioId]);
    responderJson(200, ['sucesso' => true]);
}

if ($acao !== 'salvar' && $acao !== 'concluir_avaliar') {
    responderJson(400, ['sucesso' => false, 'mensagem' => 'Ação inválida.']);
}
$nota = filter_var($dados['nota'] ?? null, FILTER_VALIDATE_INT);
$comentario = campoTexto($dados, 'comentario');
$recomendaria = filter_var($dados['recomendaria'] ?? false, FILTER_VALIDATE_BOOLEAN, FILTER_NULL_ON_FAILURE);
if ($nota === false || $nota < 1 || $nota > 5 || tamanhoTexto($comentario) > 600 || $recomendaria === null) {
    responderJson(422, ['sucesso' => false, 'mensagem' => 'Confira a nota e o comentário da avaliação.']);
}

try {
    $conexao->beginTransaction();
    $viagem = viagemAcessivel($conexao, $viagemId, $usuarioId, true);
    $concluindo = $acao === 'concluir_avaliar';
    if (!$viagem || ($concluindo && (int) $viagem['usuario_id'] !== $usuarioId)) {
        $conexao->rollBack();
        responderJson(404, ['sucesso' => false, 'mensagem' => 'Viagem não encontrada.']);
    }
    if (!$concluindo && $viagem['status'] !== 'concluida') {
        $conexao->rollBack();
        responderJson(409, ['sucesso' => false, 'mensagem' => 'A viagem precisa ser concluída antes de receber avaliações.']);
    }
    $consulta = $conexao->prepare(
        'INSERT INTO avaliacoes (viagem_id, usuario_id, nota, comentario, recomendaria)
         VALUES (:viagem_id, :usuario_id, :nota, :comentario, :recomendaria)
         ON DUPLICATE KEY UPDATE nota = VALUES(nota), comentario = VALUES(comentario),
                                 recomendaria = VALUES(recomendaria), data_avaliacao = CURRENT_TIMESTAMP'
    );
    $consulta->execute([
        'viagem_id' => (int) $viagemId,
        'usuario_id' => $usuarioId,
        'nota' => $nota,
        'comentario' => $comentario !== '' ? $comentario : null,
        'recomendaria' => (int) $recomendaria
    ]);
    if ($concluindo) {
        $consulta = $conexao->prepare("UPDATE viagens SET status = 'concluida' WHERE id = :id AND usuario_id = :usuario_id");
        $consulta->execute(['id' => $viagemId, 'usuario_id' => $usuarioId]);
    }
    $avaliacoes = listarAvaliacoes($conexao, $viagemId);
    $conexao->commit();
    responderJson(200, ['sucesso' => true, 'avaliacoes' => $avaliacoes]);
} catch (PDOException $erro) {
    if ($conexao->inTransaction()) {
        $conexao->rollBack();
    }
    error_log('Erro ao salvar avaliação GoTogether: ' . $erro->getMessage());
    responderJson(500, ['sucesso' => false, 'mensagem' => 'Não foi possível salvar a avaliação agora.']);
}
