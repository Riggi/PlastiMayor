/* Controlador cliente del sitio web PlastiMayor
   Maneja catalogo, filtro por categorias, carrito persistente y ordenes de pedido */

var CATALOGO_BASE = [
    {
        id: 'tupper',
        sku: 'PM-450-TH',
        categoria: 'alimentos',
        nombreCategoria: 'Alimentos y Herméticos',
        nombre: 'Recipiente hermético tapa de rosca (500 cm³)',
        capacidad: '500 cm³ (0.5 L)',
        material: 'Polipropileno grado alimenticio (PP5)',
        descripcion: 'Envase transparente con tapa azul de rosca para conservar y transportar alimentos, salsas o porciones sin derrames.',
        precio: 45.00,
        precioMayoreo: 38.00,
        minimoMayoreo: 12,
        existencia: 480,
        imagen: 'img/Tupper.webp',
        destacado: true
    },
    {
        id: 'contenedor',
        sku: 'PM-810-CI',
        categoria: 'industrial',
        nombreCategoria: 'Industrial y Bodega',
        nombre: 'Contenedor organizador industrial con tapa',
        capacidad: '600 Litros',
        material: 'Polietileno de alta densidad (HDPE)',
        descripcion: 'Caja plástica reforzada con entrada para patín hidráulico y cubierta negra para almacenar mercancía en bodegas y comercios.',
        precio: 320.00,
        precioMayoreo: 285.00,
        minimoMayoreo: 6,
        existencia: 95,
        imagen: 'img/Contenedor.png',
        destacado: true
    },
    {
        id: 'varios',
        sku: 'PM-620-LA',
        categoria: 'industrial',
        nombreCategoria: 'Industrial y Bodega',
        nombre: 'Lote de artículos plásticos (Cajas y gavetas)',
        capacidad: '60 L / 45 L / 8 L',
        material: 'Copolímero de impacto de uso rudo',
        descripcion: 'Conjunto de caja azul con tapa articulada, cesta calada estibable roja y gaveta gris para mostrador, taller o almacén.',
        precio: 250.00,
        precioMayoreo: 218.00,
        minimoMayoreo: 10,
        existencia: 160,
        imagen: 'img/PlasticosVarios.webp',
        destacado: true
    },
    {
        id: 'kit',
        sku: 'PM-310-KC',
        categoria: 'hogar-comercio',
        nombreCategoria: 'Hogar y Comercio',
        nombre: 'Kit básico para hogar y comercio (Cubeta y recipientes)',
        capacidad: 'Cubeta 12 L + 5 recipientes',
        material: 'Polipropileno virgen lavable',
        descripcion: 'Paquete comercial con cubeta resistente de 12 litros, tazón con tapa naranja, palangana azul, contenedor rectangular y vaso.',
        precio: 180.00,
        precioMayoreo: 155.00,
        minimoMayoreo: 10,
        existencia: 220,
        imagen: 'img/Principal.webp',
        destacado: true
    },
    {
        id: 'paquete-tuppers',
        sku: 'PM-455-TP',
        categoria: 'alimentos',
        nombreCategoria: 'Alimentos y Herméticos',
        nombre: 'Caja mayorista con 24 recipientes herméticos',
        capacidad: '24 pzas de 500 cm³',
        material: 'Polipropileno libre de BPA (PP5)',
        descripcion: 'Empaque cerrado para reventa directa en tlapalerías, tiendas de materias primas, mercados y cocinas económicas.',
        precio: 920.00,
        precioMayoreo: 840.00,
        minimoMayoreo: 3,
        existencia: 75,
        imagen: 'img/Tupper.webp',
        destacado: false
    },
    {
        id: 'combo-bodega',
        sku: 'PM-890-CB',
        categoria: 'industrial',
        nombreCategoria: 'Industrial y Bodega',
        nombre: 'Paquete de 4 contenedores industriales estibables',
        capacidad: '4 unidades de 600 L',
        material: 'HDPE estructural resistente a humedad',
        descripcion: 'Lote para equipamiento de almacenes, empacadoras y distribuidoras de abarrotes con estiba vertical segura.',
        precio: 1180.00,
        precioMayoreo: 1080.00,
        minimoMayoreo: 2,
        existencia: 30,
        imagen: 'img/Contenedor.png',
        destacado: false
    }
];

