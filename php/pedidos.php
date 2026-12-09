<?php
require_once __DIR__ . '/conexion.php';

if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    http_response_code(405);
    echo json_encode(['ok' => false, 'mensaje' => 'Metodo no permitido']);
    exit;
}

$entrada = json_decode(file_get_contents('php://input'), true);
if (!$entrada || empty($entrada['cliente']) || empty($entrada['partidas'])) {
    http_response_code(400);
    echo json_encode(['ok' => false, 'mensaje' => 'Datos de pedido incompletos']);
    exit;
}

try {
    $pdo->beginTransaction();

    $stmtCliente = $pdo->prepare(
        "INSERT INTO clientes (nombre_comercial, rfc, correo_electronico, direccion_entrega, alcaldia_municipio)
         VALUES (:nombre, :rfc, :correo, :direccion, :alcaldia)"
    );
    $stmtCliente->execute([
        ':nombre'    => trim($entrada['cliente']['nombre']),
        ':rfc'       => trim($entrada['cliente']['rfc'] ?? ''),
        ':correo'    => trim($entrada['cliente']['correo']),
        ':direccion' => trim($entrada['cliente']['direccion']),
        ':alcaldia'  => trim($entrada['cliente']['alcaldia'])
    ]);
    $idCliente = (int)$pdo->lastInsertId();

    $stmtPedido = $pdo->prepare(
        "INSERT INTO pedidos (folio, id_cliente, modalidad_entrega, metodo_pago, total_unidades, subtotal, descuento_mayoreo, iva, total_pagar)
         VALUES (:folio, :id_cliente, :entrega, :pago, :unidades, :subtotal, :descuento, :iva, :total)"
    );
    $stmtPedido->execute([
        ':folio'      => $entrada['folio'],
        ':id_cliente' => $idCliente,
        ':entrega'    => $entrada['entrega'],
        ':pago'       => $entrada['pago'],
        ':unidades'   => (int)$entrada['totalUnidades'],
        ':subtotal'   => (float)$entrada['subtotalBase'],
        ':descuento'  => (float)$entrada['descuentoMayoreo'],
        ':iva'        => (float)$entrada['iva'],
        ':total'      => (float)$entrada['totalPagar']
    ]);
    $idPedido = (int)$pdo->lastInsertId();

    $stmtProd = $pdo->prepare("SELECT id_producto FROM productos WHERE clave_corta = :clave LIMIT 1");
    $stmtDet  = $pdo->prepare(
        "INSERT INTO detalle_pedido (id_pedido, id_producto, cantidad, precio_aplicado, importe_linea)
         VALUES (:id_pedido, :id_producto, :cantidad, :precio, :importe)"
    );

    foreach ($entrada['partidas'] as $partida) {
        $stmtProd->execute([':clave' => $partida['id']]);
        $prod = $stmtProd->fetch();
        if ($prod) {
            $stmtDet->execute([
                ':id_pedido'   => $idPedido,
                ':id_producto' => (int)$prod['id_producto'],
                ':cantidad'    => (int)$partida['cantidad'],
                ':precio'      => (float)$partida['precioAplicado'],
                ':importe'     => (float)$partida['importe']
            ]);
        }
    }

    $pdo->commit();
    echo json_encode(['ok' => true, 'folio' => $entrada['folio']]);
} catch (Exception $e) {
    $pdo->rollBack();
    http_response_code(500);
    echo json_encode(['ok' => false, 'mensaje' => 'Error al guardar el pedido en base de datos']);
}
?>
