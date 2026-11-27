<?php
// Ajuste os dados abaixo conforme a configuração do MySQL no seu XAMPP.
$host = getenv('GOTOGETHER_DB_HOST') ?: '127.0.0.1';
$porta = getenv('GOTOGETHER_DB_PORT') ?: '3306';
$banco = getenv('GOTOGETHER_DB_NAME') ?: 'gotogether';
$usuario = getenv('GOTOGETHER_DB_USER') ?: 'root';
$senhaBanco = getenv('GOTOGETHER_DB_PASSWORD');

try {
    $conexao = new PDO(
        "mysql:host={$host};port={$porta};dbname={$banco};charset=utf8mb4",
        $usuario,
        $senhaBanco === false ? '' : $senhaBanco,
        [
            PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
            PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
            PDO::ATTR_EMULATE_PREPARES => false
        ]
    );
} catch (PDOException $erro) {
    error_log('Erro de conexão GoTogether: ' . $erro->getMessage());
    http_response_code(500);
    header('Content-Type: application/json; charset=utf-8');
    echo json_encode([
        'sucesso' => false,
        'mensagem' => 'Não foi possível conectar ao banco de dados.'
    ]);
    exit;
}
