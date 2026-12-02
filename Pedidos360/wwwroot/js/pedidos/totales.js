(function () {
    'use strict';

    const contenedor = document.querySelector('#lineas-pedido');
    if (!contenedor) {
        return;
    }

    const esperaMs = 300;
    const dinero = valor => new Intl.NumberFormat('es-CR', { style: 'currency', currency: 'CRC', maximumFractionDigits: 2 }).format(valor);
    let temporizador;
    let ultimaPeticion = 0;

    function texto(selector, valor) {
        const elemento = document.querySelector(selector);
        if (elemento) {
            elemento.textContent = valor;
        }
    }

    function leerDecimal(valor) {
        const limpio = String(valor).trim().replace(/[\s ]/g, '');
        if (!limpio) {
            return 0;
        }
        const ultimoPunto = limpio.lastIndexOf('.');
        const ultimaComa = limpio.lastIndexOf(',');
        let normalizado = limpio;
        if (ultimaComa > ultimoPunto) {
            normalizado = limpio.replace(/\./g, '').replace(',', '.');
        } else if (ultimaComa !== -1) {
            normalizado = limpio.replace(/,/g, '');
        }
        const numero = Number(normalizado);
        return Number.isFinite(numero) ? numero : 0;
    }

    function leerLineas() {
        return [...contenedor.querySelectorAll('.linea-pedido')]
            .map(fila => ({
                productoId: Number(fila.querySelector('.selector-producto')?.value) || 0,
                cantidad: Number.parseInt(fila.querySelector('.cantidad-linea')?.value, 10) || 0,
                tipoDescuento: Number(fila.querySelector('.tipo-descuento')?.value) || 1,
                descuento: leerDecimal(fila.querySelector('.descuento-linea')?.value ?? '0')
            }))
            .filter(linea => linea.productoId > 0);
    }

    function limpiarTotales() {
        contenedor.querySelectorAll('.importe-linea').forEach(celda => { celda.textContent = dinero(0); });
        texto('#resumen-bruto', dinero(0));
        texto('#resumen-descuento', `- ${dinero(0)}`);
        texto('#resumen-subtotal', dinero(0));
        texto('#resumen-impuestos', dinero(0));
        texto('#resumen-total', dinero(0));
    }

    function mostrarResultado(resultado) {
        limpiarTotales();
        let bruto = 0;
        let descuentos = 0;
        resultado.lineas.forEach(linea => {
            bruto += linea.cantidad * linea.precioUnit;
            descuentos += linea.descuentoMonto;
            contenedor.querySelectorAll('.linea-pedido').forEach(fila => {
                if (Number(fila.querySelector('.selector-producto')?.value) === linea.productoId) {
                    fila.querySelector('.importe-linea').textContent = dinero(linea.totalLinea);
                }
            });
        });
        texto('#resumen-bruto', dinero(bruto));
        texto('#resumen-descuento', `- ${dinero(descuentos)}`);
        texto('#resumen-subtotal', dinero(resultado.subtotal));
        texto('#resumen-impuestos', dinero(resultado.impuestos));
        texto('#resumen-total', dinero(resultado.total));
    }

    async function leerError(respuesta) {
        try {
            const cuerpoError = await respuesta.json();
            const detalles = cuerpoError.errors ? Object.values(cuerpoError.errors).flat().join(' ') : '';
            return detalles || cuerpoError.title || 'No se pudo calcular el pedido.';
        } catch {
            return 'No se pudo calcular el pedido.';
        }
    }

    async function calcular() {
        const lineas = leerLineas();
        texto('#totales-error', '');
        if (lineas.length === 0) {
            limpiarTotales();
            return;
        }

        const numero = ++ultimaPeticion;
        try {
            const respuesta = await fetch('/api/pedidos/calcular', {
                method: 'POST',
                headers: window.Pedidos360.encabezadosAntiforgery(),
                body: JSON.stringify({ lineas })
            });
            if (numero !== ultimaPeticion) {
                return;
            }
            if (!respuesta.ok) {
                texto('#totales-error', await leerError(respuesta));
                return;
            }
            mostrarResultado(await respuesta.json());
        } catch {
            if (numero === ultimaPeticion) {
                texto('#totales-error', 'No se pudo conectar con el servidor.');
            }
        }
    }

    function recalcular() {
        clearTimeout(temporizador);
        temporizador = setTimeout(calcular, esperaMs);
    }

    window.Pedidos360 = window.Pedidos360 || {};
    window.Pedidos360.totales = { recalcular };
})();