var CLAVE_CARRITO = 'plastimayor_carrito_v1';
var CLAVE_PEDIDOS = 'plastimayor_pedidos_v1';
var categoriaActiva = 'todos';

function formatearMoneda(valor) {
    return '$' + Number(valor).toFixed(2).replace(/\B(?=(\d{3})+(?!\d))/g, ',') + ' MXN';
}

function leerCarrito() {
    try {
        var guardado = localStorage.getItem(CLAVE_CARRITO);
        return guardado ? JSON.parse(guardado) : {};
    } catch (e) {
        return {};
    }
}

function guardarCarrito(carrito) {
    try {
        localStorage.setItem(CLAVE_CARRITO, JSON.stringify(carrito));
    } catch (e) {
        // Continua en memoria si el navegador restringe almacenamiento local
    }
}

function buscarProducto(id) {
    for (var i = 0; i < CATALOGO_BASE.length; i++) {
        if (CATALOGO_BASE[i].id === id) {
            return CATALOGO_BASE[i];
        }
    }
    return null;
}

function obtenerPrecioUnitario(producto, cantidad) {
    if (cantidad >= producto.minimoMayoreo) {
        return producto.precioMayoreo;
    }
    return producto.precio;
}

function calcularResumenCarrito() {
    var carrito = leerCarrito();
    var partidas = [];
    var totalUnidades = 0;
    var subtotalMenudeo = 0;
    var subtotalAplicado = 0;

    for (var i = 0; i < CATALOGO_BASE.length; i++) {
        var prod = CATALOGO_BASE[i];
        var cant = parseInt(carrito[prod.id], 10) || 0;
        if (cant > 0) {
            var precioAplicado = obtenerPrecioUnitario(prod, cant);
            var importe = cant * precioAplicado;
            totalUnidades += cant;
            subtotalMenudeo += cant * prod.precio;
            subtotalAplicado += importe;
            partidas.push({
                id: prod.id,
                sku: prod.sku,
                nombre: prod.nombre,
                cantidad: cant,
                precioNormal: prod.precio,
                precioAplicado: precioAplicado,
                aplicaMayoreo: cant >= prod.minimoMayoreo,
                importe: importe
            });
        }
    }

    var descuentoMayoreo = subtotalMenudeo - subtotalAplicado;
    var iva = subtotalAplicado * 0.16;
    var totalPagar = subtotalAplicado + iva;

    return {
        partidas: partidas,
        totalUnidades: totalUnidades,
        subtotalBase: subtotalMenudeo,
        subtotalConDescuento: subtotalAplicado,
        descuentoMayoreo: descuentoMayoreo,
        iva: iva,
        totalPagar: totalPagar
    };
}

function actualizarIndicadorCabecera() {
    var enlaceCabecera = document.getElementById('resumen-cabecera');
    if (!enlaceCabecera) {
        return;
    }
    var resumen = calcularResumenCarrito();
    enlaceCabecera.textContent = 'Pedido: ' + resumen.totalUnidades + ' pza(s) | ' + formatearMoneda(resumen.subtotalConDescuento);
}

function fijarCantidadProducto(id, nuevaCantidad) {
    var prod = buscarProducto(id);
    if (!prod) {
        return;
    }
    var cantidad = parseInt(nuevaCantidad, 10);
    if (isNaN(cantidad) || cantidad < 0) {
        cantidad = 0;
    }
    if (cantidad > prod.existencia) {
        cantidad = prod.existencia;
    }

    var carrito = leerCarrito();
    if (cantidad === 0) {
        delete carrito[id];
    } else {
        carrito[id] = cantidad;
    }
    guardarCarrito(carrito);
    sincronizarControlesVista();
    actualizarIndicadorCabecera();
    renderizarTablaPedido();
}

function modificarCantidad(id, incremento) {
    var carrito = leerCarrito();
    var actual = parseInt(carrito[id], 10) || 0;
    fijarCantidadProducto(id, actual + incremento);
}

