# Frontend de CardioCosting

Cliente React + Vite. Para la instalación completa, variables de entorno, base de datos y permisos de usuario, consulta el [README principal](../README.md).

## Desarrollo

```bash
npm install
npm run dev
```

La aplicación queda en `http://127.0.0.1:5175`. El cliente llama al API con la ruta relativa `/api/v1`; Vite reenvía `/api` a `http://127.0.0.1:5000` (configurable con `VITE_API_PROXY`).

## Producción

```bash
npm run build
```

El backend (`npm start` en `backend/`) sirve `frontend/dist` en `http://127.0.0.1:5000`, con el API en el mismo origen.

## Comandos

- `npm run dev`: servidor de desarrollo.
- `npm run build`: compila a `dist/`.
- `npm run preview`: sirve el build.
- `npm run lint`: ejecuta oxlint.
