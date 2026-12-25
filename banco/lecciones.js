// Programa de educación financiera. Los "id" deben coincidir con la lista de base-de-datos.sql.
// Cada lección: pasos para leer o jugar, preguntas y una misión que se cumple usando el banco.
export const MODULOS = [
  {
    nombre: 'Empezar a ahorrar',
    lecciones: [
      {
        id: 'origen', titulo: 'De dónde viene el dinero y a dónde se va',
        pasos: [
          { t: 'El dinero es trabajo guardado', p: ['Cuando alguien trabaja, cambia su tiempo y su esfuerzo por dinero. Luego cambia ese dinero por cosas: comida, luz, boletos del cine.', 'Por eso gastar $200 es gastar también las horas que costó ganarlos.'] },
          { t: 'Entradas y salidas', p: ['Lo que te llega se llama ingreso: un domingo, un regalo de cumpleaños, algo que vendiste.', 'Lo que se va se llama gasto. Si gastas menos de lo que te llega, te sobra. Eso que sobra es tu ahorro.'] },
          { t: 'Tu lista de movimientos', p: ['En este banco cada peso deja huella. En “Movimientos” ves de dónde llegó y en qué se fue.', 'Mucha gente grande no sabe en qué gasta. Tú vas a poder contestarlo en un minuto.'] },
        ],
        preguntas: [
          { q: 'Tu abuela te da $300 por tu cumpleaños. ¿Eso qué es?', o: ['Un gasto', 'Un ingreso', 'Un interés'], ok: 1, por: 'Es dinero que te llega, así que es un ingreso.' },
          { q: 'En el mes te llegaron $400 y gastaste $250. ¿Cuánto pudiste ahorrar?', o: ['$150', '$650', '$250'], ok: 0, por: '$400 − $250 = $150.' },
          { q: '¿Para qué sirve revisar tus movimientos?', o: ['Para que aparezca más dinero', 'Para saber en qué se va y decidir mejor'], ok: 1, por: 'Ver en qué gastas te ayuda a elegir la próxima vez.' },
        ],
        mision: { t: 'Haz tu primera compra con tu tarjeta y búscala en Movimientos.', logro: 'compra', ir: 'movimientos', boton: 'Ver movimientos' },
      },
      {
        id: 'necesito', titulo: '¿Lo necesito o lo quiero?',
        pasos: [
          { t: 'Dos clases de gastos', p: ['Necesidad: algo que te hace falta para vivir, estar sana o estudiar.', 'Deseo: algo que te gustaría tener, pero puedes estar bien sin eso. Querer cosas no tiene nada de malo. El truco es saber cuál es cuál.'] },
          { t: 'Clasifica', p: ['Toca cada cosa y decide.'], juego: 'clasificar' },
          { t: 'La regla de los tres días', p: ['Si algo se te antoja mucho, espera tres días. Si al cuarto día todavía lo quieres, piénsalo en serio.', 'Muchos antojos se van solos, y tu dinero se queda.'] },
        ],
        preguntas: [
          { q: 'Tus tenis de la escuela ya no te quedan. Unos nuevos son…', o: ['Una necesidad', 'Un deseo'], ok: 0, por: 'Los usas para ir a la escuela y ya no te quedan: hacen falta.' },
          { q: 'Tus tenis están bien, pero salió un color nuevo. Comprarlos es…', o: ['Una necesidad', 'Un deseo'], ok: 1, por: 'La misma cosa puede ser necesidad o deseo. Depende de tu situación.' },
          { q: 'Ves un juguete que te encanta y no lo conocías hasta hoy. ¿Qué te conviene?', o: ['Comprarlo antes de que se acabe', 'Esperar tres días y ver si lo sigues queriendo'], ok: 1, por: 'Esperar separa los antojos de lo que de verdad quieres.' },
        ],
        mision: null,
      },
      {
        id: 'primero', titulo: 'Primero aparta, después gasta',
        pasos: [
          { t: 'El error de casi todos', p: ['Mucha gente gasta primero y ahorra lo que sobre. El problema es que casi nunca sobra.', 'La gente que logra ahorrar lo hace al revés: en cuanto llega el dinero, aparta una parte. Después gasta el resto con tranquilidad.'] },
          { t: 'Reparte $100', p: ['Mueve la barra. ¿Cuánto apartarías cada vez que te llegan $100?'], juego: 'repartir' },
          { t: 'Lo importante es repetir', p: ['Apartar $20 cada semana durante un año da $1,040. Apartar $200 una sola vez da $200.', 'Una cantidad chica que se repite le gana a una grande que haces una vez.'] },
        ],
        preguntas: [
          { q: 'Te dan $200. ¿Cuál es el mejor orden?', o: ['Gastar, y ahorrar lo que quede', 'Apartar una parte, y gastar lo que quede'], ok: 1, por: 'Si apartas primero, tu ahorro ya está seguro.' },
          { q: 'Ahorras $20 por semana. ¿Cuánto juntas en 10 semanas?', o: ['$30', '$120', '$200'], ok: 2, por: '20 × 10 = 200, y eso sin contar el interés.' },
          { q: '¿Qué ayuda más a ahorrar?', o: ['Hacerlo siempre, aunque sea poquito', 'Hacerlo solo cuando te sobra mucho'], ok: 0, por: 'La constancia es lo que hace crecer un ahorro.' },
        ],
        mision: { t: 'Aparta dinero en tres semanas distintas. No importa cuánto.', logro: 'semanas', ir: 'apartados', boton: 'Ir a mis apartados' },
      },
    ],
  },
  {
    nombre: 'Hacer que crezca',
    lecciones: [
      {
        id: 'interes', titulo: 'Qué es el interés',
        pasos: [
          { t: 'Te pagan por esperar', p: ['Cuando guardas dinero en un apartado, el banco te paga un poco por dejarlo ahí. Ese pago se llama interés.', 'Entre más dinero tengas y más tiempo lo dejes, más te pagan.'] },
          { t: 'Cómo se lee un porcentaje', p: ['“2% al mes” quiere decir: por cada $100 que tengas guardados, ganas $2 en un mes.', 'Con $500 son cinco veces $100, así que ganas cinco veces $2: $10.'] },
          { t: 'También funciona al revés', p: ['Si pides dinero prestado, tú pagas el interés. Por eso las cosas que se compran a crédito pueden salir más caras.', 'Cuando ahorras, el interés trabaja para ti. Cuando debes, trabaja en tu contra.'] },
        ],
        preguntas: [
          { q: 'Tienes $300 guardados y te pagan 2% al mes. ¿Cuánto ganas en un mes?', o: ['$2', '$6', '$32'], ok: 1, por: 'Son tres veces $100, y por cada $100 ganas $2.' },
          { q: '¿Qué dinero gana interés en tu banco?', o: ['El que está en tus apartados', 'El que está en tu tarjeta para gastar'], ok: 0, por: 'El dinero de la tarjeta está listo para usarse. El de los apartados es el que crece.' },
          { q: 'Si pides $100 prestados con interés, al final pagas…', o: ['Menos de $100', 'Más de $100', 'Exactamente $100'], ok: 1, por: 'Devuelves los $100 más el interés.' },
        ],
        mision: { t: 'Recibe tu primer pago de interés. Se pagan los lunes.', logro: 'interes', ir: 'apartados', boton: 'Ir a mis apartados' },
      },
      {
        id: 'bolanieve', titulo: 'La bola de nieve',
        pasos: [
          { t: 'Interés sobre el interés', p: ['Imagina que te pagan 10% al mes. Pones $100 y al mes tienes $110.', 'El segundo mes el 10% ya no se calcula sobre $100, sino sobre $110. Ganas $11 y tienes $121. Tu interés también está ganando interés.'] },
          { t: 'Pruébalo', p: ['Lo azul es lo que tú pones. Lo naranja es lo que gana solo. Mueve los meses y mira qué le pasa a lo naranja.'], juego: 'simulador' },
          { t: 'El ingrediente secreto es el tiempo', p: ['Una bola de nieve chiquita que rueda mucho rato termina más grande que una mediana que rueda poquito.', 'Por eso conviene empezar pronto, y tú ya empezaste.'] },
        ],
        preguntas: [
          { q: 'Tienes $100 y ganas 10% cada mes, sin sacar nada. ¿Cuánto tienes a los dos meses?', o: ['$110', '$120', '$121'], ok: 2, por: 'Primero $110. Luego 10% de $110 son $11: $121.' },
          { q: '¿Qué frena a la bola de nieve?', o: ['Sacar el dinero a cada rato', 'Dejarlo más tiempo'], ok: 0, por: 'Si lo sacas, vuelve a empezar desde una bola chiquita.' },
          { q: 'Ana guarda $50 al mes durante 10 años. Beto guarda $50 al mes durante 5 años. ¿Quién gana más interés?', o: ['Ana', 'Beto', 'Igual los dos'], ok: 0, por: 'Ana le dio más tiempo a su dinero para crecer.' },
        ],
        mision: null,
      },
      {
        id: 'candado', titulo: 'El apartado con candado',
        pasos: [
          { t: 'Un trato con el banco', p: ['Puedes prometer que no vas a tocar un dinero hasta cierta fecha. A cambio, el banco te paga un interés más alto.', 'En los bancos de adultos esto se llama inversión a plazo fijo.'] },
          { t: 'Lo que ganas y lo que sueltas', p: ['Ganas: más interés, y te proteges de tus propios antojos.', 'Sueltas: si mañana quieres ese dinero, no puedes sacarlo. Por eso solo se guarda con candado lo que estás segura de no necesitar.'] },
          { t: 'No pongas todo en un solo lugar', p: ['Una buena mezcla: algo en la tarjeta para gastar, algo en un apartado libre por si surge un imprevisto, y algo con candado para crecer.'] },
        ],
        preguntas: [
          { q: '¿Por qué el candado paga más?', o: ['Porque prometes dejar el dinero más tiempo', 'Porque es de suerte'], ok: 0, por: 'El banco premia tu paciencia y tu promesa.' },
          { q: 'La próxima semana es el cumpleaños de tu mejor amiga. ¿Dónde guardas lo del regalo?', o: ['En un apartado con candado a seis meses', 'En la tarjeta o en un apartado libre'], ok: 1, por: 'Lo vas a necesitar pronto, así que no debe tener candado.' },
          { q: '¿Qué dinero sí conviene guardar con candado?', o: ['Todo el que tengo', 'El que sé que no voy a necesitar hasta esa fecha'], ok: 1, por: 'Siempre deja algo libre para imprevistos.' },
        ],
        mision: { t: 'Abre un apartado con candado, aunque sea con poquito.', logro: 'candado', ir: 'apartados', boton: 'Ir a mis apartados' },
      },
    ],
  },
  {
    nombre: 'Planear metas',
    lecciones: [
      {
        id: 'meta', titulo: 'De sueño a meta',
        pasos: [
          { t: 'Una meta tiene tres partes', p: ['“Quiero una bici” es un sueño. “Quiero una bici de $3,000 para el 1 de diciembre” es una meta.', 'Qué quiero, cuánto cuesta y para cuándo. Con esas tres cosas ya puedes hacer cuentas.'] },
          { t: 'Pártela en pedacitos', p: ['Escribe tu meta y mira cuánto tendrías que apartar por semana.'], juego: 'planear' },
          { t: 'Si no te sale la cuenta', p: ['A veces el pedacito semanal es demasiado grande. No significa que no puedas. Tienes tres opciones:', 'Darte más tiempo, buscar una versión más barata, o encontrar cómo ganar un poco más.'] },
        ],
        preguntas: [
          { q: '¿Cuál de estas es una meta completa?', o: ['Quiero ahorrar mucho', 'Quiero juntar $600 para unos patines en marzo', 'Quiero unos patines'], ok: 1, por: 'Dice qué, cuánto y cuándo.' },
          { q: 'Quieres juntar $600 en 12 semanas. ¿Cuánto apartas por semana, sin contar interés?', o: ['$50', '$60', '$72'], ok: 0, por: '600 ÷ 12 = 50.' },
          { q: 'Solo puedes apartar $25 por semana. ¿Qué haces?', o: ['Me rindo', 'Me doy 24 semanas en lugar de 12'], ok: 1, por: '25 × 24 = 600. Llegas a la misma meta con más tiempo.' },
        ],
        mision: { t: 'Abre un apartado con precio y fecha.', logro: 'meta', ir: 'apartados', boton: 'Ir a mis apartados' },
      },
      {
        id: 'mediano', titulo: 'Metas a mediano plazo',
        pasos: [
          { t: 'Tres distancias', p: ['Corto plazo: menos de un mes. Un helado, un libro.', 'Mediano plazo: de uno a seis meses. Unos patines, un regalo especial.', 'Largo plazo: más de seis meses. Una bici, un viaje, una computadora.'] },
          { t: 'La parte difícil es la mitad', p: ['Empezar emociona y terminar también. A la mitad es cuando dan ganas de gastarlo en otra cosa.', 'Ayuda ponerle nombre a tu apartado, ver cómo se llena el frasco y celebrar cada cuarto de camino.'] },
          { t: 'Varias metas a la vez', p: ['Puedes tener una meta cercana y otra lejana. La cercana te mantiene animada mientras la lejana crece.', 'Decide cuánto va a cada una antes de que llegue el dinero.'] },
        ],
        preguntas: [
          { q: 'Hoy es enero y quieres unos patines para abril. Esa meta es a…', o: ['Corto plazo', 'Mediano plazo', 'Largo plazo'], ok: 1, por: 'Son unos tres meses: entre uno y seis.' },
          { q: 'Vas a la mitad y se te antoja otra cosa. ¿Qué te ayuda más?', o: ['Ver cuánto llevas y cuánto falta', 'Vaciar el apartado y empezar después'], ok: 0, por: 'Ver tu avance te recuerda por qué empezaste.' },
        ],
        mision: { t: 'Crea una meta para dentro de un mes o más.', logro: 'mediano', ir: 'apartados', boton: 'Ir a mis apartados' },
      },
      {
        id: 'largo', titulo: 'Metas a largo plazo',
        pasos: [
          { t: 'Pensar en tu yo del futuro', p: ['Una meta a largo plazo es un regalo que tu yo de hoy le manda a tu yo de después.', 'Aquí es donde el interés más ayuda, porque tiene muchos meses para trabajar.'] },
          { t: 'Los precios también se mueven', p: ['Con los años, muchas cosas suben de precio. Eso se llama inflación. Lo que hoy cuesta $100 quizá en un año cueste $105.', 'Por eso el dinero guardado en un cajón va perdiendo fuerza, y el que gana interés se defiende.'] },
          { t: 'Revisa el plan', p: ['En un año cambian los precios y también cambias tú. Una vez al mes, mira tu meta: ¿la sigo queriendo?, ¿voy a tiempo?', 'Cambiar una meta porque lo pensaste bien no es fallar. Es planear.'] },
        ],
        preguntas: [
          { q: '¿Qué es la inflación?', o: ['Que los precios suben con el tiempo', 'Que tu ahorro se infla solo'], ok: 0, por: 'Cuando hay inflación, con el mismo dinero compras menos cosas.' },
          { q: '¿Dónde se defiende mejor tu dinero durante un año?', o: ['En un cajón', 'En un apartado que gana interés'], ok: 1, por: 'El interés ayuda a compensar que los precios suban.' },
          { q: 'A los seis meses ya no quieres lo que estabas ahorrando. ¿Qué haces?', o: ['Compro eso de todos modos', 'Uso ese ahorro para una meta nueva que sí quiero'], ok: 1, por: 'El ahorro es tuyo. Solo cambia el destino.' },
        ],
        mision: { t: 'Crea una meta para dentro de seis meses o más.', logro: 'largo', ir: 'apartados', boton: 'Ir a mis apartados' },
      },
    ],
  },
  {
    nombre: 'Cuidar lo que tienes',
    lecciones: [
      {
        id: 'tarjeta', titulo: 'Usar bien tu tarjeta',
        pasos: [
          { t: 'La tarjeta no tiene dinero adentro', p: ['Es una llave. Tu dinero está en el banco, y la tarjeta solo dice “esta cuenta es de ella”.', 'Por eso, si la pierdes, tus papás la cancelan y te dan otra. Tu dinero sigue ahí.'] },
          { t: 'Pagar sin sentirlo', p: ['Con monedas ves cómo se vacía tu mano. Con tarjeta no lo ves, y es fácil gastar de más.', 'Antes de pagar pregúntate: ¿me alcanza?, ¿lo necesito o lo quiero?, ¿mañana me va a seguir gustando?'] },
          { t: 'Secretos y trampas', p: ['Tu PIN no se comparte con nadie más que con tus papás. Ni con tu mejor amiga.', 'Si alguien te escribe que ganaste un premio y te pide tu contraseña o dinero, es una trampa. No contestes y avísales a tus papás.'] },
        ],
        preguntas: [
          { q: 'Perdiste tu tarjeta. ¿Qué haces primero?', o: ['Avisar a mis papás para que la cancelen', 'Esperar unos días a ver si aparece'], ok: 0, por: 'Mientras más rápido avises, mejor. Tu dinero sigue en el banco.' },
          { q: 'Te llega: “¡Ganaste $5,000! Mándanos tu PIN para dártelos”. ¿Qué es?', o: ['Una buena noticia', 'Una trampa'], ok: 1, por: 'Nadie que quiera darte dinero necesita tu PIN.' },
          { q: '¿Por qué con tarjeta es fácil gastar de más?', o: ['Porque no ves salir el dinero', 'Porque la tarjeta agrega dinero'], ok: 0, por: 'Por eso ayuda revisar tu saldo antes y después de pagar.' },
        ],
        mision: null,
      },
    ],
  },
]
export const LECCIONES = MODULOS.flatMap((m) => m.lecciones)

export const COSAS = [
  { t: 'Agua para tomar', necesito: true, por: 'Sin agua no podemos vivir.' },
  { t: 'Una funda nueva para la tablet que sí tiene funda', necesito: false, por: 'La que tiene todavía sirve.' },
  { t: 'Cuadernos para la escuela', necesito: true, por: 'Los usas para estudiar.' },
  { t: 'Monedas para un videojuego', necesito: false, por: 'Es divertido, pero puedes estar bien sin eso.' },
  { t: 'Medicina cuando te enfermas', necesito: true, por: 'La salud siempre es necesidad.' },
  { t: 'Papas de la tiendita después de comer', necesito: false, por: 'Ya comiste: es un antojo.' },
]