function crearTarjetaProductoHTML(prod) {
    var carrito = leerCarrito();
    var cant = parseInt(carrito[prod.id], 10) || 0;
    var unitario = obtenerPrecioUnitario(prod, cant > 0 ? cant : 1);
    var subtotal = cant * unitario;

    return '<li class="tarjeta-producto" data-categoria="' + prod.categoria + '">' +
        '<figure class="tarjeta-producto-imagen">' +
            '<img src="' + prod.imagen + '" alt="' + prod.nombre + '">' +
        '</figure>' +
        '<div class="tarjeta-producto-cuerpo">' +
            '<span class="sku-etiqueta">SKU: ' + prod.sku + ' | ' + prod.nombreCategoria + '</span>' +
            '<h3>' + prod.nombre + '</h3>' +
            '<p class="ficha-tecnica">Capacidad: ' + prod.capacidad + ' | Existencia: ' + prod.existencia + ' pzas</p>' +
            '<p class="descripcion-corta">' + prod.descripcion + '</p>' +
            '<div class="tabla-precios-item">' +
                '<span>Menudeo: <strong>' + formatearMoneda(prod.precio) + '</strong></span>' +
                '<span class="precio-mayoreo-texto">Mayoreo (' + prod.minimoMayoreo + '+ pzas): ' + formatearMoneda(prod.precioMayoreo) + '</span>' +
            '</div>' +
            '<div class="controles-cantidad">' +
                '<label for="cant-' + prod.id + '">Cantidad:</label>' +
                '<div class="selector-numerico">' +
                    '<button type="button" class="boton-cantidad" data-accion="restar" data-id="' + prod.id + '" aria-label="Restar unidad de ' + prod.nombre + '">-</button>' +
                    '<input type="number" id="cant-' + prod.id + '" class="input-cantidad" data-id="' + prod.id + '" min="0" max="' + prod.existencia + '" value="' + cant + '">' +
                    '<button type="button" class="boton-cantidad" data-accion="sumar" data-id="' + prod.id + '" aria-label="Sumar unidad de ' + prod.nombre + '">+</button>' +
                '</div>' +
                '<span class="subtotal-tarjeta">Importe: <strong id="sub-' + prod.id + '">' + formatearMoneda(subtotal) + '</strong></span>' +
            '</div>' +
        '</div>' +
    '</li>';
}

function renderizarListasProductos() {
    var contenedorDestacados = document.getElementById('lista-destacados');
    if (contenedorDestacados) {
        var htmlDestacados = '';
        for (var i = 0; i < CATALOGO_BASE.length; i++) {
            if (CATALOGO_BASE[i].destacado) {
                htmlDestacados += crearTarjetaProductoHTML(CATALOGO_BASE[i]);
            }
        }
        contenedorDestacados.innerHTML = htmlDestacados;
    }

    var contenedorCatalogo = document.getElementById('lista-catalogo');
    if (contenedorCatalogo) {
        var campoBusqueda = document.getElementById('busqueda-producto');
        var termino = campoBusqueda ? campoBusqueda.value.toLowerCase().trim() : '';
        var htmlCatalogo = '';
        var encontrados = 0;

        for (var j = 0; j < CATALOGO_BASE.length; j++) {
            var p = CATALOGO_BASE[j];
            var coincideCategoria = (categoriaActiva === 'todos' || p.categoria === categoriaActiva);
            var textoProducto = (p.nombre + ' ' + p.sku + ' ' + p.descripcion + ' ' + p.material).toLowerCase();
            var coincideBusqueda = (termino === '' || textoProducto.indexOf(termino) !== -1);

            if (coincideCategoria && coincideBusqueda) {
                htmlCatalogo += crearTarjetaProductoHTML(p);
                encontrados++;
            }
        }

        if (encontrados === 0) {
            contenedorCatalogo.innerHTML = '<li class="panel-caja campo-completo">No se encontraron artículos con ese criterio de búsqueda.</li>';
        } else {
            contenedorCatalogo.innerHTML = htmlCatalogo;
        }
    }
}

function sincronizarControlesVista() {
    var carrito = leerCarrito();
    for (var i = 0; i < CATALOGO_BASE.length; i++) {
        var prod = CATALOGO_BASE[i];
        var cant = parseInt(carrito[prod.id], 10) || 0;
        var input = document.getElementById('cant-' + prod.id);
        var sub = document.getElementById('sub-' + prod.id);
        if (input && parseInt(input.value, 10) !== cant) {
            input.value = cant;
        }
        if (sub) {
            var precioUnit = obtenerPrecioUnitario(prod, cant > 0 ? cant : 1);
            sub.textContent = formatearMoneda(cant * precioUnit);
        }
    }
}

