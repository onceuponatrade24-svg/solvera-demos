# Solverín — dirección de voz y comportamiento
## Investigación aplicada
- [Richard E. Mayer: principios de personalización y voz en multimedia](https://www.cambridge.org/core/books/abs/cambridge-handbook-of-multimedia-learning/principles-of-multimedia-learning-based-on-social-cues-personalization-voice-and-image-principles/19309D764FD015A556334531A463DE03): en estudios de aprendizaje multimedia, el lenguaje conversacional y las voces humanas favorecen la comprensión frente a exposición formal o voz mecánica. Esto no es una garantía de conversión comercial; orienta las explicaciones sencillas.
- [Jordan Howlett y YouTube Shorts](https://blog.youtube/creator-and-artist-stories/five-tips-to-master-shorts/): partir de situaciones que el espectador reconoce y hablar con autenticidad, no adoptar una personalidad ficticia que suene forzada.
- [Jenny Hoyos y YouTube Shorts](https://blog.youtube/creator-and-artist-stories/youtube-shorts-deep-dive/): gancho inmediato, curiosidad y resolución; mantener una mini-historia con un resultado comprensible.
- [TikTok Creative Codes](https://ads.tiktok.com/business/en/blog/creative-best-practices-top-performing-ads/): apertura, desarrollo y cierre, con señales visuales y llamada a la acción clara.

## Personalidad
Solverín es la mascota-guía original de Solvera Labs: curioso, seguro, cálido y ligeramente travieso. Adulto, cercano, profesional; humor sutil, sin tratar al visitante como niño. Español mexicano, de conversación, con inflexión natural y ritmo flexible. Un problema concreto por episodio, pausa para darle énfasis, solución demostrada y una invitación breve a probarla. No usar jerga excesiva, promesas de ventas/ahorros no verificadas ni presión. Voz sintética con captions/transcripción; audio bajo demanda, no iniciar sonido sin intervención del visitante.
    
## Asesoría
La guía distingue entre función real del servicio, experiencia de demostración y personalización por diagnóstico. Recomienda en función del problema de negocio, explica implementación, límites, precios y mensualidades según los datos publicados; cuando una necesidad excede la información del catálogo, deriva al equipo para una cotización real. El catálogo sigue siendo la fuente de verdad. Las conversaciones de esta versión se resuelven localmente usando conocimiento estructurado, no son un modelo generativo ni una base de datos de clientes.
    
## Medición
Comparar clics a historias y reproducciones completas, clics a demo, preguntas frecuentes y diagnósticos iniciados, cuando se disponga de una implementación de analítica consentida. No afirmar incrementos de conversión sin datos.

## Voz y materiales publicados
Narración local sintética con [Piper, voz es_MX-ald-medium](https://huggingface.co/rhasspy/piper-voices/blob/main/es/es_MX/ald/medium/MODEL_CARD) (modelo distribuido por el repositorio MIT, conjunto ALD Unlicense y base CC0). No se usaron servicios de lectura web, voces clonadas ni música. Los siete MP4 mantienen el video original sin recodificar; audio mono de voz, nivel normalizado, duraciones verificadas de 15 s. Cada historia tiene subtítulos WebVTT. Los textos y marcas de tiempo están en `docs/solverin-narration-scripts.json`. La guía tiene audios de presentación pregrabados; el resto de sus respuestas son texto local, no voz generada en tiempo real.

Para volver a generar: instala la biblioteca de síntesis local compatible con `piper_tts.PiperVoice` y `SynthesisConfig`, NumPy y FFmpeg, descarga el modelo y su configuración desde el enlace oficial del repositorio y define `SOLVERIN_PIPER_MODEL` como ruta al ONNX. Ejecuta `python scripts/demo-world/narrate.py` desde el repositorio. No subas el modelo al repositorio ni uses claves.
