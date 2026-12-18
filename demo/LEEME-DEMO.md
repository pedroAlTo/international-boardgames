# Mesas 3D

## Vista previa en Netlify

Abre [las mesas del PR 3](https://deploy-preview-3--wroclawboardgames.netlify.app/#mesas). El despliegue de la rama `codex/mesas-3d` ejecuta `node demo/scripts/build.mjs`. Producción conserva `public/` como directorio de publicación.

La vista previa lee `/api/state` del propio despliegue. Las portadas proceden de los campos `cover` e `image` del catálogo. Las imágenes de BoardGameGeek pasan por el CDN de Netlify y las subidas al portal se leen desde `/api/img/`. La compilación de Netlify excluye las portadas y el catálogo de ejemplo del servidor local.

La sincronización vuelve a consultar los datos cuando la pestaña está activa y la interfaz está en reposo. Puedes montar mesas, añadir juegos, unirte y salir a modo de prueba. Recargar la página descarta estos cambios. Las pruebas no modifican las reservas del grupo. La cuenta, la administración y las votaciones quedan fuera de esta revisión visual.

## Qué probar

1. Abre tu perfil en la esquina superior derecha. **Mi meeple** está junto al apodo y al avatar. Combina color, accesorio y pegatina. Arrastra para girar la pieza. Deja vacío el texto para usar tu apodo o iniciales. **Guardar mi meeple** aplica los cambios a tu figura y conserva las preferencias en este navegador.
2. Pulsa **Unirme**, escribe un apodo nuevo y confirma. Los demás miran hacia arriba y abren un hueco. Pasa el ratón sobre una figura o toca su nombre para que te salude. **Salir de la mesa** reproduce la despedida.
3. En **Mesa libre**, pulsa **Montar mesa**. Selecciona de uno a tres juegos. El primero determina el aforo. Cada caja cae de pie. Con **Añadir juego**, la anterior se tumba dejando el título a la vista. Puedes desmontar una mesa de prueba si está vacía.
4. En **Lugares**, pulsa **Añadir foto o logo**. El modo foto cubre el marco y el modo logo muestra la imagen completa. Se admiten JPG, PNG y WebP de hasta 8 MB. Los cambios se guardan en IndexedDB en este navegador.

## Prueba local sin conexión

Desde esta carpeta ejecuta `node scripts/preview.mjs` con Node.js 18 o posterior, o abre `Abrir-demo.cmd` en Windows. Entra en [la primera mesa](http://127.0.0.1:8897/#mesas) con un navegador compatible con WebGL 2. El servidor escucha en 127.0.0.1 y conserva las pruebas en memoria hasta que lo pares con Ctrl+C. Usa un evento de ejemplo y una copia de las portadas del 17 de diciembre de 2026.

Las escenas usan Three.js r180, con su licencia incluida en `public/mesa/LICENSE`. Los lomos se componen a partir de la portada y el título de cada juego. La preferencia del sistema para reducir el movimiento desactiva los saltos y las caídas.