function renderizarTablaPedido() {
    var cuerpo = document.getElementById('cuerpo-resumen');
    if (!cuerpo) {
        return;
    }

    var resumen = calcularResumenCarrito();
    if (resumen.partidas.length === 0) {
        cuerpo.innerHTML = '<tr><td colspan="5">No hay productos cargados en el pedido. Utiliza los botones (+) en el catálogo superior o visita la sección Catálogo.</td></tr>';
    } else {
        var filas = '';
        for (var i = 0; i < resumen.partidas.length; i++) {
            var item = resumen.partidas[i];
            var etiquetaTarifa = item.aplicaMayoreo ? ' (Mayoreo)' : '';
            filas += '<tr>' +
                '<td><strong>' + item.sku + '</strong><br>' + item.nombre + '</td>' +
                '<td>' +
                    '<div class="selector-numerico">' +
                        '<button type="button" class="boton-cantidad" data-accion="restar" data-id="' + item.id + '">-</button>' +
                        '<input type="number" class="input-cantidad" data-id="' + item.id + '" min="0" value="' + item.cantidad + '">' +
                        '<button type="button" class="boton-cantidad" data-accion="sumar" data-id="' + item.id + '">+</button>' +
                    '</div>' +
                '</td>' +
                '<td>' + formatearMoneda(item.precioAplicado) + etiquetaTarifa + '</td>' +
                '<td><strong>' + formatearMoneda(item.importe) + '</strong></td>' +
                '<td><button type="button" class="boton-filtro" data-accion="quitar" data-id="' + item.id + '">Quitar</button></td>' +
            '</tr>';
        }
        cuerpo.innerHTML = filas;
    }

    var elUnidades = document.getElementById('total-unidades');
    var elSubtotal = document.getElementById('subtotal-base');
    var elDescuento = document.getElementById('descuento-mayoreo');
    var elIva = document.getElementById('iva-calculado');
    var elTotal = document.getElementById('total-precio');

    if (elUnidades) elUnidades.textContent = resumen.totalUnidades + ' pza(s)';
    if (elSubtotal) elSubtotal.textContent = formatearMoneda(resumen.subtotalBase);
    if (elDescuento) elDescuento.textContent = '-' + formatearMoneda(resumen.descuentoMayoreo);
    if (elIva) elIva.textContent = formatearMoneda(resumen.iva);
    if (elTotal) elTotal.textContent = formatearMoneda(resumen.totalPagar);
}

function vaciarPedidoActual() {
    guardarCarrito({});
    sincronizarControlesVista();
    actualizarIndicadorCabecera();
    renderizarTablaPedido();
    var cajaAviso = document.getElementById('mensaje-confirmacion');
    if (cajaAviso) {
        cajaAviso.hidden = true;
    }
}

function procesarFormularioPedido(evento) {
    evento.preventDefault();
    var resumen = calcularResumenCarrito();
    var cajaAviso = document.getElementById('mensaje-confirmacion');

    if (resumen.totalUnidades === 0) {
        cajaAviso.hidden = false;
        cajaAviso.className = 'aviso-estado aviso-alerta';
        cajaAviso.innerHTML = '<strong>Pedido vacío:</strong> Selecciona al menos un artículo plástico con el control de cantidad (+) antes de registrar la orden.';
        return;
    }

    var nombre = document.getElementById('cliente-nombre').value.trim();
    var rfc = document.getElementById('cliente-rfc').value.trim().toUpperCase();
    var correo = document.getElementById('cliente-correo').value.trim();
    var direccion = document.getElementById('cliente-direccion').value.trim();
    var alcaldia = document.getElementById('cliente-alcaldia').value.trim();
    var entrega = document.getElementById('modalidad-entrega').value;
    var pago = document.getElementById('metodo-pago').value;

    var consecutivo = Math.floor(1000 + Math.random() * 9000);
    var folio = 'PM-2026-' + consecutivo;

    var registroPedido = {
        folio: folio,
        fecha: new Date().toLocaleDateString('es-MX'),
        cliente: {
            nombre: nombre,
            rfc: rfc,
            correo: correo,
            direccion: direccion,
            alcaldia: alcaldia
        },
        entrega: entrega,
        pago: pago,
        totalUnidades: resumen.totalUnidades,
        subtotalBase: resumen.subtotalBase,
        descuentoMayoreo: resumen.descuentoMayoreo,
        iva: resumen.iva,
        totalPagar: resumen.totalPagar,
        partidas: resumen.partidas
    };

    try {
        var historial = JSON.parse(localStorage.getItem(CLAVE_PEDIDOS) || '[]');
        historial.unshift(registroPedido);
        localStorage.setItem(CLAVE_PEDIDOS, JSON.stringify(historial.slice(0, 10)));
    } catch (e) {
        // Sin persistencia adicional
    }

    // Intento asincrono al servidor PHP/MySQL cuando se aloja en hosting con base de datos
    if (window.location.protocol.indexOf('http') === 0) {
        fetch('php/pedidos.php', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(registroPedido)
        }).catch(function () {});
    }

    cajaAviso.hidden = false;
    cajaAviso.className = 'aviso-estado aviso-exito';
    cajaAviso.innerHTML =
        '<h3>Orden registrada con folio ' + folio + '</h3>' +
        '<p><strong>Cliente / Comercio:</strong> ' + nombre + ' (' + correo + ')</p>' +
        '<p><strong>Entrega:</strong> ' + entrega + ' - ' + direccion + ', ' + alcaldia + '</p>' +
        '<p><strong>Unidades:</strong> ' + resumen.totalUnidades + ' pza(s) | <strong>Método de pago:</strong> ' + pago + '</p>' +
        '<p><strong>Total facturable (IVA incluido):</strong> ' + formatearMoneda(resumen.totalPagar) + '</p>';
}

