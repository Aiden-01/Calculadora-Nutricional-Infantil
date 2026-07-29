# NutriCalc

Calculadora nutricional infantil para niños y niñas de **0 a 59 meses**, basada en
los patrones de crecimiento de la Organización Mundial de la Salud (OMS).

La aplicación funciona completamente en el navegador: no requiere backend, no
solicita datos identificables del paciente y no almacena las mediciones.

## Alcance de la primera versión

- Peso para longitud/talla (P/L o P/T): desnutrición aguda, riesgo de sobrepeso,
  sobrepeso y obesidad.
- Longitud/talla para edad (L/E o T/E): retardo de crecimiento.
- Peso para edad (P/E): bajo peso global y seguimiento del crecimiento.
- IMC para edad como indicador complementario.
- Puntaje Z, percentil y escala visual para cada indicador.
- Resumen de clasificaciones para una lectura rápida de la evaluación.
- Ingreso predeterminado en libras y onzas, o en kilogramos, con conversión automática.
- Ajuste de 0.7 cm cuando la posición de medición no corresponde a la esperada
  para la edad.
- Advertencia específica por indicador, sin bloquear el cálculo, cuando un puntaje
  queda fuera de los límites de plausibilidad estadística OMS.

## Tecnologías

- React 19
- Vite 8
- Tailwind CSS 4
- `@pedi-growth/core` para tablas LMS y cálculo de puntajes Z
- Vitest

## Desarrollo local

Requiere Node.js 22.12 o superior.

```bash
npm install
npm run dev
```

Comandos disponibles:

```bash
npm run dev
npm run test
npm run build
npm run preview
```

## Publicación en Vercel

1. Sube el proyecto a un repositorio de GitHub.
2. En Vercel, selecciona **Add New → Project** e importa el repositorio.
3. Vercel detectará Vite automáticamente.
4. Publica sin agregar variables de entorno.

El archivo `vercel.json` ya define `npm run build` y la carpeta de salida
`dist`.

## Uso sin conexión

Después de abrir la versión publicada una vez con internet, el navegador guarda
únicamente los archivos de la aplicación y las tablas OMS. La calculadora puede
abrirse y realizar evaluaciones posteriormente sin conexión.

Las mediciones ingresadas no se almacenan. El Service Worker solo conserva los
recursos necesarios para ejecutar la aplicación y los actualiza cuando vuelve a
haber conexión y se publica una versión nueva.

## Base metodológica

- [OMS: Patrones de crecimiento infantil](https://www.who.int/tools/child-growth-standards)
- [OMS: Peso para longitud/talla](https://www.who.int/tools/child-growth-standards/standards/weight-for-length-height)
- [OMS: Longitud/talla para edad](https://www.who.int/tools/child-growth-standards/standards/length-height-for-age)
- [OMS: Peso para edad](https://www.who.int/tools/child-growth-standards/standards/weight-for-age)
- [Protocolo para Centros de Recuperación Nutricional de Guatemala](https://portal.siinsan.gob.gt/wp-content/uploads/Guatemala-Protocolo-para-Centros-de-Recuperacion-Nutricional.pdf)

Los datos LMS integrados por `@pedi-growth/core` proceden de los repositorios de
WHO Anthro y WHO AnthroPlus. La aplicación conserva su propia capa de
clasificación en español para mostrar la terminología usada en Guatemala.

## Advertencia

Esta aplicación es una herramienta de apoyo y no sustituye la valoración
clínica ni los protocolos institucionales. Los signos de peligro o valores
extremos requieren confirmación de las mediciones y manejo por personal de
salud.
