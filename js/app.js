/* Controlador cliente del sitio web PlastiMayor
   Maneja catalogo en tiempo real desde Supabase (PostgreSQL en la nube),
   filtro por categorias, carrito persistente, registro transaccional de pedidos,
   actualizacion de existencias, cotizaciones mayoristas y consulta por folio */

var SUPABASE_URL = 'https://bqvmwcjoxlwenjqguhmo.supabase.co';
var SUPABASE_PUBLISHABLE_KEY = 'sb_publishable_MXVj0263HMBnrj6ltXSn-A_N0eUF7VN';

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

function escaparHTML(texto) {
    return String(texto == null ? '' : texto)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
}

function formatearMoneda(valor) {
    return '$' + Number(valor).toFixed(2).replace(/\B(?=(\d{3})+(?!\d))/g, ',') + ' MXN';
}

function formatearFechaHora(isoTexto) {
    if (!isoTexto) {
        return new Date().toLocaleDateString('es-MX');
    }
    var fecha = new Date(isoTexto);
    if (isNaN(fecha.getTime())) {
        return String(isoTexto);
    }
    return fecha.toLocaleString('es-MX', {
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
        hour: '2-digit',
        minute: '2-digit'
    });
}

function actualizarIndicadorBD(conectado, textoPersonalizado) {
    var indicador = document.getElementById('indicador-bd-nube');
    if (!indicador) {
        return;
    }
    indicador.hidden = false;
    if (conectado) {
        indicador.className = 'estado-bd-nube';
        indicador.textContent = textoPersonalizado || 'BD en la nube activa';
    } else {
        indicador.className = 'estado-bd-nube estado-local';
        indicador.textContent = textoPersonalizado || 'Modo respaldo local';
    }
}

function peticionSupabase(ruta, opciones) {
    var config = opciones || {};
    var cabeceras = {
        'apikey': SUPABASE_PUBLISHABLE_KEY,
        'Accept': 'application/json'
    };
    if (config.body) {
        cabeceras['Content-Type'] = 'application/json';
    }

    return fetch(SUPABASE_URL + ruta, {
        method: config.method || 'GET',
        headers: cabeceras,
        body: config.body ? JSON.stringify(config.body) : undefined
    }).then(function (respuesta) {
        return respuesta.json().catch(function () {
            return null;
        }).then(function (datos) {
            if (!respuesta.ok) {
                var mensajeError = (datos && (datos.message || datos.mensaje || datos.error_description))
                    ? (datos.message || datos.mensaje || datos.error_description)
                    : 'Error de comunicación con la base de datos (' + respuesta.status + ').';
                throw new Error(mensajeError);
            }
            return datos;
        });
    });
}

