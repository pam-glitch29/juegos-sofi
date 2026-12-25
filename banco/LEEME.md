# Banco familiar

Un banco de juguete con dinero de verdad: los papás guardan el efectivo y la aplicación lleva la cuenta.

- **Hija:** ve su saldo, crea apartados con meta, fecha y candado, usa la calculadora y toma 10 lecciones.
- **Papás:** agregan dinero, cobran con la tarjeta NFC, cambian intereses, crean promociones y manejan las cuentas.

Mientras `config.js` esté vacío, la página funciona como **demostración** con datos inventados.

## Ponerlo a funcionar (una sola vez)

1. Crea una cuenta gratis en [supabase.com](https://supabase.com) y un proyecto nuevo. Guarda la contraseña que te pide; no se usa en la aplicación.
2. En el proyecto abre **SQL Editor**, pega todo el contenido de `base-de-datos.sql` y presiona **Run**.
   Abajo aparece tu **código de inicio**. Cópialo y no lo compartas.
3. Copia dos datos del proyecto: la **URL** (`https://….supabase.co`) y la llave pública (**publishable**, o **anon** en proyectos viejos).
   Van en `config.js`. Esas dos pueden ser públicas. La llave **secret** o **service_role** no va nunca aquí.
4. Publica los cambios y abre la página. Con el código de inicio creas las tres cuentas.

El plan gratuito de Supabase pausa los proyectos que pasan alrededor de una semana sin uso. No se pierde nada: se
reactiva desde su panel, y los intereses de esos días se calculan solos.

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
cd pruebas && npm install && npm test
```
