-- Base de datos relacional para el sistema web de PlastiMayor
-- Gestor: MySQL / MariaDB (Puerto estandar: 3306)
-- Codificacion: UTF-8 (utf8mb4)

CREATE DATABASE IF NOT EXISTS bd_plastimayor
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_general_ci;

USE bd_plastimayor;

CREATE TABLE IF NOT EXISTS categorias (
    id_categoria INT AUTO_INCREMENT PRIMARY KEY,
    clave VARCHAR(30) NOT NULL UNIQUE,
    nombre_categoria VARCHAR(80) NOT NULL,
    descripcion VARCHAR(200) NOT NULL
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS productos (
    id_producto INT AUTO_INCREMENT PRIMARY KEY,
    sku VARCHAR(20) NOT NULL UNIQUE,
    clave_corta VARCHAR(30) NOT NULL UNIQUE,
    id_categoria INT NOT NULL,
    nombre VARCHAR(120) NOT NULL,
    capacidad VARCHAR(50) NOT NULL,
    material VARCHAR(60) NOT NULL,
    descripcion TEXT NOT NULL,
    precio_menudeo DECIMAL(10,2) NOT NULL,
    precio_mayoreo DECIMAL(10,2) NOT NULL,
    minimo_mayoreo INT NOT NULL DEFAULT 12,
    existencia INT NOT NULL DEFAULT 100,
    ruta_imagen VARCHAR(150) NOT NULL,
    destacado TINYINT(1) NOT NULL DEFAULT 0,
    CONSTRAINT fk_producto_categoria
        FOREIGN KEY (id_categoria) REFERENCES categorias(id_categoria)
        ON UPDATE CASCADE
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS clientes (
    id_cliente INT AUTO_INCREMENT PRIMARY KEY,
    nombre_comercial VARCHAR(120) NOT NULL,
    rfc VARCHAR(13) DEFAULT NULL,
    correo_electronico VARCHAR(120) NOT NULL,
    direccion_entrega VARCHAR(220) NOT NULL,
    alcaldia_municipio VARCHAR(80) NOT NULL,
    fecha_registro DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS pedidos (
    id_pedido INT AUTO_INCREMENT PRIMARY KEY,
    folio VARCHAR(25) NOT NULL UNIQUE,
    id_cliente INT NOT NULL,
    modalidad_entrega ENUM('Envio en ruta CDMX', 'Recoleccion en bodega Iztacalco') NOT NULL,
    metodo_pago ENUM('Transferencia SPEI', 'Tarjeta bancaria', 'PayPal Empresarial') NOT NULL,
    total_unidades INT NOT NULL,
    subtotal DECIMAL(10,2) NOT NULL,
    descuento_mayoreo DECIMAL(10,2) NOT NULL DEFAULT 0.00,
    iva DECIMAL(10,2) NOT NULL,
    total_pagar DECIMAL(10,2) NOT NULL,
    estado_pedido ENUM('Registrado', 'En preparacion', 'Enviado', 'Entregado') NOT NULL DEFAULT 'Registrado',
    fecha_pedido DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_pedido_cliente
        FOREIGN KEY (id_cliente) REFERENCES clientes(id_cliente)
        ON UPDATE CASCADE
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS detalle_pedido (
    id_detalle INT AUTO_INCREMENT PRIMARY KEY,
    id_pedido INT NOT NULL,
    id_producto INT NOT NULL,
    cantidad INT NOT NULL,
    precio_aplicado DECIMAL(10,2) NOT NULL,
    importe_linea DECIMAL(10,2) NOT NULL,
    CONSTRAINT fk_detalle_pedido
        FOREIGN KEY (id_pedido) REFERENCES pedidos(id_pedido)
        ON DELETE CASCADE,
    CONSTRAINT fk_detalle_producto
        FOREIGN KEY (id_producto) REFERENCES productos(id_producto)
        ON UPDATE CASCADE
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS cotizaciones (
    id_cotizacion INT AUTO_INCREMENT PRIMARY KEY,
    folio_cotizacion VARCHAR(25) NOT NULL UNIQUE,
    empresa_solicitante VARCHAR(120) NOT NULL,
    correo_contacto VARCHAR(120) NOT NULL,
    categoria_interes VARCHAR(80) NOT NULL,
    volumen_estimado INT NOT NULL,
    comentarios TEXT NOT NULL,
    fecha_solicitud DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB;

INSERT INTO categorias (clave, nombre_categoria, descripcion) VALUES
('alimentos', 'Alimentos y Hermeticos', 'Envases grado alimenticio con cierre seguro para cocinas, comedores y negocios de comida.'),
('industrial', 'Industrial y Bodega', 'Contenedores reforzados, cajas estibables y tarimas plasticas para almacenaje pesado.'),
('hogar-comercio', 'Hogar y Comercio', 'Cubetas, tazones, lotes surtidos y articulos de limpieza o mostrador para venta diaria.');

INSERT INTO productos (sku, clave_corta, id_categoria, nombre, capacidad, material, descripcion, precio_menudeo, precio_mayoreo, minimo_mayoreo, existencia, ruta_imagen, destacado) VALUES
('PM-450-TH', 'tupper', 1, 'Recipiente hermetico tapa de rosca', '500 cm3 (0.5 L)', 'Polipropileno grado alimenticio (PP5)', 'Envase transparente con tapa azul de rosca para conservar y transportar alimentos, salsas o porciones sin derrames. Apto para refrigeracion y microondas retirando la tapa.', 45.00, 38.00, 12, 480, 'img/Tupper.webp', 1),
('PM-810-CI', 'contenedor', 2, 'Contenedor industrial tipo pallet con tapa', '600 Litros', 'Polietileno de alta densidad (HDPE)', 'Caja plastica estructural reforzada con paredes nervadas, entrada para patin hidraulico o montacargas y cubierta superior negra. Disenada para bodegas, talleres y centros de distribucion.', 320.00, 285.00, 6, 95, 'img/Contenedor.png', 1),
('PM-620-LA', 'varios', 2, 'Lote organizador industrial (Caja con tapa, reja y gaveta)', '60 L / 45 L / 8 L', 'Copolimero de impacto de uso rudo', 'Conjunto operativo para almacen y mostrador que integra caja azul con tapa articulada de seguridad, cesta calada estibable roja y gaveta gris para refacciones o tornilleria.', 250.00, 218.00, 10, 160, 'img/PlasticosVarios.webp', 1),
('PM-310-KC', 'kit', 3, 'Paquete basico para comercio y cocina economica', 'Cubeta 12 L + 5 recipientes', 'Polipropileno virgen lavable', 'Surtido comercial que incluye cubeta de 12 litros con asa plastica, tazon grande con tapa naranja, palangana azul, recipiente rectangular de cierre lateral, contenedor redondo y vaso termico.', 180.00, 155.00, 10, 220, 'img/Principal.webp', 1),
('PM-455-TP', 'paquete-tuppers', 1, 'Caja cerrada con 24 recipientes hermeticos de rosca', '24 pzas de 500 cm3', 'Polipropileno libre de BPA (PP5)', 'Empaque mayorista listo para reventa en tlapalerias, mercados, materias primas y cocinas economicas. Incluye 24 envases con tapa roscada azul.', 920.00, 840.00, 3, 75, 'img/Tupper.webp', 0),
('PM-890-CB', 'combo-bodega', 2, 'Paquete de 4 contenedores industriales estibables', '4 unidades de 600 L', 'HDPE estructural resistente a humedad', 'Lote para equipamiento de almacenes, empacadoras y distribuidoras de abarrotes. Permite estiba vertical segura y limpieza a presion.', 1180.00, 1080.00, 2, 30, 'img/Contenedor.png', 0);
