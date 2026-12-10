-- Base de datos relacional en la nube para el sistema web de PlastiMayor
-- Gestor: PostgreSQL 17 (Supabase Cloud)
-- Compatible con despliegue estatico en GitHub Pages mediante Data API (HTTPS / PostgREST + RLS + RPC)

create table if not exists public.categorias (
    id_categoria bigint generated always as identity primary key,
    clave text not null unique,
    nombre_categoria text not null,
    descripcion text not null
);

create table if not exists public.productos (
    id_producto bigint generated always as identity primary key,
    sku text not null unique,
    clave_corta text not null unique,
    id_categoria bigint not null references public.categorias(id_categoria) on update cascade,
    nombre text not null,
    capacidad text not null,
    material text not null,
    descripcion text not null,
    precio_menudeo numeric(10,2) not null check (precio_menudeo >= 0),
    precio_mayoreo numeric(10,2) not null check (precio_mayoreo >= 0),
    minimo_mayoreo integer not null default 12 check (minimo_mayoreo >= 1),
    existencia integer not null default 100 check (existencia >= 0),
    ruta_imagen text not null,
    destacado boolean not null default false
);

create index if not exists productos_id_categoria_idx on public.productos (id_categoria);

create table if not exists public.clientes (
    id_cliente bigint generated always as identity primary key,
    nombre_comercial text not null check (length(trim(nombre_comercial)) > 0),
    rfc text default null,
    correo_electronico text not null check (position('@' in correo_electronico) > 1),
    direccion_entrega text not null check (length(trim(direccion_entrega)) > 0),
    alcaldia_municipio text not null check (length(trim(alcaldia_municipio)) > 0),
    fecha_registro timestamptz not null default now()
);

create table if not exists public.pedidos (
    id_pedido bigint generated always as identity primary key,
    folio text not null unique,
    id_cliente bigint not null references public.clientes(id_cliente) on update cascade,
    modalidad_entrega text not null check (modalidad_entrega in ('Envio en ruta CDMX', 'Recoleccion en bodega Iztacalco')),
    metodo_pago text not null check (metodo_pago in ('Transferencia SPEI', 'Tarjeta bancaria', 'PayPal Empresarial')),
    total_unidades integer not null check (total_unidades > 0),
    subtotal numeric(10,2) not null check (subtotal >= 0),
    descuento_mayoreo numeric(10,2) not null default 0.00 check (descuento_mayoreo >= 0),
    iva numeric(10,2) not null check (iva >= 0),
    total_pagar numeric(10,2) not null check (total_pagar >= 0),
    estado_pedido text not null default 'Registrado' check (estado_pedido in ('Registrado', 'En preparacion', 'Enviado', 'Entregado')),
    fecha_pedido timestamptz not null default now()
);

create index if not exists pedidos_id_cliente_idx on public.pedidos (id_cliente);

create table if not exists public.detalle_pedido (
    id_detalle bigint generated always as identity primary key,
    id_pedido bigint not null references public.pedidos(id_pedido) on delete cascade,
    id_producto bigint not null references public.productos(id_producto) on update cascade,
    cantidad integer not null check (cantidad > 0),
    precio_aplicado numeric(10,2) not null check (precio_aplicado >= 0),
    importe_linea numeric(10,2) not null check (importe_linea >= 0)
);

create index if not exists detalle_pedido_id_pedido_idx on public.detalle_pedido (id_pedido);
create index if not exists detalle_pedido_id_producto_idx on public.detalle_pedido (id_producto);

create table if not exists public.cotizaciones (
    id_cotizacion bigint generated always as identity primary key,
    folio_cotizacion text not null unique,
    empresa_solicitante text not null check (length(trim(empresa_solicitante)) > 0),
    correo_contacto text not null check (position('@' in correo_contacto) > 1),
    categoria_interes text not null check (length(trim(categoria_interes)) > 0),
    volumen_estimado integer not null check (volumen_estimado >= 50),
    comentarios text not null check (length(trim(comentarios)) > 0),
    fecha_solicitud timestamptz not null default now()
);

