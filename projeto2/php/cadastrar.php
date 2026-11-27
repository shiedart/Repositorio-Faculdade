<?php
require_once __DIR__ . '/_api.php';
header('Content-Type: application/json; charset=utf-8');

function responder(int $status, bool $sucesso, string $mensagem): void {
    http_response_code($status);
    echo json_encode(['sucesso' => $sucesso, 'mensagem' => $mensagem], JSON_UNESCAPED_UNICODE);
    exit;
}

if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    responder(405, false, 'Método não permitido.');
}

require_once __DIR__ . '/conexao.php';

$postTexto = static function (string $campo): string {
    $valor = $_POST[$campo] ?? '';
    return is_string($valor) ? trim($valor) : '';
};

$nome = $postTexto('nome');
$sobrenome = $postTexto('sobrenome');
$cpf = preg_replace('/\D/', '', $postTexto('cpf'));
$nascimento = $postTexto('nascimento');
$genero = $postTexto('genero');
$celular = $postTexto('celular');
$cep = $postTexto('cep');
$logradouro = $postTexto('logradouro');
$numero = $postTexto('numero');
$complemento = $postTexto('complemento');
$bairro = $postTexto('bairro');
$cidade = $postTexto('cidade');
$uf = strtoupper($postTexto('uf'));
$email = strtolower($postTexto('email'));
$senha = is_string($_POST['senha'] ?? null) ? $_POST['senha'] : '';
$confirmarSenha = is_string($_POST['confirmarSenha'] ?? null) ? $_POST['confirmarSenha'] : '';

$dataNascimentoValida = preg_match('/^\d{4}-\d{2}-\d{2}$/', $nascimento) === 1;
if ($dataNascimentoValida) {
    $dataNascimento = DateTimeImmutable::createFromFormat('!Y-m-d', $nascimento);
    $dataNascimentoValida = $dataNascimento !== false &&
        $dataNascimento->format('Y-m-d') === $nascimento &&
        $dataNascimento <= new DateTimeImmutable('today') &&
        $dataNascimento >= new DateTimeImmutable('-100 years');
}

$cpfValido = static function (string $valor): bool {
    if (strlen($valor) !== 11 || preg_match('/^(\d)\1{10}$/', $valor)) {
        return false;
    }
    for ($posicao = 9; $posicao <= 10; $posicao++) {
        $soma = 0;
        for ($indice = 0; $indice < $posicao; $indice++) {
            $soma += (int) $valor[$indice] * ($posicao + 1 - $indice);
        }
        $digito = ($soma * 10) % 11;
        if ($digito === 10) {
            $digito = 0;
        }
        if ($digito !== (int) $valor[$posicao]) {
            return false;
        }
    }
    return true;
};

if (
    !$nome || tamanhoTexto($nome) > 100 || !$sobrenome || tamanhoTexto($sobrenome) > 100 ||
    !$cpfValido($cpf) || !$dataNascimentoValida || !$genero || tamanhoTexto($genero) > 30 ||
    strlen(preg_replace('/\D/', '', $celular)) !== 11 ||
    tamanhoTexto($celular) > 20 || strlen(preg_replace('/\D/', '', $cep)) !== 8 ||
    !$logradouro || tamanhoTexto($logradouro) > 150 || !$numero || tamanhoTexto($numero) > 10 ||
    tamanhoTexto($complemento) > 100 || !$bairro || tamanhoTexto($bairro) > 100 ||
    !$cidade || tamanhoTexto($cidade) > 100 || !preg_match('/^[A-Z]{2}$/', $uf) ||
    !filter_var($email, FILTER_VALIDATE_EMAIL) || tamanhoTexto($email) > 150
) {
    responder(422, false, 'Preencha corretamente todos os campos obrigatórios.');
}

if ($senha !== $confirmarSenha) {
    responder(422, false, 'As senhas não coincidem.');
}

if (
    strlen($senha) < 8 ||
    !preg_match('/\p{Lu}/u', $senha) ||
    !preg_match('/\p{Ll}/u', $senha) ||
    !preg_match('/[0-9]/', $senha) ||
    !preg_match('/[^\p{L}\p{N}\s]/u', $senha)
) {
    responder(422, false, 'A senha deve ter pelo menos 8 caracteres, com maiúscula, minúscula, número e caractere especial.');
}

try {
    $conexao->beginTransaction();

    $verificar = $conexao->prepare('SELECT id FROM usuarios WHERE email = :email OR cpf = :cpf LIMIT 1');
    $verificar->execute(['email' => $email, 'cpf' => $cpf]);

    if ($verificar->fetch()) {
        $conexao->rollBack();
        responder(409, false, 'Este e-mail ou CPF já está cadastrado.');
    }

    $senhaHash = password_hash($senha, PASSWORD_DEFAULT);

    $inserirUsuario = $conexao->prepare(
        'INSERT INTO usuarios (nome, sobrenome, cpf, nascimento, genero, celular, email, senha)
         VALUES (:nome, :sobrenome, :cpf, :nascimento, :genero, :celular, :email, :senha)'
    );
    $inserirUsuario->execute([
        'nome' => $nome,
        'sobrenome' => $sobrenome,
        'cpf' => $cpf,
        'nascimento' => $nascimento,
        'genero' => $genero,
        'celular' => $celular,
        'email' => $email,
        'senha' => $senhaHash
    ]);

    $usuarioId = (int) $conexao->lastInsertId();

    $inserirEndereco = $conexao->prepare(
        'INSERT INTO enderecos (usuario_id, cep, logradouro, numero, complemento, bairro, cidade, uf)
         VALUES (:usuario_id, :cep, :logradouro, :numero, :complemento, :bairro, :cidade, :uf)'
    );
    $inserirEndereco->execute([
        'usuario_id' => $usuarioId,
        'cep' => $cep,
        'logradouro' => $logradouro,
        'numero' => $numero,
        'complemento' => $complemento !== '' ? $complemento : null,
        'bairro' => $bairro,
        'cidade' => $cidade,
        'uf' => $uf
    ]);

    $conexao->commit();
    responder(201, true, 'Cadastro realizado com sucesso! Agora você pode entrar na sua conta.');
} catch (PDOException $erro) {
    if ($conexao->inTransaction()) {
        $conexao->rollBack();
    }
    if ($erro->getCode() === '23000') {
        responder(409, false, 'Este e-mail ou CPF já está cadastrado.');
    }
    error_log('Erro no cadastro GoTogether: ' . $erro->getMessage());
    responder(500, false, 'Ocorreu um erro ao salvar o cadastro. Confira se as tabelas do banco estão criadas corretamente.');
}
