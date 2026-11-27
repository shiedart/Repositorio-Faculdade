<?php
require_once __DIR__ . '/_api.php';
$usuarioId = exigirUsuario();
require_once __DIR__ . '/conexao.php';

if ($_SERVER['REQUEST_METHOD'] === 'GET') {
    $viagemId = filter_var($_GET['id'] ?? null, FILTER_VALIDATE_INT);
    if (isset($_GET['id']) && $viagemId === false) {
        responderJson(422, ['sucesso' => false, 'mensagem' => 'Identificador de viagem inválido.']);
    }
    if ($viagemId !== false && $viagemId !== null) {
        $linha = viagemAcessivel($conexao, $viagemId, $usuarioId);
        if (!$linha) {
            responderJson(404, ['sucesso' => false, 'mensagem' => 'Viagem não encontrada.']);
        }
        $consulta = $conexao->prepare(
            'SELECT id, atividade, local, descricao, data_atividade, horario
             FROM roteiros WHERE viagem_id = :id ORDER BY data_atividade, horario, id'
        );
        $consulta->execute(['id' => (int) $viagemId]);
        $roteiro = array_map(static function (array $item): array {
            return [
                'id' => (int) $item['id'],
                'nome' => $item['atividade'],
                'local' => $item['local'],
                'observacoes' => $item['descricao'],
                'data' => $item['data_atividade'],
                'horario' => $item['horario']
            ];
        }, $consulta->fetchAll());
        $consulta = $conexao->prepare(
            'SELECT id, nome, quantidade, comprado FROM compras WHERE viagem_id = :id ORDER BY id'
        );
        $consulta->execute(['id' => (int) $viagemId]);
        $compras = array_map(static function (array $item): array {
            return [
                'id' => (int) $item['id'],
                'nome' => $item['nome'],
                'quantidade' => (int) $item['quantidade'],
                'comprado' => (bool) $item['comprado']
            ];
        }, $consulta->fetchAll());
        $consulta = $conexao->prepare(
            'SELECT nota, comentario, recomendaria, data_avaliacao
             FROM avaliacoes WHERE viagem_id = :viagem_id AND usuario_id = :usuario_id'
        );
        $consulta->execute(['viagem_id' => (int) $viagemId, 'usuario_id' => $usuarioId]);
        $avaliacao = $consulta->fetch();

        $resultado = [
            'id' => (int) $linha['id'],
            'nome' => $linha['nome'],
            'destino' => $linha['destino'],
            'participantes' => (int) $linha['quantidade_pessoas'],
            'dataInicio' => $linha['data_inicio'],
            'dataFim' => $linha['data_fim'],
            'orcamento' => (float) $linha['orcamento_por_pessoa'],
            'transporte' => $linha['transporte'],
            'hospedagem' => $linha['hospedagem'],
            'descricao' => $linha['descricao'],
            'concluida' => $linha['status'] === 'concluida',
            'responsavel' => (int) $linha['usuario_id'] === $usuarioId,
            'roteiro' => $roteiro,
            'compras' => $compras,
            'avaliacao' => $avaliacao ? [
                'nota' => (int) $avaliacao['nota'],
                'comentario' => $avaliacao['comentario'],
                'recomendaria' => (bool) $avaliacao['recomendaria'],
                'data' => $avaliacao['data_avaliacao']
            ] : null
        ];
        responderJson(200, ['sucesso' => true, 'viagem' => $resultado]);
    }

    $consulta = $conexao->prepare(
        'SELECT v.id, v.nome, v.destino, v.quantidade_pessoas, v.data_inicio, v.data_fim,
                v.orcamento_por_pessoa, v.transporte, v.hospedagem, v.descricao, v.status, v.usuario_id,
                (SELECT COUNT(*) FROM roteiros r WHERE r.viagem_id = v.id) AS roteiro_quantidade,
                (SELECT a.nota FROM avaliacoes a WHERE a.viagem_id = v.id AND a.usuario_id = :usuario_avaliacao LIMIT 1) AS avaliacao_nota
         FROM viagens v
         LEFT JOIN participantes p ON p.viagem_id = v.id AND p.usuario_id = :participante
         WHERE v.usuario_id = :usuario_id OR p.id IS NOT NULL ORDER BY v.data_criacao DESC, v.id DESC'
    );
    $consulta->execute(['usuario_avaliacao' => $usuarioId, 'usuario_id' => $usuarioId, 'participante' => $usuarioId]);
    $viagens = array_map(static function (array $linha) use ($usuarioId): array {
        return [
            'id' => (int) $linha['id'],
            'nome' => $linha['nome'],
            'destino' => $linha['destino'],
            'participantes' => (int) $linha['quantidade_pessoas'],
            'dataInicio' => $linha['data_inicio'],
            'dataFim' => $linha['data_fim'],
            'orcamento' => (float) $linha['orcamento_por_pessoa'],
            'transporte' => $linha['transporte'],
            'hospedagem' => $linha['hospedagem'],
            'descricao' => $linha['descricao'],
            'concluida' => $linha['status'] === 'concluida',
            'responsavel' => (int) $linha['usuario_id'] === $usuarioId,
            'roteiroQuantidade' => (int) $linha['roteiro_quantidade'],
            'avaliacao' => $linha['avaliacao_nota'] === null ? null : ['nota' => (int) $linha['avaliacao_nota']]
        ];
    }, $consulta->fetchAll());
    responderJson(200, ['sucesso' => true, 'viagens' => $viagens]);
}

if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    responderJson(405, ['sucesso' => false, 'mensagem' => 'Método não permitido.']);
}

