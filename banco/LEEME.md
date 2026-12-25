# Banco familiar

Un banco de juguete con dinero de verdad: los papás guardan el efectivo y la aplicación lleva la cuenta.

- **Hija o hijo:** ve su saldo, crea apartados con meta, fecha y candado, usa la calculadora y toma 10 lecciones.
- **Papás:** agregan dinero, cobran con la tarjeta NFC, cambian intereses, crean promociones y manejan las cuentas.

Una sola página sirve para todas las familias, pero **cada banco vive en el Google Drive de su familia**.
La página no guarda ni ve los datos de nadie: solo recuerda, en cada aparato, qué banco abrir.

## Crear un banco

Abre la página y presiona **Crear el banco de mi familia**. Son tres pasos: copiar la hoja, implementarla y pegar su dirección.
No hace falta GitHub ni pegar código. Con el código de la pestaña "Inicio" de tu copia creas las cuentas.
Usa una cuenta personal de Google: algunas de empresa o escuela no dejan elegir "Cualquier persona".

En **Reglas** está la liga para abrir el mismo banco en otros teléfonos.

En la hoja, **Movimientos** se puede leer cuando quieras. No la edites a mano: los saldos salen de ahí.
Para corregir algo usa "Corregir el saldo" en la aplicación. La hoja oculta "Sistema" no se toca.

Si algún día cambia `Codigo.js`: pégalo en Extensiones > Apps Script, y en **Implementar > Administrar implementaciones** edita la que ya existe
y elige **Nueva versión**. Así la dirección sigue siendo la misma.

## La tarjeta NFC

Sirve cualquier tarjeta NTAG213, NTAG215 o NTAG216. En la aplicación entra a **Tarjeta**, crea la tarjeta y sigue los pasos.
La tarjeta guarda solo una dirección web secreta, nunca dinero ni contraseñas.

- **iPhone** XS, XR o más nuevo: la lee con la pantalla encendida y desbloqueada, y abre Safari.
  Cada papá debe entrar a su cuenta una vez **en Safari**, porque el icono de la pantalla de inicio guarda su sesión aparte.
- **Android:** la lee con el NFC encendido y abre el navegador. Chrome también puede grabarla.

Solo se puede cobrar desde una sesión de papá o mamá. Quien encuentre la tarjeta solo verá la pantalla de entrada.

## Cómo se calculan los intereses

La tasa es mensual. Cada día gana `tasa ÷ 30` sobre el saldo con que cerró, y lo ganado se paga los lunes, así que
genera interés compuesto. Todo usa la hora de la Ciudad de México. Cambiar una tasa no modifica lo ya ganado.

## La plantilla

`config.js` tiene el id de una hoja sin datos, compartida para ver, con `Codigo.js` en su Apps Script. Las familias la copian.
Nunca se usa como banco. Para publicar la página en otro lado basta con estos archivos y, si quieres, tu propia plantilla.

## Pruebas

```
cd pruebas && npm test
```
