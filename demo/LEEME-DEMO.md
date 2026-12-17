# Mesas 3D · revisión local

Abre [la primera mesa](http://127.0.0.1:8897/#mesas). Si el servidor está apagado, haz doble clic en `Abrir-demo.cmd`. En Windows utiliza Node.js 18 o posterior y un navegador compatible con WebGL 2. Puedes cerrar la consola del lanzador para detener una instancia iniciada desde él.

Como alternativa, en esta carpeta ejecuta `node scripts/preview.mjs` y abre el enlace anterior. Puedes parar el servidor de esa consola con Ctrl+C. El servidor solo escucha en la dirección local 127.0.0.1.

## Qué probar

1. Pulsa **Mi meeple** y combina un color, un accesorio y una pegatina. Arrastra la figura para girarla. Si dejas el texto vacío, al apuntarte se usará tu apodo o sus iniciales. **Guardar mi meeple** conserva tus preferencias en este navegador y actualiza la pieza de tu reserva actual.
2. Usa **Unirme**, escribe un apodo nuevo y confirma la mesa. Los demás miran hacia arriba y abren un hueco para ti. Pasa el ratón sobre una figura o toca su nombre para que te salude. **Salir de la mesa** reproduce la despedida. También puedes deshacer la salida.
3. En **Previsualizar cajas**, selecciona de una a tres portadas del catálogo. Para cambiar el orden, quita y vuelve a seleccionar. El cambio es una vista previa en esa pestaña. Una recarga restaura las cajas del evento.
4. Comprueba el ambiente de la mesa de Dixit y la disposición multijuego de la segunda mesa. Si tu sistema solicita reducir el movimiento, las altas y bajas se muestran sin saltos.
5. En **Lugares**, pulsa **Añadir foto o logo**. El modo foto cubre el marco y el modo logo muestra la imagen completa. Se admiten JPG, PNG y WebP de hasta 8 MB. Los lugares y sus imágenes se guardan en IndexedDB, en este navegador. Borrar los datos del sitio también borra la personalización local.
6. En **Mesa libre**, pulsa **Montar mesa**. Selecciona de uno a tres juegos disponibles y confirma para ver caer las cajas. El primero fija la capacidad de la mesa de prueba. Al entrar un jugador, las cajas se desplazan a un lado. Puedes **Desmontar** esa mesa si está vacía.

## Alcance

La carpeta es una copia independiente de la versión `a22380f` del portal. Las 34 entradas proceden del catálogo público consultado el 17 de diciembre de 2026. Las caras delanteras usan las portadas enlazadas desde el catálogo y los lomos son aproximaciones. Las copias optimizadas están en `public/mesa/covers`. El motor es Three.js r180, con su licencia incluida en `public/mesa/LICENSE`.

El evento, anfitrión, aforos y jugadores son ejemplos. El servidor guarda las reservas y las mesas de prueba en memoria hasta reiniciarlo. Las cuentas, el panel de administración y las votaciones quedan fuera de esta prueba visual. El servidor local no requiere token BGG ni conexión a la base de datos de producción.

Para continuar el desarrollo, los componentes 3D y controles están en `public/mesa`. La conexión con las fichas del portal está en `public/index.html` y el catálogo de prueba en `scripts/catalog.json`. La demo local debe mantenerse separada del despliegue de Netlify.