$dados = lerJson();
$acao = campoTexto($dados, 'acao');

if ($acao === 'criar' || $acao === 'atualizar') {
    $nome = campoTexto($dados, 'nome');
    $destino = campoTexto($dados, 'destino');
    $descricao = campoTexto($dados, 'descricao');
    $transporte = campoTexto($dados, 'transporte');
    $hospedagem = campoTexto($dados, 'hospedagem');
    $dataInicio = campoTexto($dados, 'dataInicio');
    $dataFim = campoTexto($dados, 'dataFim');
    $participantes = filter_var($dados['participantes'] ?? null, FILTER_VALIDATE_INT);
    $orcamento = $dados['orcamento'] ?? null;

    if ($nome === '' || tamanhoTexto($nome) > 80 || $destino === '' || tamanhoTexto($destino) > 100 ||
        $descricao === '' || tamanhoTexto($descricao) > 1000 || $transporte === '' ||
        tamanhoTexto($transporte) > 30 || tamanhoTexto($hospedagem) > 120 ||
        !dataIsoValida($dataInicio) || !dataIsoValida($dataFim) || $dataFim < $dataInicio ||
        $participantes === false || $participantes < 1 || $participantes > 100 ||
        !is_numeric($orcamento) || (float) $orcamento < 0 || (float) $orcamento > 99999999.99) {
        responderJson(422, ['sucesso' => false, 'mensagem' => 'Confira os dados da viagem e tente novamente.']);
    }

    if ($acao === 'criar') {
        $consulta = $conexao->prepare(
            'INSERT INTO viagens
             (usuario_id, nome, destino, quantidade_pessoas, data_inicio, data_fim, orcamento_por_pessoa,
              transporte, hospedagem, descricao)
             VALUES (:usuario_id, :nome, :destino, :participantes, :data_inicio, :data_fim, :orcamento,
                     :transporte, :hospedagem, :descricao)'
        );
        $consulta->execute([
            'usuario_id' => $usuarioId,
            'nome' => $nome,
            'destino' => $destino,
            'participantes' => $participantes,
            'data_inicio' => $dataInicio,
            'data_fim' => $dataFim,
            'orcamento' => $orcamento,
            'transporte' => $transporte,
            'hospedagem' => $hospedagem !== '' ? $hospedagem : null,
            'descricao' => $descricao
        ]);
        responderJson(201, ['sucesso' => true, 'id' => (int) $conexao->lastInsertId()]);
    }

    $viagemId = filter_var($dados['id'] ?? null, FILTER_VALIDATE_INT);
    $conexao->beginTransaction();
    $viagem = $viagemId === false ? null : viagemDoUsuario($conexao, $viagemId, $usuarioId, true);
    if (!$viagem) {
        $conexao->rollBack();
        responderJson(404, ['sucesso' => false, 'mensagem' => 'Viagem não encontrada.']);
    }
    if ($viagem['status'] !== 'planejamento') {
        $conexao->rollBack();
        responderJson(409, ['sucesso' => false, 'mensagem' => 'Viagens concluídas não podem ser editadas.']);
    }
    $consulta = $conexao->prepare(
        'SELECT atividade FROM roteiros
         WHERE viagem_id = :id AND (data_atividade < :inicio OR data_atividade > :fim)
         ORDER BY data_atividade, id'
    );
    $consulta->execute(['id' => $viagemId, 'inicio' => $dataInicio, 'fim' => $dataFim]);
    $conflitos = $consulta->fetchAll(PDO::FETCH_COLUMN);
    if ($conflitos) {
        $conexao->rollBack();
        responderJson(409, ['sucesso' => false, 'mensagem' =>
            'Estes passeios ficariam fora do novo período: ' . implode(', ', $conflitos) .
            '. Ajuste as datas da viagem ou recrie os passeios nas datas corretas.']);
    }
    $consulta = $conexao->prepare(
        "UPDATE viagens SET nome = :nome, destino = :destino, quantidade_pessoas = :participantes,
         data_inicio = :data_inicio, data_fim = :data_fim, orcamento_por_pessoa = :orcamento,
         transporte = :transporte, hospedagem = :hospedagem, descricao = :descricao
         WHERE id = :id AND usuario_id = :usuario_id AND status = 'planejamento'"
    );
    $consulta->execute([
        'nome' => $nome,
        'destino' => $destino,
        'participantes' => $participantes,
        'data_inicio' => $dataInicio,
        'data_fim' => $dataFim,
        'orcamento' => $orcamento,
        'transporte' => $transporte,
        'hospedagem' => $hospedagem !== '' ? $hospedagem : null,
        'descricao' => $descricao,
        'id' => (int) $viagemId,
        'usuario_id' => $usuarioId
    ]);
    $conexao->commit();
    responderJson(200, ['sucesso' => true]);
}

if ($acao === 'excluir') {
    $viagemId = filter_var($dados['id'] ?? null, FILTER_VALIDATE_INT);
    if ($viagemId === false || !$viagemDoUsuario($conexao, (int) $viagemId, $usuarioId)) {
        responderJson(404, ['sucesso' => false, 'mensagem' => 'Viagem não encontrada.']);
    }
    $consulta = $conexao->prepare('DELETE FROM viagens WHERE id = :id AND usuario_id = :usuario_id');
    $consulta->execute(['id' => (int) $viagemId, 'usuario_id' => $usuarioId]);
    responderJson(200, ['sucesso' => true]);
}

responderJson(400, ['sucesso' => false, 'mensagem' => 'Ação inválida.']);
