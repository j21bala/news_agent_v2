# Plataforma de Inteligencia SARLAFT (news_agent_v2)

Módulos: **Análisis de Noticias**, **Cruce Masivo** (ambos con historial por analista) y **Casos de Investigación**
(mapa de vínculos, sujetos, transacciones, cronología, informe tipo ROS, evidencias con SHA-256 y auditoría inmutable).

## Puesta en marcha
1. Supabase → SQL Editor: ejecutar `supabase/casos_y_historial.sql` (tablas, RLS por analista, bucket privado `evidencias`).
2. Variables en Vercel: `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, `GROQ_API_KEY`, `TAVILY_API_KEY`, `GEMINI_API_KEY`.
3. Crear usuarios (analistas) en Supabase Auth. Cada uno solo ve sus casos, historial y evidencias.

### Procesamiento de Cruce Masivo

Cruce Masivo usa Gemini cuando `GEMINI_API_KEY` está configurada y, si Gemini falla, intenta procesar las imágenes con Groq cuando `GROQ_API_KEY` está configurada. Debe haber al menos una de esas claves en Vercel. Las imágenes se envían al proveedor que procese la solicitud; la aplicación no las guarda en la base de datos, y las respuestas del endpoint se marcan como `no-store`. La pantalla mantiene temporalmente imágenes y resultados en memoria mientras está abierta.
