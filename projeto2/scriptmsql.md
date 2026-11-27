-- =========================================
-- BANCO DE DADOS GOTogether
-- =========================================

CREATE DATABASE IF NOT EXISTS gotogether;

USE gotogether;


-- =========================================
-- 1. TABELA DE USUARIOS
-- =========================================

CREATE TABLE IF NOT EXISTS usuarios (
    id INT AUTO_INCREMENT PRIMARY KEY,
    nome VARCHAR(100) NOT NULL,
    sobrenome VARCHAR(100) NOT NULL,
    cpf VARCHAR(14) NOT NULL UNIQUE,
    nascimento DATE NOT NULL,
    genero VARCHAR(30) NOT NULL,
    celular VARCHAR(20) NOT NULL,
    email VARCHAR(150) NOT NULL UNIQUE,
    senha VARCHAR(255) NOT NULL,
    data_cadastro TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);


-- =========================================
-- 2. TABELA DE ENDERECOS
-- =========================================

CREATE TABLE IF NOT EXISTS enderecos (
    id INT AUTO_INCREMENT PRIMARY KEY,
    usuario_id INT NOT NULL UNIQUE,
    cep VARCHAR(9) NOT NULL,
    logradouro VARCHAR(150) NOT NULL,
    numero VARCHAR(10) NOT NULL,
    complemento VARCHAR(100),
    bairro VARCHAR(100) NOT NULL,
    cidade VARCHAR(100) NOT NULL,
    uf CHAR(2) NOT NULL,

    FOREIGN KEY (usuario_id)
        REFERENCES usuarios(id)
        ON DELETE CASCADE
);


-- =========================================
-- 3. TABELA DE VIAGENS
-- =========================================

CREATE TABLE IF NOT EXISTS viagens (
    id INT AUTO_INCREMENT PRIMARY KEY,
    usuario_id INT NOT NULL,
    nome VARCHAR(80) NOT NULL,
    destino VARCHAR(100) NOT NULL,
    quantidade_pessoas INT NOT NULL,
    data_inicio DATE NOT NULL,
    data_fim DATE NOT NULL,
    orcamento_por_pessoa DECIMAL(10,2) NOT NULL,
    transporte VARCHAR(30) NOT NULL,
    hospedagem VARCHAR(120),
    descricao TEXT NOT NULL,
    status ENUM('planejamento', 'concluida')
        DEFAULT 'planejamento',
    data_criacao TIMESTAMP DEFAULT CURRENT_TIMESTAMP,

    FOREIGN KEY (usuario_id)
        REFERENCES usuarios(id)
        ON DELETE CASCADE
);


-- =========================================
-- 4. TABELA DE PARTICIPANTES
-- =========================================

CREATE TABLE IF NOT EXISTS participantes (
    id INT AUTO_INCREMENT PRIMARY KEY,
    viagem_id INT NOT NULL,
    usuario_id INT NOT NULL,
    data_entrada TIMESTAMP DEFAULT CURRENT_TIMESTAMP,

    FOREIGN KEY (viagem_id)
        REFERENCES viagens(id)
        ON DELETE CASCADE,

    FOREIGN KEY (usuario_id)
        REFERENCES usuarios(id)
        ON DELETE CASCADE,

    UNIQUE (viagem_id, usuario_id)
);


-- =========================================
-- 5. TABELA DE ROTEIROS
-- =========================================

-- Em um banco que ja existia antes desta atualizacao, descomente e execute uma unica vez:
-- ALTER TABLE roteiros ADD COLUMN horario TIME NULL;
CREATE TABLE IF NOT EXISTS roteiros (
    id INT AUTO_INCREMENT PRIMARY KEY,
    viagem_id INT NOT NULL,
    atividade VARCHAR(150) NOT NULL,
    local VARCHAR(150),
    descricao TEXT,
    data_atividade DATE,
    horario TIME,
    custo_estimado DECIMAL(10,2),

    FOREIGN KEY (viagem_id)
        REFERENCES viagens(id)
        ON DELETE CASCADE
);


-- =========================================
-- 6. TABELA DE DESPESAS
-- =========================================

CREATE TABLE IF NOT EXISTS despesas (
    id INT AUTO_INCREMENT PRIMARY KEY,
    viagem_id INT NOT NULL,
    usuario_id INT NOT NULL,
    descricao VARCHAR(200) NOT NULL,
    valor DECIMAL(10,2) NOT NULL,
    data_despesa DATE NOT NULL,

    FOREIGN KEY (viagem_id)
        REFERENCES viagens(id)
        ON DELETE CASCADE,

    FOREIGN KEY (usuario_id)
        REFERENCES usuarios(id)
        ON DELETE CASCADE
);


-- =========================================
-- 7. TABELA DE COMPRAS E CHECKLIST
-- =========================================

CREATE TABLE IF NOT EXISTS compras (
    id INT AUTO_INCREMENT PRIMARY KEY,
    viagem_id INT NOT NULL,
    nome VARCHAR(100) NOT NULL,
    quantidade INT NOT NULL DEFAULT 1,
    comprado BOOLEAN NOT NULL DEFAULT FALSE,
    data_criacao TIMESTAMP DEFAULT CURRENT_TIMESTAMP,

    FOREIGN KEY (viagem_id)
        REFERENCES viagens(id)
        ON DELETE CASCADE
);


-- =========================================
-- 8. TABELA DE AVALIACOES
-- =========================================

CREATE TABLE IF NOT EXISTS avaliacoes (
    id INT AUTO_INCREMENT PRIMARY KEY,
    viagem_id INT NOT NULL,
    usuario_id INT NOT NULL,
    nota TINYINT UNSIGNED NOT NULL,
    comentario VARCHAR(600),
    recomendaria BOOLEAN NOT NULL DEFAULT TRUE,
    data_avaliacao TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,

    FOREIGN KEY (viagem_id)
        REFERENCES viagens(id)
        ON DELETE CASCADE,

    FOREIGN KEY (usuario_id)
        REFERENCES usuarios(id)
        ON DELETE CASCADE,

    UNIQUE (viagem_id, usuario_id),
    CHECK (nota BETWEEN 1 AND 5)
);


-- =========================================
-- CONSULTAR AS TABELAS CRIADAS
-- =========================================

SHOW TABLES;
