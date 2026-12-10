# HiddenRoom

## GitHub Pages

GitHub Pages solo sirve archivos estáticos y no ejecuta el servidor Node.js ni SQLite.
Los formularios se han cambiado temporalmente a `method="get" action=""` para evitar que
GitHub Pages intentara usar envíos `POST`.

En una publicación estática no están disponibles:

- el registro de cuentas;
- el inicio y cierre de sesión;
- la comprobación de nicknames;
- las visitas a mapas persistidas;
- las rutas `/api/*`.

GitHub Pages puede mostrar las páginas, pero las operaciones que dependen de esas rutas
requieren el servidor Express ejecutándose localmente o un proveedor de alojamiento
con soporte para código de servidor y base de datos.
