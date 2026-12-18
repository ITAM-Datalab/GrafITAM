# Interfaz móvil (`src/components/mobile/`)

Todo lo de aquí solo se monta por debajo de `md:` (< 768 px). `App.tsx` decide con `useIsMobile()` (`matchMedia('(max-width: 767px)')`, valor inicial síncrono) y hace **render condicional**, no CSS duplicado: así nunca hay dos `PlanSelector` montados. A partir de `md:` el escritorio queda como estaba.

## Piezas

- `tabs.ts` — tipo `Tab` (`'plan' | 'semestre' | 'horario' | 'manual'`), compartido por `App` y `MobileNav` para evitar import circular.
- `useIsMobile.ts` — hook de detección.
- `BottomSheet.tsx` — hoja inferior reutilizable (fondo oscuro, Escape, `max-h-[85dvh]`, `env(safe-area-inset-bottom)`).
- `MobileHeader.tsx` — una fila: título + botón con el plan activo y `aprobados / total cr. (pct%)`. Tocarlo abre la búsqueda de plan a pantalla completa (`PlanSearchBar fullWidth autoFocus`).
- `MobilePlanToolbar.tsx` — "Disponibles" y "Aprobar las que llevo" (en escritorio viven en `PlanSelector`). Solo en la pestaña Plan.
- `MobileNav.tsx` — barra inferior Plan · Semestre · Horario · Manual · Más. **No es `position: fixed`**: es el último hijo de la columna raíz (`flex-col`), así que no tapa contenido ni hace falta padding en `<main>`.
- `MoreSheet.tsx` — Fondo, Reiniciar plan (con `confirm`, a diferencia de escritorio) y Reportar un problema.

## Reglas

- La lógica va en `src/algorithms/` (`creditProgress.ts`, con tests): los tests corren en `environment: 'node'`, sin jsdom.
- Objetivos táctiles ≥ 48 px en navegación y hojas (40 px en chips).
- Campos de texto a 16 px (`text-base md:text-sm`) o Safari hace zoom al enfocar.
- `ReportIssueModal` es controlable (`open`/`onOpenChange`/`hideTrigger`); sin props se comporta como antes.
- Los eventos `trackEvent('/tab/…')` salen de `selectTab` en `App.tsx` (`TAB_EVENTS`), igual en móvil y escritorio.
