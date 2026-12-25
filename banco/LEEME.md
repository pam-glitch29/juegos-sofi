# Banco familiar

Un banco de juguete con dinero de verdad: los papás guardan el efectivo y la aplicación lleva la cuenta.

- **Hija:** ve su saldo, crea apartados con meta, fecha y candado, usa la calculadora y toma 10 lecciones.
- **Papás:** agregan dinero, cobran con la tarjeta NFC, cambian intereses, crean promociones y manejan las cuentas.

Mientras `config.js` esté vacío, la página funciona como **demostración** con datos inventados.

## Ponerlo a funcionar (una sola vez, desde una computadora)

Los datos viven en una hoja de cálculo de tu Google Drive.

1. Abre [sheets.new](https://sheets.new) y ponle nombre, por ejemplo "Banco (datos)". **No la compartas con nadie.**
2. En esa hoja entra a **Extensiones > Apps Script**. Borra lo que aparezca, pega todo el contenido de `Codigo.js` y guarda.
3. Presiona **Implementar > Nueva implementación**, tipo **Aplicación web**. En "Ejecutar como" elige **Yo**
   y en "Quién tiene acceso" elige **Cualquier persona**. Google pide permiso para usar esa hoja; si avisa que el programa
   "no está verificado", es porque es tuyo: entra a **Configuración avanzada** y continúa.
4. Copia la dirección que termina en `/exec`, pégala en `config.js` y publica el cambio.
5. Abre la página una vez. El banco se instala solo y deja tu **código de inicio** en la pestaña "Inicio" de la hoja.
   Con ese código creas las tres cuentas.

"Cualquier persona" permite que la página se comunique con el banco, no que vean tu hoja. Sin usuario y contraseña no contesta nada.
Si tu cuenta de Google es de una empresa y no aparece esa opción, usa una cuenta personal.

En la hoja, **Movimientos** se puede leer cuando quieras. No la edites a mano: los saldos salen de ahí.
Para corregir algo usa "Corregir el saldo" en la aplicación. La hoja oculta "Sistema" no se toca.

Si algún día cambia `Codigo.js`: pégalo otra vez, y en **Implementar > Administrar implementaciones** edita la que ya existe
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

## Pruebas

```
cd pruebas && npm test
```