-- Seguridad RLS
alter table public.categorias enable row level security;
alter table public.productos enable row level security;
alter table public.clientes enable row level security;
alter table public.pedidos enable row level security;
alter table public.detalle_pedido enable row level security;
alter table public.cotizaciones enable row level security;

grant usage on schema public to anon, authenticated;
grant select on public.categorias, public.productos to anon, authenticated;

create policy categorias_lectura_publica
    on public.categorias for select to anon, authenticated using (true);

create policy productos_lectura_publica
    on public.productos for select to anon, authenticated using (true);

-- Funciones RPC transaccionales (registrar_pedido, registrar_cotizacion, consultar_folio)
create or replace function public.registrar_pedido(
    p_cliente jsonb,
    p_entrega text,
    p_pago text,
    p_partidas jsonb
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
    v_nombre text := trim(coalesce(p_cliente->>'nombre', ''));
    v_rfc text := nullif(upper(trim(coalesce(p_cliente->>'rfc', ''))), '');
    v_correo text := trim(coalesce(p_cliente->>'correo', ''));
    v_direccion text := trim(coalesce(p_cliente->>'direccion', ''));
    v_alcaldia text := trim(coalesce(p_cliente->>'alcaldia', ''));
    v_id_cliente bigint;
    v_id_pedido bigint;
    v_folio text;
    v_intentos integer := 0;
    v_item record;
    v_prod record;
    v_precio_aplicado numeric(10,2);
    v_importe_linea numeric(10,2);
    v_total_unidades integer := 0;
    v_subtotal_menudeo numeric(10,2) := 0.00;
    v_subtotal_aplicado numeric(10,2) := 0.00;
    v_descuento numeric(10,2) := 0.00;
    v_iva numeric(10,2) := 0.00;
    v_total_pagar numeric(10,2) := 0.00;
    v_fecha_pedido timestamptz;
begin
    if v_nombre = '' or v_correo = '' or position('@' in v_correo) <= 1 or v_direccion = '' or v_alcaldia = '' then
        raise exception 'Los datos de entrega del cliente están incompletos o el correo no es válido.';
    end if;
    if p_entrega not in ('Envio en ruta CDMX', 'Recoleccion en bodega Iztacalco') then
        raise exception 'Modalidad de entrega no válida.';
    end if;
    if p_pago not in ('Transferencia SPEI', 'Tarjeta bancaria', 'PayPal Empresarial') then
        raise exception 'Método de pago no válido.';
    end if;
    if p_partidas is null or jsonb_typeof(p_partidas) <> 'array' or jsonb_array_length(p_partidas) = 0 then
        raise exception 'El pedido debe incluir al menos un producto.';
    end if;

    for v_item in
        select
            trim(coalesce(elem->>'id', '')) as clave_corta,
            sum((coalesce(elem->>'cantidad', '0'))::integer)::integer as cantidad
        from jsonb_array_elements(p_partidas) as elem
        group by trim(coalesce(elem->>'id', ''))
        order by trim(coalesce(elem->>'id', ''))
    loop
        if v_item.clave_corta = '' or v_item.cantidad <= 0 then
            raise exception 'Cantidad o clave de producto inválida en las partidas.';
        end if;
        select id_producto, nombre, precio_menudeo, precio_mayoreo, minimo_mayoreo, existencia
        into v_prod from public.productos where clave_corta = v_item.clave_corta for update;

        if not found then
            raise exception 'El producto "%" no existe en el catálogo.', v_item.clave_corta;
        end if;
        if v_prod.existencia < v_item.cantidad then
            raise exception 'Existencia insuficiente para "%" (disponibles: % pzas).', v_prod.nombre, v_prod.existencia;
        end if;

        if v_item.cantidad >= v_prod.minimo_mayoreo then
            v_precio_aplicado := v_prod.precio_mayoreo;
        else
            v_precio_aplicado := v_prod.precio_menudeo;
        end if;

        v_importe_linea := round(v_item.cantidad * v_precio_aplicado, 2);
        v_total_unidades := v_total_unidades + v_item.cantidad;
        v_subtotal_menudeo := v_subtotal_menudeo + round(v_item.cantidad * v_prod.precio_menudeo, 2);
        v_subtotal_aplicado := v_subtotal_aplicado + v_importe_linea;
    end loop;

    v_descuento := v_subtotal_menudeo - v_subtotal_aplicado;
    v_iva := round(v_subtotal_aplicado * 0.16, 2);
    v_total_pagar := v_subtotal_aplicado + v_iva;

    loop
        v_folio := 'PM-2026-' || lpad((floor(1000 + random() * 9000))::integer::text, 4, '0');
        exit when not exists (select 1 from public.pedidos where folio = v_folio);
        v_intentos := v_intentos + 1;
        if v_intentos > 25 then
            v_folio := 'PM-2026-' || lpad((floor(10000 + random() * 90000))::integer::text, 5, '0');
            exit when not exists (select 1 from public.pedidos where folio = v_folio);
        end if;
    end loop;

    insert into public.clientes (nombre_comercial, rfc, correo_electronico, direccion_entrega, alcaldia_municipio)
    values (v_nombre, v_rfc, v_correo, v_direccion, v_alcaldia)
    returning id_cliente into v_id_cliente;

    insert into public.pedidos (
        folio, id_cliente, modalidad_entrega, metodo_pago,
        total_unidades, subtotal, descuento_mayoreo, iva, total_pagar
    )
    values (
        v_folio, v_id_cliente, p_entrega, p_pago,
        v_total_unidades, v_subtotal_menudeo, v_descuento, v_iva, v_total_pagar
    )
    returning id_pedido, fecha_pedido into v_id_pedido, v_fecha_pedido;

    for v_item in
        select
            trim(coalesce(elem->>'id', '')) as clave_corta,
            sum((coalesce(elem->>'cantidad', '0'))::integer)::integer as cantidad
        from jsonb_array_elements(p_partidas) as elem
        group by trim(coalesce(elem->>'id', ''))
        order by trim(coalesce(elem->>'id', ''))
    loop
        select id_producto, precio_menudeo, precio_mayoreo, minimo_mayoreo
        into v_prod from public.productos where clave_corta = v_item.clave_corta;

        if v_item.cantidad >= v_prod.minimo_mayoreo then
            v_precio_aplicado := v_prod.precio_mayoreo;
        else
            v_precio_aplicado := v_prod.precio_menudeo;
        end if;
        v_importe_linea := round(v_item.cantidad * v_precio_aplicado, 2);

        insert into public.detalle_pedido (id_pedido, id_producto, cantidad, precio_aplicado, importe_linea)
        values (v_id_pedido, v_prod.id_producto, v_item.cantidad, v_precio_aplicado, v_importe_linea);

        update public.productos set existencia = existencia - v_item.cantidad where id_producto = v_prod.id_producto;
    end loop;

    return jsonb_build_object(
        'ok', true,
        'folio', v_folio,
        'id_pedido', v_id_pedido,
        'estado_pedido', 'Registrado',
        'fecha_pedido', v_fecha_pedido,
        'total_unidades', v_total_unidades,
        'subtotal_base', v_subtotal_menudeo,
        'subtotal_con_descuento', v_subtotal_aplicado,
        'descuento_mayoreo', v_descuento,
        'iva', v_iva,
        'total_pagar', v_total_pagar
    );
end;
$$;

create or replace function public.registrar_cotizacion(
    p_empresa text,
    p_correo text,
    p_categoria text,
    p_volumen integer,
    p_comentarios text
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
    v_empresa text := trim(coalesce(p_empresa, ''));
    v_correo text := trim(coalesce(p_correo, ''));
    v_categoria text := trim(coalesce(p_categoria, ''));
    v_comentarios text := trim(coalesce(p_comentarios, ''));
    v_folio text;
    v_intentos integer := 0;
    v_id_cotizacion bigint;
    v_fecha timestamptz;
begin
    if v_empresa = '' or v_correo = '' or position('@' in v_correo) <= 1 or v_categoria = '' or v_comentarios = '' then
        raise exception 'Completa todos los campos requeridos de la cotización con un correo válido.';
    end if;
    if p_volumen is null or p_volumen < 50 then
        raise exception 'El volumen estimado para cotización especial debe ser de al menos 50 piezas.';
    end if;

    loop
        v_folio := 'COT-2026-' || lpad((floor(100 + random() * 900))::integer::text, 3, '0');
        exit when not exists (select 1 from public.cotizaciones where folio_cotizacion = v_folio);
        v_intentos := v_intentos + 1;
        if v_intentos > 25 then
            v_folio := 'COT-2026-' || lpad((floor(1000 + random() * 9000))::integer::text, 4, '0');
            exit when not exists (select 1 from public.cotizaciones where folio_cotizacion = v_folio);
        end if;
    end loop;

    insert into public.cotizaciones (
        folio_cotizacion, empresa_solicitante, correo_contacto,
        categoria_interes, volumen_estimado, comentarios
    )
    values (v_folio, v_empresa, v_correo, v_categoria, p_volumen, v_comentarios)
    returning id_cotizacion, fecha_solicitud into v_id_cotizacion, v_fecha;

    return jsonb_build_object(
        'ok', true,
        'folio_cotizacion', v_folio,
        'id_cotizacion', v_id_cotizacion,
        'fecha_solicitud', v_fecha
    );
end;
$$;

create or replace function public.consultar_folio(p_folio text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
    v_folio text := upper(trim(coalesce(p_folio, '')));
    v_pedido record;
    v_cot record;
    v_partidas jsonb;
begin
    if v_folio = '' then
        return jsonb_build_object('ok', false, 'mensaje', 'Ingresa un número de folio válido.');
    end if;

    if v_folio like 'PM-%' then
        select
            p.id_pedido, p.folio, p.modalidad_entrega, p.metodo_pago,
            p.total_unidades, p.subtotal, p.descuento_mayoreo, p.iva,
            p.total_pagar, p.estado_pedido, p.fecha_pedido,
            c.nombre_comercial, c.alcaldia_municipio
        into v_pedido
        from public.pedidos p
        inner join public.clientes c on c.id_cliente = p.id_cliente
        where upper(p.folio) = v_folio;

        if not found then
            return jsonb_build_object('ok', false, 'mensaje', 'No se encontró ningún pedido con el folio ' || v_folio || '.');
        end if;

        select coalesce(jsonb_agg(
            jsonb_build_object(
                'sku', pr.sku,
                'nombre', pr.nombre,
                'cantidad', d.cantidad,
                'precio_aplicado', d.precio_aplicado,
                'importe_linea', d.importe_linea
            ) order by d.id_detalle
        ), '[]'::jsonb)
        into v_partidas
        from public.detalle_pedido d
        inner join public.productos pr on pr.id_producto = d.id_producto
        where d.id_pedido = v_pedido.id_pedido;

        return jsonb_build_object(
            'ok', true,
            'tipo', 'pedido',
            'folio', v_pedido.folio,
            'estado', v_pedido.estado_pedido,
            'fecha', v_pedido.fecha_pedido,
            'cliente', v_pedido.nombre_comercial,
            'alcaldia', v_pedido.alcaldia_municipio,
            'modalidad_entrega', v_pedido.modalidad_entrega,
            'metodo_pago', v_pedido.metodo_pago,
            'total_unidades', v_pedido.total_unidades,
            'subtotal', v_pedido.subtotal,
            'descuento_mayoreo', v_pedido.descuento_mayoreo,
            'iva', v_pedido.iva,
            'total_pagar', v_pedido.total_pagar,
            'partidas', v_partidas
        );
    elsif v_folio like 'COT-%' then
        select folio_cotizacion, empresa_solicitante, categoria_interes, volumen_estimado, fecha_solicitud
        into v_cot from public.cotizaciones where upper(folio_cotizacion) = v_folio;

        if not found then
            return jsonb_build_object('ok', false, 'mensaje', 'No se encontró ninguna cotización con el folio ' || v_folio || '.');
        end if;

        return jsonb_build_object(
            'ok', true,
            'tipo', 'cotizacion',
            'folio', v_cot.folio_cotizacion,
            'estado', 'Recibida - En revisión comercial',
            'fecha', v_cot.fecha_solicitud,
            'empresa', v_cot.empresa_solicitante,
            'categoria_interes', v_cot.categoria_interes,
            'volumen_estimado', v_cot.volumen_estimado
        );
    else
        return jsonb_build_object('ok', false, 'mensaje', 'El folio debe comenzar con PM-2026- (pedidos) o COT-2026- (cotizaciones).');
    end if;
end;
$$;

grant execute on function public.registrar_pedido(jsonb, text, text, jsonb) to anon, authenticated;
grant execute on function public.registrar_cotizacion(text, text, text, integer, text) to anon, authenticated;
grant execute on function public.consultar_folio(text) to anon, authenticated;

-- Datos semilla iniciales
insert into public.categorias (clave, nombre_categoria, descripcion) values
('alimentos', 'Alimentos y Herméticos', 'Envases grado alimenticio con cierre seguro para cocinas, comedores y negocios de comida.'),
('industrial', 'Industrial y Bodega', 'Contenedores reforzados, cajas estibables y tarimas plásticas para almacenaje pesado.'),
('hogar-comercio', 'Hogar y Comercio', 'Cubetas, tazones, lotes surtidos y artículos de limpieza o mostrador para venta diaria.')
on conflict (clave) do nothing;

insert into public.productos (
    sku, clave_corta, id_categoria, nombre, capacidad, material,
    descripcion, precio_menudeo, precio_mayoreo, minimo_mayoreo,
    existencia, ruta_imagen, destacado
) values
('PM-450-TH', 'tupper', (select id_categoria from public.categorias where clave = 'alimentos'), 'Recipiente hermético tapa de rosca (500 cm³)', '500 cm³ (0.5 L)', 'Polipropileno grado alimenticio (PP5)', 'Envase transparente con tapa azul de rosca para conservar y transportar alimentos, salsas o porciones sin derrames.', 45.00, 38.00, 12, 480, 'img/Tupper.webp', true),
('PM-810-CI', 'contenedor', (select id_categoria from public.categorias where clave = 'industrial'), 'Contenedor organizador industrial con tapa', '600 Litros', 'Polietileno de alta densidad (HDPE)', 'Caja plástica reforzada con entrada para patín hidráulico y cubierta negra para almacenar mercancía en bodegas y comercios.', 320.00, 285.00, 6, 95, 'img/Contenedor.png', true),
('PM-620-LA', 'varios', (select id_categoria from public.categorias where clave = 'industrial'), 'Lote de artículos plásticos (Cajas y gavetas)', '60 L / 45 L / 8 L', 'Copolímero de impacto de uso rudo', 'Conjunto de caja azul con tapa articulada, cesta calada estibable roja y gaveta gris para mostrador, taller o almacén.', 250.00, 218.00, 10, 160, 'img/PlasticosVarios.webp', true),
('PM-310-KC', 'kit', (select id_categoria from public.categorias where clave = 'hogar-comercio'), 'Kit básico para hogar y comercio (Cubeta y recipientes)', 'Cubeta 12 L + 5 recipientes', 'Polipropileno virgen lavable', 'Paquete comercial con cubeta resistente de 12 litros, tazón con tapa naranja, palangana azul, contenedor rectangular y vaso.', 180.00, 155.00, 10, 220, 'img/Principal.webp', true),
('PM-455-TP', 'paquete-tuppers', (select id_categoria from public.categorias where clave = 'alimentos'), 'Caja mayorista con 24 recipientes herméticos', '24 pzas de 500 cm³', 'Polipropileno libre de BPA (PP5)', 'Empaque cerrado para reventa directa en tlapalerías, tiendas de materias primas, mercados y cocinas económicas.', 920.00, 840.00, 3, 75, 'img/Tupper.webp', false),
('PM-890-CB', 'combo-bodega', (select id_categoria from public.categorias where clave = 'industrial'), 'Paquete de 4 contenedores industriales estibables', '4 unidades de 600 L', 'HDPE estructural resistente a humedad', 'Lote para equipamiento de almacenes, empacadoras y distribuidoras de abarrotes con estiba vertical segura.', 1180.00, 1080.00, 2, 30, 'img/Contenedor.png', false)
on conflict (sku) do nothing;
