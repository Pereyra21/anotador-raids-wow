# Anotador de raids · WoW Forever

Herramienta web para anotar raids y dungeons: plantel, grupos, loot y contadores de +1 según el sistema de la guild.

**Probarla:** https://pereyra21.github.io/anotador-raids-wow/

## Qué hace

- **Jugadores:** raza, clase, especialización, rol, ILVL y enlace al perfil de Raider.IO.
- **Sesión:** banda de 10, 20 o 40 (dungeons de 5) en grupos de 5.
- **Cores:** bandas de 10, 20 o 40 y grupos de mazmorra, con su ficha de integrantes, métricas y corridas.
- **Importar del juego:** con el addon Anotador Datos, arma el grupo solo y muestra daño, curación, daño recibido, muertes e interrupciones.
- **Loot:** buscador de instancia, jefe e item; ordena a los candidatos según las reglas y suma los +1.
- **Contadores** por fase e **historial** de sesiones.

## Dónde quedan los datos

En el navegador de cada persona. Quien abra el link empieza con la herramienta vacía. Para pasar datos a otra persona, usar **Exportar copia** e **Importar copia**.

## Para modificarla

Es un sitio estático, sin build.

- `js/datos.js`: razas, clases, raids y dungeons.
- `js/loot.js`: reglas de loot y buscador.
- `js/botin.js`: items, generado con `herramientas/generar_botin.py`.

## Créditos

Los datos de items vienen de [ForeverMyBis](https://forevermybis.com) y sus fuentes; ver [LICENCIAS-DATOS.txt](LICENCIAS-DATOS.txt). Los iconos del juego son de Blizzard y se cargan desde Wowhead. Proyecto de fans, sin relación con Blizzard.
