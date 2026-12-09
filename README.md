# PlastiMayor | Sitio Web Comercial al Mayoreo

Sitio web de catálogo, cálculo de pedidos con tarifa de mayoreo automática y solicitudes de cotización para **PlastiMayor**.

## Contenido del proyecto

- `index.html`, `catalogo.html`, `comprar.html`, `contacto.html`: Vistas principales del sitio.
- `css/estilos.css`: Hoja de estilos corporativos y diseño responsivo.
- `js/app.js`: Lógica del catálogo, filtros, búsqueda, carrito persistente en `localStorage`, cálculo de descuentos por mayoreo e IVA (16%).
- `datos/productos.json`: Datos del catálogo en formato JSON.
- `img/`: Logotipos e imágenes de los productos.
- `php/` y `bd/plastimayor.sql`: Endpoints en PHP (PDO) y esquema MySQL para despliegues con servidor de base de datos.
- `documentacion/`: Documentación final, capturas y diagramas del proyecto.

## Nota sobre GitHub Pages

En **GitHub Pages** funciona toda la parte estática del sitio (navegación, catálogo, filtros, carrito persistente, cálculo de mayoreo, generación de folios de pedido y cotización mediante `localStorage`). Los scripts de `php/` y la base de datos `bd/plastimayor.sql` requieren un servidor compatible con PHP y MySQL (como XAMPP o un hosting PHP).
