# Coto Ahorro

Extensión de Chrome para gastar menos en [Coto Digital](https://www.coto.com.ar). Es un fork de
[Coto Sorter](https://github.com/Facunchos/sorter-coto) de Facunchos: mantiene todo lo que hacía
(precio real por kg/L con el descuento aplicado, ordenar, Vista Ligera, comparar con Carrefour y Día)
y le suma memoria de precios.

## Qué agrega

- **Veredicto en cada producto.** Debajo del precio aparece una etiqueta:
  *Nuevo mínimo*, *Mínimo en N días*, *12% bajo lo habitual*, *Precio habitual*, *Promo de siempre*,
  *8% sobre lo habitual* u **Oferta inflada** (subieron el precio regular antes del descuento y pagás lo mismo).
- **Ficha con gráfico.** Pasá el mouse por la etiqueta: precio pagado vs. regular en el tiempo, habitual, mínimo y máximo.
- **Mi lista (☆).** Marcá con la estrella lo que comprás siempre. El ícono de la extensión te muestra
  cuáles conviene comprar hoy y cuánto ahorrás contra su precio habitual. Los precios de tu lista se
  actualizan solos cada día al abrirlo, aunque no entres a Coto.
- **Oportunidades.** Lo que viste en los últimos 3 días que bajó de verdad, y las ofertas infladas aparte.
- **Backup.** Exportar / importar el historial en un `.json` (Ajustes).

El historial se arma solo mientras navegás. **Vista Ligera** guarda la categoría entera de una vez.
Cuantos más días de datos, mejor el veredicto: el primer día todo dice *Siguiendo desde hoy*.

## Instalar (Chrome / Edge / Brave)

1. Doble clic en **`Instalar.bat`** (abre la página de extensiones y esta carpeta).
2. Activá **Modo de desarrollador** (arriba a la derecha).
3. **Cargar descomprimida** → elegí esta carpeta.
4. Fijá el ícono rojo de la etiqueta en la barra para tener tu lista a mano.

Para actualizar: reemplazá los archivos y tocá ↻ en la tarjeta de la extensión.

## Cómo decide

Compara el precio de hoy contra lo que **vos** viste antes (mediana ponderada por días de los últimos 90):

| Etiqueta | Regla |
|---|---|
| Nuevo mínimo | Más barato que cualquier precio anterior y ≥2% bajo lo habitual |
| Mínimo en N días | Igual al mínimo visto y ≥2% bajo lo habitual |
| X% bajo lo habitual | ≥5% más barato que lo habitual |
| X% sobre lo habitual | ≥5% más caro que lo habitual |
| Oferta inflada | Tiene descuento, el regular subió >8% y pagás lo mismo o más |
| Promo de siempre | Tiene descuento, pero casi siempre lo tuvo (≥70% de los días) |

Las promos tipo 2x1 o 2da al 50% se guardan con su precio por unidad llevando las cantidades que pide la promo
(se ve en la ficha: *2x1 · Llevando 2*). Los descuentos con Comunidad Coto o bancos no se cuentan.

## Privacidad

Todo queda en tu navegador (`chrome.storage.local`). La única consulta externa nueva es el buscador
público que usa la propia web de Coto (`ac.cnstrc.com`), para actualizar los precios de tu lista.

## Estructura (lo nuevo)

```
src/historial.js   ← guardado de precios, análisis y gráfico (lo usan la página y el popup)
src/ahorroUI.js    ← etiqueta, estrella, ficha y aviso en cada card
popup/             ← Mi lista · Oportunidades · Ajustes
tests/             ← node tests/historial.test.js
```

## Licencia

Código abierto, igual que el original. Créditos de la base a Facunchos.