function cargarCatalogoDesdeNube() {
    var consulta = '/rest/v1/productos?select=id:clave_corta,sku,nombre,capacidad,material,descripcion,precio:precio_menudeo,precioMayoreo:precio_mayoreo,minimoMayoreo:minimo_mayoreo,existencia,imagen:ruta_imagen,destacado,categorias(clave,nombre_categoria)&order=id_producto.asc';

    return peticionSupabase(consulta).then(function (filas) {
        if (!Array.isArray(filas) || filas.length === 0) {
            return;
        }

        CATALOGO_BASE = filas.map(function (fila) {
            var cat = fila.categorias || {};
            return {
                id: fila.id,
                sku: fila.sku,
                categoria: cat.clave || 'general',
                nombreCategoria: cat.nombre_categoria || 'Catálogo General',
                nombre: fila.nombre,
                capacidad: fila.capacidad,
                material: fila.material,
                descripcion: fila.descripcion,
                precio: Number(fila.precio),
                precioMayoreo: Number(fila.precioMayoreo),
                minimoMayoreo: Number(fila.minimoMayoreo),
                existencia: Number(fila.existencia),
                imagen: fila.imagen,
                destacado: Boolean(fila.destacado)
            };
        });

        // Ajustar carrito si alguna existencia en la nube disminuyo
        var carrito = leerCarrito();
        var carritoModificado = false;
        for (var clave in carrito) {
            if (Object.prototype.hasOwnProperty.call(carrito, clave)) {
                var prod = buscarProducto(clave);
                if (!prod || prod.existencia <= 0) {
                    delete carrito[clave];
                    carritoModificado = true;
                } else if (carrito[clave] > prod.existencia) {
                    carrito[clave] = prod.existencia;
                    carritoModificado = true;
                }
            }
        }
        if (carritoModificado) {
            guardarCarrito(carrito);
        }

        var btnTodos = document.querySelector('[data-filtro-categoria="todos"]');
        if (btnTodos) {
            btnTodos.textContent = 'Todas las líneas (' + CATALOGO_BASE.length + ')';
        }

        actualizarIndicadorBD(true, 'Inventario en tiempo real (BD en la nube)');
        renderizarListasProductos();
        actualizarIndicadorCabecera();
        renderizarTablaPedido();
    }).catch(function () {
        actualizarIndicadorBD(false, 'Catálogo local de respaldo');
    });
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
    var agotado = prod.existencia <= 0;
    var textoExistencia = agotado ? 'Agotado (0 pzas)' : ('Existencia: ' + prod.existencia + ' pzas');

    return '<li class="tarjeta-producto" data-categoria="' + escaparHTML(prod.categoria) + '">' +
        '<figure class="tarjeta-producto-imagen">' +
            '<img src="' + escaparHTML(prod.imagen) + '" alt="' + escaparHTML(prod.nombre) + '">' +
        '</figure>' +
        '<div class="tarjeta-producto-cuerpo">' +
            '<span class="sku-etiqueta">SKU: ' + escaparHTML(prod.sku) + ' | ' + escaparHTML(prod.nombreCategoria) + '</span>' +
            '<h3>' + escaparHTML(prod.nombre) + '</h3>' +
            '<p class="ficha-tecnica">Capacidad: ' + escaparHTML(prod.capacidad) + ' | ' + escaparHTML(textoExistencia) + '</p>' +
            '<p class="descripcion-corta">' + escaparHTML(prod.descripcion) + '</p>' +
            '<div class="tabla-precios-item">' +
                '<span>Menudeo: <strong>' + formatearMoneda(prod.precio) + '</strong></span>' +
                '<span class="precio-mayoreo-texto">Mayoreo (' + prod.minimoMayoreo + '+ pzas): ' + formatearMoneda(prod.precioMayoreo) + '</span>' +
            '</div>' +
            '<div class="controles-cantidad">' +
                '<label for="cant-' + escaparHTML(prod.id) + '">Cantidad:</label>' +
                '<div class="selector-numerico">' +
                    '<button type="button" class="boton-cantidad" data-accion="restar" data-id="' + escaparHTML(prod.id) + '" aria-label="Restar unidad de ' + escaparHTML(prod.nombre) + '"' + (agotado ? ' disabled' : '') + '>-</button>' +
                    '<input type="number" id="cant-' + escaparHTML(prod.id) + '" class="input-cantidad" data-id="' + escaparHTML(prod.id) + '" min="0" max="' + prod.existencia + '" value="' + cant + '"' + (agotado ? ' disabled' : '') + '>' +
                    '<button type="button" class="boton-cantidad" data-accion="sumar" data-id="' + escaparHTML(prod.id) + '" aria-label="Sumar unidad de ' + escaparHTML(prod.nombre) + '"' + (agotado ? ' disabled' : '') + '>+</button>' +
                '</div>' +
                '<span class="subtotal-tarjeta">Importe: <strong id="sub-' + escaparHTML(prod.id) + '">' + formatearMoneda(subtotal) + '</strong></span>' +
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
        if (input) {
            input.max = prod.existencia;
            if (parseInt(input.value, 10) !== cant) {
                input.value = cant;
            }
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
                '<td><strong>' + escaparHTML(item.sku) + '</strong><br>' + escaparHTML(item.nombre) + '</td>' +
                '<td>' +
                    '<div class="selector-numerico">' +
                        '<button type="button" class="boton-cantidad" data-accion="restar" data-id="' + escaparHTML(item.id) + '">-</button>' +
                        '<input type="number" class="input-cantidad" data-id="' + escaparHTML(item.id) + '" min="0" value="' + item.cantidad + '">' +
                        '<button type="button" class="boton-cantidad" data-accion="sumar" data-id="' + escaparHTML(item.id) + '">+</button>' +
                    '</div>' +
                '</td>' +
                '<td>' + formatearMoneda(item.precioAplicado) + etiquetaTarifa + '</td>' +
                '<td><strong>' + formatearMoneda(item.importe) + '</strong></td>' +
                '<td><button type="button" class="boton-filtro" data-accion="quitar" data-id="' + escaparHTML(item.id) + '">Quitar</button></td>' +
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
    var botonSubmit = document.getElementById('btn-confirmar-pedido') || evento.target.querySelector('button[type="submit"]');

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

    var textoOriginalBoton = botonSubmit ? botonSubmit.textContent : '';
    if (botonSubmit) {
        botonSubmit.disabled = true;
        botonSubmit.textContent = 'Registrando orden en la base de datos...';
    }

    var payloadRPC = {
        p_cliente: {
            nombre: nombre,
            rfc: rfc,
            correo: correo,
            direccion: direccion,
            alcaldia: alcaldia
        },
        p_entrega: entrega,
        p_pago: pago,
        p_partidas: resumen.partidas.map(function (item) {
            return {
                id: item.id,
                cantidad: item.cantidad
            };
        })
    };

    peticionSupabase('/rest/v1/rpc/registrar_pedido', {
        method: 'POST',
        body: payloadRPC
    }).then(function (respuestaBD) {
        var folio = respuestaBD.folio;
        var totalUnidades = respuestaBD.total_unidades || resumen.totalUnidades;
        var totalPagar = respuestaBD.total_pagar != null ? respuestaBD.total_pagar : resumen.totalPagar;

        var registroPedido = {
            folio: folio,
            fecha: formatearFechaHora(respuestaBD.fecha_pedido),
            cliente: payloadRPC.p_cliente,
            entrega: entrega,
            pago: pago,
            totalUnidades: totalUnidades,
            subtotalBase: respuestaBD.subtotal_base || resumen.subtotalBase,
            descuentoMayoreo: respuestaBD.descuento_mayoreo || resumen.descuentoMayoreo,
            iva: respuestaBD.iva || resumen.iva,
            totalPagar: totalPagar,
            partidas: resumen.partidas
        };

        try {
            var historial = JSON.parse(localStorage.getItem(CLAVE_PEDIDOS) || '[]');
            historial.unshift(registroPedido);
            localStorage.setItem(CLAVE_PEDIDOS, JSON.stringify(historial.slice(0, 10)));
        } catch (e) {
            // Sin persistencia local adicional
        }

        // Limpiar carrito activo, refrescar existencias reales desde Supabase y mostrar comprobante
        guardarCarrito({});
        evento.target.reset();
        sincronizarControlesVista();
        actualizarIndicadorCabecera();
        renderizarTablaPedido();
        cargarCatalogoDesdeNube();

        var inputConsulta = document.getElementById('input-consultar-folio');
        if (inputConsulta) {
            inputConsulta.value = folio;
        }

        cajaAviso.hidden = false;
        cajaAviso.className = 'aviso-estado aviso-exito';
        cajaAviso.innerHTML =
            '<h3>Orden registrada en la nube con folio ' + escaparHTML(folio) + '</h3>' +
            '<p><strong>Cliente / Comercio:</strong> ' + escaparHTML(nombre) + ' (' + escaparHTML(correo) + ')</p>' +
            '<p><strong>Entrega:</strong> ' + escaparHTML(entrega) + ' - ' + escaparHTML(direccion) + ', ' + escaparHTML(alcaldia) + '</p>' +
            '<p><strong>Unidades:</strong> ' + escaparHTML(totalUnidades) + ' pza(s) | <strong>Método de pago:</strong> ' + escaparHTML(pago) + '</p>' +
            '<p><strong>Total facturable (IVA incluido):</strong> ' + formatearMoneda(totalPagar) + '</p>' +
            '<p style="margin-top: 8px; font-size: 0.88rem;"><strong>Estado en BD:</strong> Guardado en PostgreSQL (Supabase) y existencias actualizadas en inventario.</p>';
    }).catch(function (error) {
        cajaAviso.hidden = false;
        cajaAviso.className = 'aviso-estado aviso-alerta';
        cajaAviso.innerHTML = '<strong>No se pudo registrar el pedido:</strong> ' + escaparHTML(error.message || 'Verifica tu conexión a Internet e inténtalo de nuevo.');
        cargarCatalogoDesdeNube();
    }).finally(function () {
        if (botonSubmit) {
            botonSubmit.disabled = false;
            botonSubmit.textContent = textoOriginalBoton;
        }
    });
}

function procesarFormularioCotizacion(evento) {
    evento.preventDefault();
    var empresa = document.getElementById('cot-empresa').value.trim();
    var correo = document.getElementById('cot-correo').value.trim();
    var categoria = document.getElementById('cot-categoria').value;
    var volumen = parseInt(document.getElementById('cot-volumen').value, 10) || 0;
    var campoComentarios = document.getElementById('cot-comentarios');
    var comentarios = campoComentarios ? campoComentarios.value.trim() : '';
    var aviso = document.getElementById('aviso-cotizacion');
    var botonSubmit = document.getElementById('btn-enviar-cotizacion') || evento.target.querySelector('button[type="submit"]');

    var textoOriginal = botonSubmit ? botonSubmit.textContent : '';
    if (botonSubmit) {
        botonSubmit.disabled = true;
        botonSubmit.textContent = 'Registrando cotización en la nube...';
    }

    peticionSupabase('/rest/v1/rpc/registrar_cotizacion', {
        method: 'POST',
        body: {
            p_empresa: empresa,
            p_correo: correo,
            p_categoria: categoria,
            p_volumen: volumen,
            p_comentarios: comentarios
        }
    }).then(function (respuestaBD) {
        var folioCot = respuestaBD.folio_cotizacion;
        aviso.hidden = false;
        aviso.className = 'aviso-estado aviso-exito';
        aviso.innerHTML =
            '<h3>Solicitud registrada en la nube (' + escaparHTML(folioCot) + ')</h3>' +
            '<p>Hemos guardado en nuestra base de datos la solicitud de cotización mayorista para <strong>' + escaparHTML(empresa) + '</strong> ' +
            'por un volumen estimado de <strong>' + escaparHTML(volumen) + ' piezas</strong> en la línea <em>' + escaparHTML(categoria) + '</em>. ' +
            'El área de ventas enviará la propuesta formal al correo <strong>' + escaparHTML(correo) + '</strong> en un plazo menor a 24 horas hábiles.</p>' +
            '<p style="margin-top: 8px; font-size: 0.88rem;"><a href="comprar.html?folio=' + encodeURIComponent(folioCot) + '#seguimiento-folio">Consultar estatus de este folio en línea &rarr;</a></p>';
        evento.target.reset();
    }).catch(function (error) {
        aviso.hidden = false;
        aviso.className = 'aviso-estado aviso-alerta';
        aviso.innerHTML = '<strong>No se pudo registrar la cotización:</strong> ' + escaparHTML(error.message || 'Verifica tu conexión a Internet.');
    }).finally(function () {
        if (botonSubmit) {
            botonSubmit.disabled = false;
            botonSubmit.textContent = textoOriginal;
        }
    });
}

function consultarFolioEnNube(folioBuscado) {
    var contenedorResultado = document.getElementById('resultado-consulta-folio');
    var botonConsulta = document.getElementById('btn-consultar-folio');
    if (!contenedorResultado) {
        return;
    }

    var folioLimpio = String(folioBuscado || '').trim().toUpperCase();
    if (!folioLimpio) {
        contenedorResultado.hidden = false;
        contenedorResultado.className = 'aviso-estado aviso-alerta';
        contenedorResultado.innerHTML = '<strong>Folio requerido:</strong> Escribe un folio como PM-2026-XXXX o COT-2026-XXX.';
        return;
    }

    var textoOriginal = botonConsulta ? botonConsulta.textContent : '';
    if (botonConsulta) {
        botonConsulta.disabled = true;
        botonConsulta.textContent = 'Consultando...';
    }

    peticionSupabase('/rest/v1/rpc/consultar_folio', {
        method: 'POST',
        body: { p_folio: folioLimpio }
    }).then(function (datos) {
        contenedorResultado.hidden = false;
        if (!datos || !datos.ok) {
            contenedorResultado.className = 'aviso-estado aviso-alerta';
            contenedorResultado.innerHTML = '<strong>Sin coincidencias:</strong> ' + escaparHTML((datos && datos.mensaje) || 'No se encontró el folio solicitado.');
            return;
        }

        contenedorResultado.className = 'aviso-estado aviso-exito';
        if (datos.tipo === 'pedido') {
            var listaPartidas = '';
            if (Array.isArray(datos.partidas) && datos.partidas.length > 0) {
                listaPartidas = '<ul class="lista-partidas-folio">';
                for (var i = 0; i < datos.partidas.length; i++) {
                    var part = datos.partidas[i];
                    listaPartidas += '<li><strong>' + escaparHTML(part.sku) + '</strong> - ' +
                        escaparHTML(part.nombre) + ': ' + escaparHTML(part.cantidad) + ' pza(s) x ' +
                        formatearMoneda(part.precio_aplicado) + ' = <strong>' + formatearMoneda(part.importe_linea) + '</strong></li>';
                }
                listaPartidas += '</ul>';
            }

            contenedorResultado.innerHTML =
                '<h3>Pedido ' + escaparHTML(datos.folio) + ' — Estado: ' + escaparHTML(datos.estado) + '</h3>' +
                '<p><strong>Fecha de registro:</strong> ' + escaparHTML(formatearFechaHora(datos.fecha)) + ' | <strong>Comercio:</strong> ' + escaparHTML(datos.cliente) + ' (' + escaparHTML(datos.alcaldia) + ')</p>' +
                '<p><strong>Modalidad de entrega:</strong> ' + escaparHTML(datos.modalidad_entrega) + ' | <strong>Pago:</strong> ' + escaparHTML(datos.metodo_pago) + '</p>' +
                listaPartidas +
                '<p><strong>Total de piezas:</strong> ' + escaparHTML(datos.total_unidades) + ' pza(s) | <strong>Ahorro mayoreo:</strong> -' + formatearMoneda(datos.descuento_mayoreo) + ' | <strong>IVA:</strong> ' + formatearMoneda(datos.iva) + '</p>' +
                '<p><strong>Total facturable:</strong> ' + formatearMoneda(datos.total_pagar) + '</p>';
        } else {
            contenedorResultado.innerHTML =
                '<h3>Cotización ' + escaparHTML(datos.folio) + ' — ' + escaparHTML(datos.estado) + '</h3>' +
                '<p><strong>Fecha de solicitud:</strong> ' + escaparHTML(formatearFechaHora(datos.fecha)) + '</p>' +
                '<p><strong>Empresa / Institución:</strong> ' + escaparHTML(datos.empresa) + '</p>' +
                '<p><strong>Línea de interés:</strong> ' + escaparHTML(datos.categoria_interes) + ' | <strong>Volumen estimado:</strong> ' + escaparHTML(datos.volumen_estimado) + ' piezas</p>';
        }
    }).catch(function (error) {
        contenedorResultado.hidden = false;
        contenedorResultado.className = 'aviso-estado aviso-alerta';
        contenedorResultado.innerHTML = '<strong>Error al consultar folio:</strong> ' + escaparHTML(error.message || 'No fue posible conectar con la base de datos.');
    }).finally(function () {
        if (botonConsulta) {
            botonConsulta.disabled = false;
            botonConsulta.textContent = textoOriginal;
        }
    });
}

function procesarConsultaFolio(evento) {
    evento.preventDefault();
    var input = document.getElementById('input-consultar-folio');
    if (input) {
        consultarFolioEnNube(input.value);
    }
}

document.addEventListener('DOMContentLoaded', function () {
    renderizarListasProductos();
    actualizarIndicadorCabecera();
    renderizarTablaPedido();
    cargarCatalogoDesdeNube();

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

    var formConsultaFolio = document.getElementById('form-consultar-folio');
    if (formConsultaFolio) {
        formConsultaFolio.addEventListener('submit', procesarConsultaFolio);
        try {
            var params = new URLSearchParams(window.location.search);
            var folioParam = params.get('folio');
            if (folioParam) {
                var inputFolio = document.getElementById('input-consultar-folio');
                if (inputFolio) {
                    inputFolio.value = folioParam;
                    consultarFolioEnNube(folioParam);
                }
            }
        } catch (e) {
            // Navegador sin soporte de URLSearchParams
        }
    }
});
