<?php
declare(strict_types=1);

header('Content-Type: application/json; charset=utf-8');

set_exception_handler(static function (Throwable $erro): void {
    error_log('Erro na API GoTogether: ' . $erro->getMessage());
    responderJson(500, ['sucesso' => false, 'mensagem' => 'Ocorreu um erro ao processar a solicitação.']);
});

function responderJson(int $status, array $dados): void
{
    http_response_code($status);
    echo json_encode($dados, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
    exit;
}

function lerJson(): array
{
    $dados = json_decode(file_get_contents('php://input'), true);
    return is_array($dados) ? $dados : [];
}

function iniciarSessao(): void
{
    if (session_status() === PHP_SESSION_ACTIVE) {
        return;
    }

    session_set_cookie_params([
        'httponly' => true,
        'secure' => !empty($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off',
        'samesite' => 'Lax',
        'path' => '/'
    ]);
    session_start();
}

function exigirUsuario(): int
{
    iniciarSessao();
    $usuarioId = (int) ($_SESSION['usuario_id'] ?? 0);
    if ($usuarioId < 1) {
        responderJson(401, ['sucesso' => false, 'mensagem' => 'Entre na sua conta para continuar.']);
    }
    return $usuarioId;
}

function campoTexto(array $dados, string $campo): string
{
    $valor = $dados[$campo] ?? '';
    return is_scalar($valor) ? trim((string) $valor) : '';
}

function tamanhoTexto(string $valor): int
{
    $tamanho = iconv_strlen($valor, 'UTF-8');
    return $tamanho === false ? PHP_INT_MAX : $tamanho;
}

function dataIsoValida(string $valor): bool
{
    $data = DateTimeImmutable::createFromFormat('!Y-m-d', $valor);
    return $data !== false && $data->format('Y-m-d') === $valor;
}

function viagemDoUsuario(PDO $conexao, int $viagemId, int $usuarioId, bool $bloquear = false): ?array
{
    $consulta = $conexao->prepare(
        'SELECT id, data_inicio, data_fim, status FROM viagens WHERE id = :id AND usuario_id = :usuario_id'
        . ($bloquear ? ' FOR UPDATE' : '')
    );
    $consulta->execute(['id' => $viagemId, 'usuario_id' => $usuarioId]);
    $viagem = $consulta->fetch();
    return $viagem ?: null;
}

function viagemAcessivel(PDO $conexao, int $viagemId, int $usuarioId, bool $bloquear = false): ?array
{
    $consulta = $conexao->prepare(
        'SELECT v.*
         FROM viagens v
         LEFT JOIN participantes p ON p.viagem_id = v.id AND p.usuario_id = :participante
         WHERE v.id = :id AND (v.usuario_id = :responsavel OR p.id IS NOT NULL)'
        . ($bloquear ? ' FOR UPDATE' : '')
    );
    $consulta->execute(['id' => $viagemId, 'responsavel' => $usuarioId, 'participante' => $usuarioId]);
    return $consulta->fetch() ?: null;
}
