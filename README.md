# Plataforma de Inteligencia SARLAFT (news_agent_v2)

Módulos: **Análisis de Noticias**, **Cruce Masivo** (ambos con historial por analista) y **Casos de Investigación**
(mapa de vínculos, sujetos, transacciones, cronología, informe tipo ROS, evidencias con SHA-256 y auditoría inmutable).

## Puesta en marcha
1. Supabase → SQL Editor: ejecutar `supabase/casos_y_historial.sql` (tablas, RLS por analista, bucket privado `evidencias`).
2. Variables en Vercel: `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, `GROQ_API_KEY`, `TAVILY_API_KEY`, `GEMINI_API_KEY`.
3. Crear usuarios (analistas) en Supabase Auth. Cada uno solo ve sus casos, historial y evidencias.

### Privacidad de Cruce Masivo

Cruce Masivo envía las imágenes al proveedor de IA seleccionado para analizarlas. Para evitar que se envíen a un proveedor no aprobado, configura en Vercel:

- `CRUCE_AI_PROVIDER`: `gemini` o `groq`. Se usará solo ese proveedor; no hay fallback automático al otro.
- `CRUCE_AI_PRIVACY_CONFIRMED`: `true` únicamente después de verificar que la cuenta y el acuerdo aplicables prohíben usar los datos para entrenar modelos y cumplen la política de retención requerida.

El endpoint queda deshabilitado si falta cualquiera de estas confirmaciones o la clave del proveedor elegido (`GEMINI_API_KEY` o `GROQ_API_KEY`). La variable de confirmación es una salvaguarda operativa: el código no puede verificar el contrato, plan, retención ni uso de datos del proveedor. No la habilites sin esa verificación. El endpoint marca las respuestas como `no-store`, valida cantidad/formato y no guarda imágenes ni resultados en base de datos. La pantalla mantiene temporalmente imágenes y resultados en memoria mientras está abierta. No se encontró una llamada del flujo actual de Cruce Masivo que guarde el dashboard en el historial; posibles registros anteriores en Supabase deben revisarse por separado.
