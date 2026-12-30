# Demo World: guía creativa
## Principios investigados
- Jenny Hoyos, entrevista con YouTube Shorts (enero 2025): abrir con sorpresa, sostener curiosidad y dar una respuesta clara; traducido a conflicto cotidiano, progreso visual y solución concreta. [Fuente](https://blog.youtube/creator-and-artist-stories/youtube-shorts-deep-dive/)
- Chucky, equipo de MrBeast (diciembre 2026): pensar en cada segundo y cumplir desde el inicio lo que promete el empaque; probar variantes con métricas reales. [Fuente](https://blog.youtube/creator-and-artist-stories/chucky-mrbeast-dynamic-thumbnails-video-ab-youtube-algorithm/)
- Dhar Mann: conflicto reconocible que llega a un desenlace emocional; aplicado a dueños y equipos de negocios, sin melodrama ni afirmaciones inventadas. [Fuente](https://blog.youtube/creator-and-artist-stories/four-lessons-to-grow-your-channel-from-dhar-mann/)
- TikTok Creative Codes: estructura de apertura, desarrollo y cierre; usar señales visuales y CTA claro. [Fuente](https://ads.tiktok.com/business/en/blog/creative-best-practices-top-performing-ads/)

## Formato de los episodios
15 segundos, ilustración y personajes originales tipo videojuegos de bloques, branding Solvera Labs en negro, naranja y blanco. Conflicto visible al inicio, demostración visual de una función y un CTA que lleva al demo. Formato 4:5, MP4 H.264 para compatibilidad; captions integrados y videos sin reproducción automática en el catálogo. Los escenarios son ilustrativos y las funciones se pueden probar con datos de ejemplo.
- 01 Web: ¿tu tienda cierra cuando tú duermes? → catálogo y página adaptable.
- 02 Asistente: cliente escribe fuera de horario → respuesta con datos del negocio y paso a una persona.
- 03 Agenda: dos citas en el mismo horario → disponibilidad y confirmación.
- 04 Tablero: pendiente sin responsable → tareas, fechas y estados.
- 05 Procesos: facturas repetitivas → reglas y flujo de datos.
- 06 Sistema: áreas desconectadas → módulos conectados.
- 07 Academia: mensualidades dispersas → alumnos, cobros, asistencia.

## Reproducir los videos
Con Python, Pillow, NumPy y FFmpeg (libx264) instalados, ejecuta `python scripts/demo-world/render.py web asistente agenda tablero procesos sistema academia`. El script usa el símbolo de marca del repositorio y escribe los MP4 y WebP en `public/world`. La imagen hero es una ilustración generada por separado.

## Cómo evaluar
Sin prometer viralidad: comparar retención a los tres segundos, finalización, clic a demo y clic a diagnóstico. No mezclar experiencias ni cambiar precios para un test creativo. La página no instala herramientas de seguimiento adicionales.
