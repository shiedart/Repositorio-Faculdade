<?php
require_once __DIR__ . '/_api.php';
$usuarioId = exigirUsuario();
require_once __DIR__ . '/conexao.php';

if ($_SERVER['REQUEST_METHOD'] === 'GET') {
    $consulta = $conexao->prepare(
        'SELECT u.nome, u.sobrenome, u.email, u.celular, e.cidade, e.uf
         FROM usuarios u
         LEFT JOIN enderecos e ON e.usuario_id = u.id
         WHERE u.id = :id'
    );
    $consulta->execute(['id' => $usuarioId]);
    $usuario = $consulta->fetch();
    if (!$usuario) {
        responderJson(404, ['sucesso' => false, 'mensagem' => 'Conta não encontrada.']);
    }
    responderJson(200, ['sucesso' => true, 'usuario' => $usuario]);
}

if ($_SERVER['REQUEST_METHOD'] !== 'PUT') {
    responderJson(405, ['sucesso' => false, 'mensagem' => 'Método não permitido.']);
}

$dados = lerJson();
$nome = campoTexto($dados, 'nome');
$sobrenome = campoTexto($dados, 'sobrenome');
$email = strtolower(campoTexto($dados, 'email'));
$celular = campoTexto($dados, 'celular');

if ($nome === '' || tamanhoTexto($nome) > 100 || $sobrenome === '' || tamanhoTexto($sobrenome) > 100 ||
    !filter_var($email, FILTER_VALIDATE_EMAIL) || tamanhoTexto($email) > 150 ||
    tamanhoTexto($celular) > 20) {
    responderJson(422, ['sucesso' => false, 'mensagem' => 'Confira os dados obrigatórios do perfil.']);
}

try {
    $consulta = $conexao->prepare(
        'UPDATE usuarios SET nome = :nome, sobrenome = :sobrenome, email = :email, celular = :celular WHERE id = :id'
    );
    $consulta->execute([
        'nome' => $nome,
        'sobrenome' => $sobrenome,
        'email' => $email,
        'celular' => $celular,
        'id' => $usuarioId
    ]);
    $_SESSION['usuario_nome'] = $nome;
    $_SESSION['usuario_email'] = $email;
    responderJson(200, ['sucesso' => true, 'mensagem' => 'Perfil atualizado com sucesso.']);
} catch (PDOException $erro) {
    if ($erro->getCode() === '23000') {
        responderJson(409, ['sucesso' => false, 'mensagem' => 'Este e-mail já está sendo usado por outra conta.']);
    }
    error_log('Erro ao atualizar perfil GoTogether: ' . $erro->getMessage());
    responderJson(500, ['sucesso' => false, 'mensagem' => 'Não foi possível atualizar o perfil agora.']);
}
