<?php
// Conexion PDO a MySQL (puerto 3306) para despliegue en InfinityFree o servidor local XAMPP
header('Content-Type: application/json; charset=utf-8');

$servidor = '127.0.0.1';
$puerto   = '3306';
$baseDatos = 'bd_plastimayor';
$usuario  = 'root';
$contrasena = '';

try {
    $dsn = "mysql:host=$servidor;port=$puerto;dbname=$baseDatos;charset=utf8mb4";
    $pdo = new PDO($dsn, $usuario, $contrasena, [
        PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
        PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC
    ]);
} catch (PDOException $e) {
    http_response_code(503);
    echo json_encode([
        'ok' => false,
        'mensaje' => 'Servicio de base de datos no disponible en este entorno.'
    ]);
    exit;
}
?>