function procesarFormularioCotizacion(evento) {
    evento.preventDefault();
    var empresa = document.getElementById('cot-empresa').value.trim();
    var correo = document.getElementById('cot-correo').value.trim();
    var categoria = document.getElementById('cot-categoria').value;
    var volumen = document.getElementById('cot-volumen').value;
    var aviso = document.getElementById('aviso-cotizacion');

    var folioCot = 'COT-2026-' + Math.floor(100 + Math.random() * 900);
    aviso.hidden = false;
    aviso.className = 'aviso-estado aviso-exito';
    aviso.innerHTML =
        '<h3>Solicitud recibida (' + folioCot + ')</h3>' +
        '<p>Hemos registrado la solicitud de cotización mayorista para <strong>' + empresa + '</strong> ' +
        'por un volumen estimado de <strong>' + volumen + ' piezas</strong> en la línea <em>' + categoria + '</em>. ' +
        'El área de ventas enviará la propuesta formal al correo <strong>' + correo + '</strong> en un plazo menor a 24 horas hábiles.</p>';
    evento.target.reset();
}

document.addEventListener('DOMContentLoaded', function () {
    renderizarListasProductos();
    actualizarIndicadorCabecera();
    renderizarTablaPedido();

    document.body.addEventListener('click', function (e) {
        var boton = e.target.closest('[data-accion]');
        if (!boton) {
            return;
        }
        var accion = boton.getAttribute('data-accion');
        var id = boton.getAttribute('data-id');
        if (accion === 'sumar') {
            modificarCantidad(id, 1);
        } else if (accion === 'restar') {
            modificarCantidad(id, -1);
        } else if (accion === 'quitar') {
            fijarCantidadProducto(id, 0);
        }
    });

    document.body.addEventListener('input', function (e) {
        if (e.target.classList.contains('input-cantidad')) {
            var id = e.target.getAttribute('data-id');
            fijarCantidadProducto(id, e.target.value);
        }
    });

    var botonesFiltro = document.querySelectorAll('[data-filtro-categoria]');
    botonesFiltro.forEach(function (btn) {
        btn.addEventListener('click', function () {
            botonesFiltro.forEach(function (b) { b.classList.remove('activo'); });
            btn.classList.add('activo');
            categoriaActiva = btn.getAttribute('data-filtro-categoria');
            renderizarListasProductos();
        });
    });

    var buscador = document.getElementById('busqueda-producto');
    if (buscador) {
        buscador.addEventListener('input', renderizarListasProductos);
    }

    var btnVaciar = document.getElementById('btn-vaciar-pedido');
    if (btnVaciar) {
        btnVaciar.addEventListener('click', vaciarPedidoActual);
    }

    var formPedido = document.getElementById('form-confirmar-pedido');
    if (formPedido) {
        formPedido.addEventListener('submit', procesarFormularioPedido);
    }

    var formCotizacion = document.getElementById('form-cotizacion');
    if (formCotizacion) {
        formCotizacion.addEventListener('submit', procesarFormularioCotizacion);
    }
});
