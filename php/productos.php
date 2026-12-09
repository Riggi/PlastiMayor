<?php
require_once __DIR__ . '/conexion.php';

$sql = "SELECT p.clave_corta AS id, p.sku, c.clave AS categoria,
               c.nombre_categoria AS nombreCategoria, p.nombre, p.capacidad,
               p.material, p.descripcion, p.precio_menudeo AS precio,
               p.precio_mayoreo AS precioMayoreo, p.minimo_mayoreo AS minimoMayoreo,
               p.existencia, p.ruta_imagen AS imagen, p.destacado
        FROM productos p
        INNER JOIN categorias c ON p.id_categoria = c.id_categoria
        ORDER BY p.id_producto ASC";

$consulta = $pdo->query($sql);
$productos = $consulta->fetchAll();

echo json_encode([
    'ok' => true,
    'productos' => $productos
]);
?>
