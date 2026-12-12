# PagasTú.es

**Ellos gastan. Pagas tú.**

En producción, configura `SITE_URL` antes de compilar si la dirección pública para las vistas previas de enlaces difiere de `https://pagastu.es`.

Visor en español para leer la [Base de Datos Nacional de Subvenciones](https://www.infosubvenciones.es) a partir del volcado abierto de [Jaime Gómez-Obregón](https://github.com/JaimeObregon/subvenciones).

No sustituye al portal oficial. Sirve para buscar, filtrar y cruzar el extracto que ese repositorio publicó cuando la BDNS todavía no dejaba descargar el conjunto completo.

## Aviso legal, privacidad y rectificaciones

Las páginas `/aviso-legal` y `/privacidad` funcionan aunque falte el índice. El titular y el correo público se mantienen en `src/components/legal-page.tsx`. Revisa la información publicada cuando cambien los proveedores, las fuentes o los criterios de conservación.

Antes de publicar, comprueba el ámbito de la [LSSI y los datos del artículo 10](https://www.boe.es/buscar/act.php?id=BOE-A-2002-13758#a10) según el establecimiento y la actividad económica del titular. Documenta la ponderación del interés legítimo, la información a las personas que figuran en las fuentes, las condiciones aplicables a datos que revelen opiniones políticas y si procede una evaluación de impacto según el [RGPD](https://eur-lex.europa.eu/legal-content/ES/TXT/?uri=CELEX:32016R0679). Contrasta los plazos de los registros de acceso, la región y la retención de Umami con la configuración real.

Al recibir una solicitud, distingue los errores del archivo de los de origen. Revisa sin demora si se aplica el [derecho de rectificación](https://www.boe.es/eli/es/lo/1984/03/26/2/con). Comprueba también las vistas previas, las exportaciones y las cachés afectadas. Si el error procede de una importación, evita que vuelva a aparecer al reconstruir el índice.

## Analítica

Umami Cloud solo se carga con consentimiento previo en producción en `pagastu.es` y `www.pagastu.es`. El visitante puede cambiar su elección en `/privacidad#cookies`. La preferencia local tiene una validez de 180 días. Se respeta Do Not Track. Antes de cada envío se vuelve a comprobar el permiso y solo se incluyen el identificador del sitio, el dominio y la sección. Con `pnpm dev` no se carga el script.

Para desactivar la analítica, ejecuta `NEXT_PUBLIC_UMAMI_WEBSITE_ID="" pnpm build` o `docker build --build-arg NEXT_PUBLIC_UMAMI_WEBSITE_ID= -t pagastu .`. Para cambiar el identificador, usa el valor de `data-website-id` del [código de seguimiento](https://docs.umami.is/docs/collect-data) en esa misma variable.

## Qué hay en los datos de origen

El repositorio upstream está **archivado** (nota de octubre de 2025). La licencia del repositorio es **GPL-3.0**. Los ficheros de datos viven en `files/` y son CSV comprimidos, **sin cabecera** (las columnas están documentadas en `db/mongodb/data/`):

| Fichero | Tamaño comprimido | Contenido |
| --- | --- | --- |
| `convocatorias.csv.gz` | 22 MB | 350.078 convocatorias (24 jun 2008 – 25 mar 2022) |
| `juridicas_1.csv.gz` | 74 MB | Concesiones a personas jurídicas |
| `juridicas_2.csv.gz` | 72 MB | Resto de concesiones a personas jurídicas |

Entre los dos ficheros de concesiones se leen 3.810.368 filas y quedan **3.794.474** identificadores distintos (15.894 IDs aparecen en dos observaciones; el total cuenta cada ID una sola vez y conserva ambas observaciones). Las coincidencias de importe, fecha, beneficiario y convocatoria entre IDs distintos se conservan; no establecen que sean copias. El nombre de perfil es la denominación observada en más IDs, con desempate alfabético binario; se conserva el nombre de cada concesión y las variantes son buscables. Cubren del 1 ene 2018 al 24 mar 2022. Hay **894.548** beneficiarios con NIF. El índice SQLite ocupaba unos 4,9 GB antes de dejar de duplicar el texto; el tamaño esperado tras reconstruir está en [Tamaño del índice](#tamaño-del-índice).

No hay JSON, SQL ni Parquet. No hay ficheros de personas físicas: el README de origen habla de 10,5 millones de concesiones, pero en `main` solo están las de personas jurídicas. El volcado es una foto, no una serie que se actualice: los CSV entraron con el scrape de 2022 (registros sobre todo de 2014 a marzo de 2022) y los commits de 2025 solo tocan documentación.

### Columnas que trae el volcado

Los CSV no llevan cabecera. Los nombres salen de `db/mongodb/data/*-headers.csv` en el repositorio de origen. Posición 0 es la primera columna.

**Convocatorias** (13 columnas, 350.078 filas, ninguna truncada):

| # | Nombre en el origen | Qué es en la práctica |
| --- | --- | --- |
| 0 | `id` | Identificador interno del scrape. Es la clave con la que la concesión apunta a la convocatoria (`id_convocatoria`). |
| 1 | `codigo_bdns` | Código BDNS. Único en este volcado. Construye la ficha oficial `…/convocatorias/{codigo}`. |
| 2 | `MRR` | `SI` / `NO`. Solo 494 convocatorias marcadas SI. |
| 3 | `administracion` | Administración convocante, a menudo la comunidad, el municipio o `ESTADO`. |
| 4 | `departamento` | Órgano o departamento. Es el «organismo» que muestra PagasTú.es cuando viene informado. |
| 5 | `organo` | Vacío en 295.015 filas. Cuando viene, es una unidad más fina (ICEX, fundaciones estatales…). |
| 6 | `fecha_registro` | Fecha de registro en la BDNS (`dd/mm/aaaa`). No es el plazo de solicitud. |
| 7 | `titulo_convocatoria` | Título. |
| 8 | `url_bases_regul` | URL de las bases, a veces vacía o no oficial. |
| 9 | `titulo_cooficial` | Título en otra lengua. Vacío casi siempre (17.938 informados). |
| 10 | `colDesconocida1` | Siempre vacía. |
| 11 | `colDesconocida2` | Siempre `350078`, el número de filas del fichero. No es un dato de la ayuda. |
| 12 | `colDesconocida3` | Contador de fila del scrape (1…350078). |

No hay columna de procedimiento, de concesión directa, de plazo, de comunidad autónoma, de sector ni de reintegros.

**Concesiones a personas jurídicas** (17 columnas). En muestras de 80.000 filas de cada gzip todas tenían 17 campos.

| # | Nombre en el origen | Qué es en la práctica |
| --- | --- | --- |
| 0 | `id` | Identificador de la concesión. |
| 1 | `id_convocatoria` | Apunta a `convocatorias.id`. En el índice no queda ninguna concesión huérfana. |
| 2 | `administracion` | Igual que en la convocatoria. |
| 3 | `departamento` | Organismo que concede. |
| 4 | `organo` | A menudo vacío. |
| 5 | `titulo_convocatoria` | Título, repetido desde la convocatoria. |
| 6 | `url_bases_regul` | URL de bases. |
| 7 | `apli_presupuestaria` | Aplicación presupuestaria, texto libre. |
| 8 | `fecha_concesion` | Fecha de concesión. |
| 9 | `beneficiario` | NIF (letra + 7 dígitos + control) y, tras un espacio, el nombre. En la primera parte del fichero el NIF venía siempre. |
| 10 | `importe` | Importe en euros, número simple (`500`, `10000`). |
| 11 | `instrumento` | Solo cinco valores: subvención dineraria (2.953.663), garantía (825.892), préstamo (12.774), otros instrumentos (1.283), ventaja fiscal (862). |
| 12 | `ayuda_equivalente` | Subvención equivalente. En las entregas dinerarias coincide con el importe; en garantías y préstamos puede no serlo. |
| 13 | `detalles` | En las muestras solo vale `0` o `1` (casi siempre `0`). No es un reintegro ni un texto. |
| 14 | `codigo_bdns` | Mismo código BDNS de la convocatoria. |
| 15 | `valor_desconocido` | Identificador de tanda del scrape (`10413793`, `10435022`). No describe la ayuda. |
| 16 | `id_interna` | Secuencia dentro de la tanda. |

No hay columna de reintegro, de sanción, de tipo de procedimiento ni de «concesión directa». La vía directa solo se puede aproximar leyendo el título (`CONCESIÓN DIRECTA` aparece en 2.744 convocatorias; `NOMINATIV` en 53.554). Esa lectura es un proxy, no un campo de la BDNS. El enlace concesión → convocatoria sí está, por `id_convocatoria` y por `codigo_bdns`.


Para migrar una copia existente con las fuentes originales, ejecutar `python3 pipeline/source_records.py --db /ruta/copia.sqlite --rawdir /ruta/raw`. El proceso conserva observaciones, hashes del archivo y de la fila CSV normalizada, detecta contenido divergente para un mismo ID y reconstruye totales, índices de nombres y estadísticas en una transacción. La copia necesita espacio para los registros de auditoría y el diario de SQLite. Las tablas de indicadores quedan marcadas como pendientes de actualización; deben regenerarse antes de publicar la copia.

## Arquitectura

El comprimido son ~175 MB y, ya en claro, varios millones de filas. Eso no debe viajar al navegador: una búsqueda o un filtro devolvería cientos de megas y el gráfico del panel no puede agregar esa tabla en el cliente.

PagasTú.es hace otra cosa:

1. `pipeline/build_index.py` descarga los tres gzip (o reutiliza `data/raw/` si ya están), los lee en streaming y construye `data/bdns.sqlite`.
2. El índice lleva FTS5 sin copia del texto (título, organismo y código BDNS; nombre y NIF), los textos repetidos en tablas de búsqueda, índices para los filtros y tablas ya agregadas para el panel.
3. Next.js lee esa SQLite **en el servidor** con `node:sqlite` (viene con Node 22, sin servicio aparte). La mayoría de las vistas piden 20 filas por página. Proyectos pide 15.

SQLite encaja mejor aquí que DuckDB-WASM o un Parquet en el cliente: el patrón es filtrar, ordenar y paginar, no un análisis ad hoc, y un solo fichero se despliega con la aplicación. Las agregaciones del panel se calculan una vez en el pipeline para que la portada no recorra la tabla de concesiones.

El script enriquece tres campos que el CSV no trae, y la interfaz los marca como estimados:

- **Territorio.** Cruce del nombre de la administración con los municipios del INE (copia en `pipeline/vendor/municipios.csv`), las provincias y alias como `ESTADO`, `DIPUTACIÓN PROV. DE …` o `CABILDO INSULAR DE …`. Lo que no casa queda en «No determinada». La administración del Estado no se reparte por comunidad.
- **Sector.** Palabras del título (educación, vivienda, empleo…). No es la finalidad oficial de la BDNS.
- **Tipo de beneficiario.** Letra del NIF (`B` sociedad limitada, `G` asociación, `P` corporación local…).

## Proyectos bajo la lupa

En `/explorar/proyectos`, cada ficha reúne las subvenciones dinerarias de una convocatoria. El país y el tema se estiman a partir del título. El país mencionado puede diferir del lugar de ejecución. La selección de portada destaca convocatorias con varias ayudas a una entidad, al menos un país y dos temas.

`pnpm data` genera el índice de proyectos después de construir la base. Para actualizarlo en una copia existente, ejecuta `python3 pipeline/project_index.py --db data/bdns.sqlite`. Si la base incluye consultas de finalidad 20 registradas en `bdns_scope`, indica también `--dump /ruta/a/bdns-dump` para validar los ficheros de origen. La aplicación comprueba que la fecha de generación del índice coincide con la de la base antes de mostrar los resultados.

### Presupuesto oficial y concesiones

El presupuesto de una convocatoria procede de `presupuestoTotal` de la ficha oficial. Se verifica que coincidan el identificador interno y el código BDNS. La fecha que acompaña al importe corresponde a la consulta. La dotación no se suma a lo concedido. La ausencia de concesiones en el archivo de entidades tampoco significa que se hayan concedido cero euros.

Para mantener una copia entre reinicios, configura `BDNS_BUDGETS_DB` con la ruta de un SQLite independiente y escribible, distinto de `BDNS_DB`. La web consulta los presupuestos que faltan al abrir una ficha o al mostrar un proyecto sin importe concedido. Sin ruta configurada solo conserva las respuestas en memoria.

Con Node 24 puedes preparar la copia de todas las convocatorias de Proyectos de forma secuencial. El proceso prioriza las que carecen de importe concedido. Al repetirlo conserva los datos confirmados y reintenta los pendientes. Para una nueva fecha de corte genera una copia nueva y configura la web para leerla.

```bash
BDNS_DB=data/bdns.sqlite BDNS_BUDGETS_DB=data/presupuestos.sqlite node pipeline/project_budgets.mjs
```

## Limitaciones

- No se puede saber qué convocatorias están abiertas hoy: no hay fecha de inicio ni de fin del plazo. La ficha oficial sí lo publica: [infosubvenciones.es](https://www.infosubvenciones.es/bdnstrans/GE/es/convocatorias/).
- No hay personas físicas. Las concesiones del volcado empiezan en 2018 aunque haya convocatorias desde 2008.
- Cerca del 1,4 % de las convocatorias queda en «No determinada»: homónimos (Torrent está en Girona y en Valencia) y nombres que el padrón no resuelve. Los bilingües con barra (`ELCHE/ELX`, `ALCOY/ALCOI`) sí se asignan.
- Los importes de garantías y préstamos no son una entrega de dinero. El panel abre en «Solo subvenciones» y permite sumar todos los instrumentos.
- El beneficiario se agrupa por NIF. Sin NIF, por el nombre normalizado.

Las filas idénticas en beneficiario, convocatoria, fecha, importe e instrumento se conservan en la tabla, pero los totales, el panel y las alertas cuentan una sola: la de identificador más bajo. El resto queda marcado en `concesion_dup`. Sobre un índice ya construido, sin volver a bajar los CSV:

```bash
python3 pipeline/build_index.py --dedupe
```

Añade la tabla `concesion_dup` y sustituye la vista `concesiones`. No migra el resto del esquema. En un índice de este tamaño son unos minutos; el agrupado va a disco (`temp_store=FILE`) para caber en poca RAM. Después hay que rehacer los indicadores que lean importes, porque los que ya estaban calculados sumaron las copias.

Las garantías y los avales (instrumento Garantía: ICO, CERSA y el resto) no entran en el importe de subvención. El panel tiene una pestaña propia. En la ficha del beneficiario y de la convocatoria el importe de subvención y el de garantía se muestran aparte. Los indicadores de contratos suman solo subvenciones dinerarias y, si en la ventana también hay garantías, lo dicen en el texto sin mezclarlas. Sobre un índice ya construido:

```bash
python3 pipeline/build_index.py --totals
```

Añade columnas (`importe_subvencion`, `importe_garantia` y los recuentos) si faltan y rellena el panel. No vuelve a leer los CSV.
- La foto termina en 2022. Volver a lanzar el pipeline vuelve a bajar los mismos ficheros mientras el repositorio archivado no cambie. La BDNS oficial, desde la renovación del portal, ya ofrece descarga; este proyecto no la mezcla con el volcado de Obregón.

## Alertas

Los indicadores se calculan encima del índice, sin volver a leer los CSV:

```bash
python3 pipeline/alerts.py fraccionamiento
```

Son patrones descriptivos, no pruebas de incumplimiento. El cálculo agrupa por NIF, organismo y convocatoria: importes de 180.000–200.000 € en 90 días, o piezas de al menos 50.000 € que suman 190.000–200.000 € en 180 días. La referencia de 200.000 € no acredita que sea aplicable ningún régimen jurídico; faltan datos del régimen, de la elegibilidad y de la acumulación. Se incluyen entidades públicas o asociativas, universidades, importes idénticos y grupos de más de cuatro concesiones. La puntuación es descriptiva. Las tablas calculadas con versiones anteriores conservan sus antiguos filtros hasta reconstruirlas.

Benford, los múltiplos de mil y los atípicos tampoco cuentan esos NIF: una administración o una fundación no debe deformar la serie ni salir ella misma como atípico.

```bash
python3 pipeline/alerts.py concentracion
```

La concentración usa solo subvenciones dinerarias. El HHI es la suma de los cuadrados de la cuota de cada beneficiario. Se marca un organismo con al menos 20 concesiones y 4 beneficiarios si el HHI llega a 0,25 o si el mayor perceptor se lleva la mitad o más. 0,25 es la escala que el Departamento de Justicia de EE. UU. llama «muy concentrado» en un mercado; aquí es una regla de lectura, no una infracción. Los ganadores recurrentes que se guardan son entidades privadas, no universidades, con al menos cuatro años y un millón de euros acumulados. No salen en la lista hasta que se pide `?repeticion=1`. El resto de repeticiones anuales no se guarda.

```bash
python3 pipeline/alerts.py calendario
```

El calendario compara, para cada organismo, los 45 días previos a una elección con los 45 anteriores; y los 45 días posteriores a un cambio de gobierno (2 jun 2018 y 8 ene 2020) con los 45 previos. Las elecciones autonómicas solo se miran en su comunidad; las generales, en todas. El relevo de beneficiarios es un índice de Jaccard inferior a 0,30 entre dos años seguidos, con al menos 15 perceptores en cada uno. Diciembre solo se guarda si triplica la media del resto del año, y no sale en la lista salvo que se filtre ese tipo: es el cierre presupuestario.

```bash
python3 pipeline/alerts.py estadistica
```

Benford usa la desviación media absoluta de Nigrini. El corte de 0,015 marca a la mayoría de los organismos, así que la alerta publicada exige MAD por encima de 0,030, al menos 500 subvenciones y un rango de importes de al menos cien veces. La pantalla de estadística abre por los atípicos. Los múltiplos de 1.000 € se marcan solo si superan en 20 puntos la cuota global del volcado (en este extracto, cerca del 19 % de las subvenciones de 1.000 € o más). Un atípico está a 3,5 desviaciones del logaritmo del importe respecto de las demás subvenciones del mismo organismo y del mismo tipo de beneficiario.

```bash
python3 pipeline/alerts.py directa
```

No hay columna de procedimiento ni de reintegro, así que no se fabrica una «concesión directa» oficial. El sustituto cuenta títulos que dicen «concesión directa», «concessió directa» o «nominativ» y ordena los organismos por esa cuota. Es una pista de texto, no el campo que la BDNS usa por dentro.

```bash
python3 pipeline/borme.py run
```

El cruce con el BORME es un paso aparte. `pnpm data` no lo lanza, y el índice se puede construir y consultar sin él. Hace falta el índice ya generado. El script baja los sumarios de la [API de datos abiertos del BOE](https://www.boe.es/datosabiertos/api/api.php) entre el 1 ene 2016 y el 31 dic 2023, lee el XML de la sección primera (actos inscritos) y deja un extracto en `data/borme/` que no se versiona. Por defecto abre 4 descargas en paralelo y espera 0,12 s entre el inicio de cada petición. Si el servidor responde 429, alarga la pausa. El proceso se puede reanudar. La reutilización sigue las [condiciones del BOE](https://www.boe.es/informacion/aviso_legal/index.php): la interfaz cita «Basado en datos de la Agencia Estatal Boletín Oficial del Estado» y enlaza el anuncio.

No se usan los PDF ni libreBORME / bormeparser. Esos proyectos ya parsean el boletín, pero a partir del PDF y con dependencias que no caben en un pipeline de biblioteca estándar. El XML oficial de la sección A, también para los años históricos, basta para constitución, capital, domicilio, nombramientos y disolución.

El BORME identifica a la sociedad por el nombre y la hoja registral. El NIF aparece en muy pocos anuncios. El emparejamiento:

1. Pasa el nombre a mayúsculas, quita tildes y puntuación.
2. Quita al final la forma social (`SOCIEDAD LIMITADA`, `S.L.`, `S.L.U.`, `S.A.`, …), de modo que el anuncio y la BDNS coincidan aunque escriban la forma distinto.
3. Si esa clave, en todo el extracto, apunta a una sola hoja y a un solo beneficiario, y el nombre tiene al menos dos palabras distintivas (o una sola palabra larga), la confianza es **alta**.
4. Si la hoja es única pero el nombre es corto o genérico (`INVERSIONES`, `SERVICIOS`, un topónimo), la confianza es **media**.
5. Si varias hojas o varios NIF comparten la clave, no se asigna ficha: queda **ambigua**.
6. Un NIF escrito en el anuncio junto a la etiqueta CIF/NIF desempata: si coincide, la confianza pasa a alta; si contradice al beneficiario, el cruce se descarta.

Las señales de sociedad usan confianza alta o media, y lo dicen en el texto. Los administradores compartidos viven en `/alertas/registro` (la ruta `/alertas/vinculos` es la de cargos públicos). Solo usan confianza alta. El mismo paso escribe `borme_admins` (NIF, nombre, cargo y fechas de publicación disponibles de nombramiento y cese; estas no prueban continuidad en el cargo) para ese otro indicador. Una persona entra si el nombre tiene al menos tres tokens; un administrador que es otra sociedad entra por su denominación normalizada. Se dejan fuera las personas que aparecen en más de 20 sociedades y los domicilios compartidos por más de 12: suelen ser homónimos o gestorías.

Reglas, todas sobre subvenciones dinerarias:

- **nueva_capital.** Constitución como mucho 365 días antes de una ayuda de al menos 10.000 €, y capital publicado de hasta 3.100 € (el mínimo legal de 3.000 y los redondeos que salen en el boletín).
- **nueva_disuelta.** Constitución en esos 365 días, una ayuda de al menos 10.000 €, y disolución, extinción o cierre provisional en los 730 días posteriores a esa ayuda.
- **importe_capital.** Capital de hasta 3.100 € y una ayuda de al menos 10.000 € y de al menos diez veces ese capital. Si la convocatoria es de IDAE o de incentivos regionales, el peso baja a 0,25 y no sale en la lista por defecto: es el vehículo de un proyecto. Un administrador compartido no recupera el peso; un cierre puede aportar otra señal contextual. `?vehiculos=1` las muestra. Lo mismo vale para **nueva_capital** en esas convocatorias.
- **disuelta_pronto.** Disolución o extinción en los 540 días posteriores a una ayuda de al menos 10.000 €.
- **administrador / socio / domicilio.** Dos o más NIF distintos cobran del mismo organismo y publican la misma persona o el mismo domicilio.

`python3 pipeline/borme.py report` imprime las tasas de cruce. `python3 pipeline/borme.py --self-check` prueba el parser con un extracto corto de un anuncio real, sin red.

### Qué salió de un pase 2016-2023

El pase cubre los 2.086 días laborables del 1 ene 2016 al 31 dic 2023 (1.984 con sección primera y 102 sin boletín). Son 4.227.767 anuncios de sociedad y 1.890.203 hojas. El 99,6 % de los anuncios trae hoja registral. Solo 13.211 (el 0,3 %) publican un NIF junto a la etiqueta CIF o NIF: el cruce es, en la práctica, por nombre. El extracto ocupa unos 2,4 GB en `data/borme/borme.sqlite` y no se versiona. El índice de la aplicación, ya con estas tablas, queda en unos 5,4 GB.

De 490.241 sociedades con NIF A, B, C o D y un nombre utilizable:

| Confianza | Sociedades | Cuota |
| --- | ---: | ---: |
| Alta | 236.773 | 48,3 % |
| Media | 38.283 | 7,8 % |
| Débil, no se usa en las señales | 6.034 | 1,2 % |
| Ambigua, varias hojas o varios NIF | 9.152 | 1,9 % |
| Sin anuncio en la ventana | 199.999 | 40,8 % |

La confianza alta o media suma el 56,1 %. El resto son sobre todo sociedades que no publicaron ningún acto entre 2016 y 2023: el BORME de esos años no es el censo histórico del registro.

En una muestra aleatoria de 20 cruces de confianza alta, los 20 nombres normalizados coinciden con el de la hoja. Cuatro anuncios se abrieron además en el XML oficial (constitución con capital de 3.000 €, extinción por fusión, disolución voluntaria) y el texto leído es el de esa sociedad. Eso mide el acierto del emparejamiento por nombre, no descarta un homónimo que no hubiera publicado nada en la ventana.

Indicadores, con el aviso de que no son pruebas:

| Señal | Casos |
| --- | ---: |
| Constituida hace poco y capital mínimo | 1.141 |
| Constituida y cerrada en poco tiempo | 24 |
| Ayuda grande frente al capital | 3.089 |
| Cierre poco después de la ayuda | 728 |
| Mismo administrador | 13.511 |
| Mismo socio único | 282 |
| Mismo domicilio | 1.571 |

Ejemplos reales del pase:

- VILLADANGOS INTERMODAL SL (B24725194) se constituye el 6 feb 2019 con 3.000 € y socio único NETWORK STEEL RESOURCES SA. En 2019 cobra del organismo de fomento de Castilla y León. Anuncio `BORME-A-2019-41-24`.
- FERROATLÁNTICA DE SABÓN SLU y FERROATLÁNTICA DE BOO SLU se constituyen el 13 ago 2019, cobran del Ministerio de Industria y el 13 oct 2021 el BORME publica su extinción por fusión en FERROATLÁNTICA SA (`BORME-A-2021-202-28`).
- CAMPO ABADIA SL (B42819029) se constituye el 1 feb 2021, cobra del instituto de competitividad de Castilla y León y se extingue el 12 ene 2023 (`BORME-A-2023-8-37`).
- Doce sociedades distintas cobran de la Consejería de Economía de Madrid y el BORME nombra administrador a GRUPO LARRUMBA HOLDING SL.

La causa del cierre se lee del texto del anuncio y se guarda en `acto.cierre` y `sociedad.cierre` (`fusion`, `escision`, `voluntaria`, `concurso`, `extincion`, `provisional`, `disolucion`). Una disolución por fusión, absorción o escisión no entra en `disuelta_pronto` ni en `nueva_disuelta`: no es una sociedad que cierra después de cobrar. El texto del indicador distingue disolución voluntaria, concurso y extinción. Rehacer solo ese indicador, sin volver a bajar el BORME y sin rehacer el cruce de nombres:

```bash
python3 pipeline/borme.py alerts
```

Si el extracto se agregó antes de guardar `cierre`, la columna queda vacía y el indicador no puede separar una fusión. En ese caso hace falta `python3 pipeline/borme.py aggregate` mientras la tabla `acto` siga en `data/borme/borme.sqlite` (no si `run` ya la compactó y tiró los anuncios). Agregar no descarga: relee los actos. Después, `alerts`.

Límites que el indicador no resuelve: el capital de 1 € puede ser una limitada en formación sucesiva, que es legal; el administrador se publica sin DNI, así que un homónimo basta para enlazar dos sociedades; el domicilio de una gestoría concentra empresas que no forman un grupo. Un extracto compactado antes de este cambio no conserva la frase del anuncio, así que no se puede reclasificar sin volver a leer esos documentos.

```bash
python3 pipeline/contratos.py
```

El cruce con contratación pública es opcional: `pnpm data` no lo descarga y el índice de subvenciones se abre igual si falta. Hace falta el SQLite ya construido. El script lee la sindicación ATOM/CODICE de la [Plataforma de Contratación del Sector Público](https://contrataciondelsectorpublico.gob.es) (datos abiertos del Ministerio de Hacienda), años 2018 a 2022, y borra cada ZIP al terminar. Con `--keep-raw` los deja en `data/raw/placsp/`, que no se versiona.

Tres canales, porque ninguno trae el conjunto entero:

| Canal | Qué publica | URL del ZIP anual |
| --- | --- | --- |
| `perfiles` | Licitaciones de órganos con perfil en la propia PLACSP, sin menores | `sindicacion_643/licitacionesPerfilesContratanteCompleto3_AAAA.zip` |
| `menores` | Contratos menores de esos mismos perfiles, desde 2018 | `sindicacion_1143/contratosMenoresPerfilesContratantes_AAAA.zip` |
| `agregadas` | Licitaciones que llegan desde plataformas autonómicas, sin menores | `sindicacion_1044/PlataformasAgregadasSinMenores_AAAA.zip` |

El fichero de un año no es «lo adjudicado ese año»: es el paquete de actualizaciones de ese año. Puede repetir un expediente y puede no traer un contrato de 2018 que solo se modificó en 2023. Se conserva la actualización más reciente y se filtra por la fecha, de 2018 a 2022. En los perfiles y en los menores esa fecha es la de adjudicación. En las plataformas agregadas el anuncio casi nunca la trae: se usa la publicación más reciente del anuncio y el texto del indicador lo dice. Solo se guardan adjudicaciones (códigos de resultado 1, 2, 8, 9 y 11) cuyo NIF ya está entre los beneficiarios. El NIF se lee aunque venga con guiones. El resto del XML no se almacena. Un mismo número de expediente en dos canales no se pisa: la clave lleva el canal.

Emparejar el organismo de la ayuda con el órgano de contratación es una aproximación. La BDNS no trae DIR3. El código se lee del anuncio (`schemeName="DIR3"` en el órgano y, si viene, en sus unidades superiores) y se asocia a un nombre ya normalizado. La normalización quita tildes y puntuación, unifica `Ajuntament`/`Concello`/`Udala` con ayuntamiento, `Xunta` con junta, y tira partículas (`de`, `la`, `y`). Un nombre que en la PLACSP apunta a un solo DIR3 puede reconocer ese código en otro anuncio, pero solo si los dos rótulos comparten una palabra propia (Patrimonio, Logroño). Algunos códigos se reutilizan en unidades que no son la misma —el del Instituto de Astrofísica de Canarias aparece también como ministerio— y en ese caso no se salta de un nombre al otro. Si el mismo nombre apunta a varios códigos, tampoco se usa.

El indicador salta, dentro de 180 días, en este orden:

1. **Mismo órgano.** El nombre normalizado coincide, o los dos lados comparten un DIR3 único, o los dos son el mismo ayuntamiento, diputación o cabildo aunque uno diga «junta de gobierno».
2. **Misma jerarquía.** El organismo de la ayuda es una unidad superior en el anuncio, o los dos títulos son el mismo ministerio o la misma consejería tras unificar renombres de 2018-2022 (Hacienda y Función Pública con Hacienda, por ejemplo).
3. **Misma administración.** Solo si el NIF del adjudicatario es de sociedad (A o B) y el contrato es menor, negociado sin publicidad (código 3 del listado 2.07; el 4 es con publicidad), tramitación de emergencia o encargo formalizado. Un NIF Q, P, S o G no entra por esta regla. Aquí entran dos consejerías distintas de la misma comunidad, no todo el Estado con todo el Estado: «Administración General del Estado» se trata como un cajón, no como un órgano. `python3 pipeline/contratos.py --alerts-only` rehace esta criba y el resto de indicadores de contratos sin volver a bajar los ZIP.

Un padre de una sola palabra («Toledo», «Murcia») no se toma como órgano: en la jerarquía es la provincia, y casaría con todos los municipios. Valencia y Valencia de Don Juan tampoco se mezclan, porque el topónimo se compara entero.

La pantalla lo etiqueta como indicador. Cada ficha dice qué regla ha saltado, enlaza las concesiones y el anuncio de la PLACSP, y se puede filtrar por territorio, año de adjudicación y organismo.

Hay un segundo indicador, `menor_umbral`, que no cruza con una subvención. Agrupa contratos menores del mismo órgano de contratación y del mismo adjudicatario cuyo importe adjudicado sin IVA y tipo publicado caen en el 90–100 % de la referencia del contrato menor: 40.000 € en obras y 15.000 € en servicios o suministros. Hace falta al menos cinco anuncios en esa banda. La puntuación sube con el número, con la cuota de un importe idéntico (por ejemplo 295 menores a 39.669,42 €) y con la cercanía al tope. Se guarda en `alert_contrato` con nivel `menor_umbral` y una muestra de anuncios en `alert_contrato_pieza`. Los importes históricos sin procedencia o tipo conocido no cumplen esta condición y requieren una nueva ingesta. No vuelve a descargar la PLACSP:

```bash
python3 pipeline/contratos.py --menor-umbral
``` No están los contratos menores de las plataformas autonómicas: el canal agregado los excluye y el de menores solo cubre perfiles alojados en la PLACSP.

Sobre este índice (concesiones a personas jurídicas, 2018–marzo de 2022) la pasada leyó 3.986.699 anuncios y guardó 1.202.741 adjudicaciones de 94.653 NIF, el 10,6 % de los 894.548 beneficiarios con NIF. De 2.324 organismos que conceden a alguien con NIF, 677 (29,1 %) tienen el mismo nombre normalizado que un órgano de la PLACSP y 211 (9,1 %) apuntan a un único DIR3; 14 nombres son ambiguos. Salen 31.995 indicadores: 7.386 del mismo órgano, 1.060 de la jerarquía y 23.549 de la misma administración (estos solo si el contrato es menor o no salió a convocatoria abierta). 27.711 son contratos menores.

Tres casos reales: Ferias Jaén S.A. (A23398001) cobra de la Diputación Provincial de Jaén y el 27/12/2019 la presidencia de esa diputación le adjudica un contrato menor de 111.520 €, 35 días después de una concesión. La Fundación APIP-ACAM (G65529661) recibe ayuda del Ayuntamiento de Barcelona y el mismo 25/01/2018 el Ajuntament de Barcelona le adjudica por negociado sin publicidad un contrato de 1,4 millones, publicado en el canal agregado. Gestión Insular de Deporte, Cultura y Ocio (A38615191) cobra del Cabildo Insular de Tenerife y ese cabildo, a través de su dirección insular de recursos humanos, le adjudica un contrato menor el mismo día.

```bash
python3 pipeline/politicos.py
python3 pipeline/vinculos.py
```

Vínculos políticos cruza dos cosas: un cargo público y el administrador de la sociedad que cobra. El cargo sale de listas abiertas. El administrador tiene que estar en la tabla `borme_admins(nif, nombre, cargo, desde, hasta)`, que construye otro proceso (el BORME) y que este comando no rellena. Sin esa tabla el comando termina sin escribir indicadores. `pipeline/fixtures/borme_admins.csv` es un ejemplo mínimo para probar el cruce antes de que existan los administradores reales:

```bash
python3 pipeline/vinculos.py --fixture
python3 pipeline/vinculos.py --self-check
```

Solo se publica una coincidencia si la puntuación de comparación de nombres llega a 0,85; no es una probabilidad de identidad. Hace falta el nombre y los dos apellidos (o un solo apellido largo y poco común), que el nombre no esté en tres o más órganos, que la subvención caiga dentro del mandato y del cargo societario, y que el órgano que concede sea el del cargo: el municipio del concejal o del alcalde, el cabildo del consejero insular, el parlamento del diputado autonómico, o el departamento del alto cargo. Un apoderado baja la nota. Si el nombramiento societario no trae fechas, también. Por debajo del umbral no se guarda la fila.

Se aplican filtros aproximados sobre nombres y socios que pueden excluir entidades municipales o públicas; la titularidad real no se ha verificado. Se descarta el NIF si empieza por P, Q, S o R; si el socio único inscrito en el BORME es una administración; o si el NIF es A o B y el nombre lleva MUNICIPAL, PÚBLICA, SOCIEDAD MIXTA, EMPRESA MUNICIPAL, PATRONATO, AYUNTAMIENTO, DIPUTACIÓN o el nombre del municipio del cargo junto a una actividad típica de empresa municipal (deporte, turismo, cultura, vivienda, puerto, club de campo). Así salen «Pública de Desarrollo Municipal de Altea», «Logroño Deporte», «Club de Campo Villa de Madrid», «Cartagena Puerto de Culturas» o «Turismo de Valladolid». Volver a lanzar `python3 pipeline/vinculos.py` rehace solo este indicador: no descarga el censo de cargos ni el BORME.

En la ingesta de noviembre de 2026 la tabla `politico` quedó en unas 152.000 filas, unos 63 MB:

| Fuente | Qué entra | Cobertura en ese cruce |
| --- | --- | --- |
| Ministerio del Interior, ficheros de candidatos electos (municipales 24 may 2015 y 26 may 2019) | Concejales. El fichero 04 son los municipios de lista cerrada; el 12, los de lista abierta (menos de 250 habitantes). | 67.185 electos en 2015 (8.091 municipios) y 66.679 en 2019 (8.120). No se guardan DNI ni fecha de nacimiento. |
| El mismo ministerio, cabildos insulares de esas dos fechas | Miembros electos del cabildo. | 150 en 2015 y 156 en 2019, siete islas. |
| Ministerio de Política Territorial, registro de alcaldes (xlsx de los mandatos 2015-2019 y 2019-2023) | Titular de la alcaldía, con posesión y baja. | 8.822 y 8.682 filas. Casi todas casan con un concejal electo del mismo municipio (8.657 y 8.494). |

Las fechas de un concejal son las del mandato (13 jun 2015 – 14 jun 2019, y 15 jun 2019 – 16 jun 2023), no el día en que esa persona tomó posesión o cesó. Quien entra a mitad de mandato por una renuncia no está, y quien dimite sigue figurando hasta el final del mandato. En los alcaldes sí constan posesión y baja.

El Interior no publica el fichero de candidatos de las elecciones autonómicas: se lo pidieron y respondió que es competencia de cada comunidad. Los CSV autonómicos que hay en datos.gob.es para este periodo son recuentos de escaños o de votos, no listas nominales reutilizables. El módulo acepta un diputado autonómico si otra carga lo inserta en `politico` con `rol = diputado`, y solo lo cruza con ayudas del propio parlamento, no con todas las de la comunidad. Los altos cargos se cruzan solo si el nombre del departamento aparece en el órgano que concede. Esta ingesta no trae una nómina estatal de altos cargos: el BOE publica los nombramientos como texto diario, no como padrón.

El Tribunal de Cuentas fiscaliza la contabilidad de los partidos en PDF. No hay un fichero reutilizable de donantes identificables para 2018-2022, y una donación no dice que el administrador sea cargo del órgano que concede. No se usa.

El indicador es solo eso. Un homónimo con los mismos apellidos puede no ser el cargo. No dice que votara la ayuda, que estuviera en la junta de gobierno ni que el expediente incumpla la Ley General de Subvenciones. La ficha enlaza la fuente oficial. El área de descargas del Interior a veces exige un reto anti-bots; si el zip falla, el script baja los mismos `.DAT` desde la copia íntegra de [JaimeObregon/infoelectoral](https://github.com/JaimeObregon/infoelectoral). La cita de cada persona sigue siendo la página del ministerio.

```bash
python3 pipeline/puertas_giratorias.py
```

Puertas giratorias es otro indicador, en `pipeline/puertas_giratorias.py`, y no toca las tablas de vínculos. Lee el índice, `data/politicos.sqlite` y `persona_cargo` en `data/borme/borme.sqlite`. Esa tabla la escribe `aggregate` y sobrevive a `--compact`, junto con `cierre` en `sociedad`. Si el extracto se compactó con una versión anterior, no hay fechas y el comando se detiene: hay que volver a bajar el BORME. `pnpm puertas` es el mismo comando.

El patrón es otro que el de vínculos. Allí el cargo y el puesto en la sociedad se solapan. Aquí la persona deja el órgano y, como muy tarde cuatro años después, el BORME la publica como administrador o consejero de una sociedad que ya cobró de ese órgano. Un subtipo aparte, `durante`, guarda el nombramiento que cae todavía en el mandato: es el solape, no la puerta de después, y pide una puntuación más alta.

Los ceses son supuestos, y la ficha lo dice:

- Un cargo de 2015 que no está en el fichero de 2019 se da por terminado el 14 jun 2019. La fecha de concejal es la del mandato, no la dimisión. Una baja de alcalde anterior solo se usa si no queda una concejalía en ese municipio con fecha posterior.
- No hay electos de 2023. Todo cargo del mandato 2019-2023 se trata como cesado el 16 jun 2023, aunque esa persona repitiera escaño.

La fecha societaria sale de `persona_cargo`: el primer nombramiento (o reelección, si no hubo nombramiento) y, si existe, uno posterior. Un cese no se toma como nombramiento. No se guarda cada anuncio intermedio, ni los apoderados, y el día es el del boletín, no el de la inscripción. Si el alta es anterior al cargo y hay otra fecha después del cese, se usa esa. Quien ya era administrador y no vuelve a ser nombrado no entra. Tampoco entran las sociedades cuyo nombre dice municipal, pública, sociedad mixta, patronato o ayuntamiento, ni los NIF que empiezan por P, Q o S. El cruce de la sociedad tiene que ser de confianza alta o media. El nombre que está en tres o más órganos, o en más de doce sociedades, se tira. El dinero son subvenciones dinerarias y, si se ha corrido el paso de contratos, adjudicaciones de la PLACSP, del mismo municipio, de una mancomunidad que lo nombra, de la isla o de la diputación, con fecha no posterior al anuncio. Lo cobrado dentro del mandato pesa más que lo cobrado solo en el hueco entre el cese y el nombramiento. Una sociedad pequeña pesa más que una grande.

La pantalla está en `/alertas/puertas-giratorias`. Cada ficha es un indicio, no una prueba.

En un servidor de 2 GB el comando no junta las tablas en memoria: recorre `persona_cargo` y agrega las ayudas en SQLite. Orientativamente, el pase completo son 20-50 minutos y 400-800 MB de residente. `--limit N` lee solo las primeras N filas de `persona_cargo` y marca la tabla como parcial.

Un extracto compactado antes de `persona_cargo` se rehace así. `fetch` no repite un día cuyos anuncios siguen en `acto`. Si `acto` se borró y `borme_doc` recuerda que ese día tenía sociedades, lo vuelve a pedir; si el proceso se corta, lo ya reescrito no se repite. Hacen falta unos 12 GB libres: `acto` vuelve a crecer y el `VACUUM` copia el fichero. Con 2 GB de RAM conviene bajar en paralelo de dos, no de cuatro.

```bash
python3 pipeline/borme.py fetch --workers 2
python3 pipeline/borme.py aggregate --compact
python3 pipeline/borme.py alerts
python3 pipeline/puertas_giratorias.py
```

La descarga de 2016-2023 son unas 10 horas. Agregar y compactar, del orden de una hora. `alerts` rehace los indicadores de sociedad con el `cierre` nuevo y no vuelve a emparejar todos los nombres. `persona_cargo` cabe por debajo de 500 MB.

```bash
python3 pipeline/boe_altos.py --from 2018-01-01 --to 2023-12-31
```

Los altos cargos del Estado salen de la sección II.A del BOE («Nombramientos, situaciones e incidencias»). El sumario de la [API de datos abiertos](https://www.boe.es/datosabiertos/api/api.php) ya trae el título del real decreto, así que no se baja cada disposición. Se guardan el XML del sumario en `data/boe/sumarios/` y las filas en `data/boe/altos.sqlite`; no se versionan. El domingo no se pide. Un festivo responde 404 y queda anotado para no repetirlo. Va una petición cada vez, con 0,2 s de pausa, y alarga la espera si el servidor contesta 429. `pnpm boe-altos` usa ese rango. Solo entran ministerios y Presidencia, no universidades ni tribunales.

Cuando ese fichero existe, `puertas_giratorias.py` añade cada cese. Si en la caché hay un nombramiento anterior en el mismo ministerio, el mandato va de una fecha a la otra. Si solo está el cese, el mandato es ese día y la sociedad tiene que nombrarle después. El órgano que vale es el ministerio, también si el rótulo de la ayuda arrastra un renombre de esos años y los dos textos comparten la palabra propia (Hacienda, Cultura). `--sin-boe` lo deja fuera. `--boe ruta` señala otro fichero.

No entran las autorizaciones de compatibilidad de la Oficina de Conflictos de Intereses ni las declaraciones de actividades del Congreso y del Senado. Quedan como fuente posible.

## Tamaño del índice

La búsqueda no usa `snippet()` ni `bm25()`. Pide coincidencias de FTS5 y luego lee la fila. El índice sigue cubriendo lo que escribe la caja de búsqueda: título, organismo y código BDNS de la convocatoria, y nombre y NIF del beneficiario. FTS5 es de contenido externo (`content=` y `content_rowid='id'`): guarda el índice invertido y no una segunda copia del texto. El cargador inserta la forma plegada (sin tildes) que ya produce la caja. Un `rebuild` releería el texto visible y partiría distinto `nº12`, `100ª` o `CORUÆA`, así que no se usa.

Lo que se repite sale de la fila de la concesión y queda en tablas de ids: organismo (administración, departamento, órgano y nombre, 2.510 combinaciones en el volcado), persona (NIF y nombre, una por beneficiario), instrumento (5), territorio, sector y tipo. El título, la URL y el código BDNS de la concesión son siempre los de su convocatoria (0 diferencias en 3.810.368 filas) y la vista los toma de ahí. Las vistas `convocatorias`, `concesiones` y `beneficiarios` conservan los nombres de columna antiguos para alertas, BORME, contratos y vínculos. La web filtra por los ids en la tabla física y solo resuelve el texto de las 20 filas de la página, para que el plan siga usando el índice.

Medida con `dbstat` en un índice de prueba de 3.000 convocatorias, 30.000 concesiones y 4.000 beneficiarios, con textos de la longitud media del volcado:

| | Con texto duplicado | FTS sin copia | Textos normalizados |
| --- | ---: | ---: | ---: |
| Fichero | 34.988.032 | 34.123.776 | 10.674.176 |
| Tabla de concesiones | 20.533.248 | 20.533.248 | 1.585.152 |
| `conv_fts_content` | 671.744 | 0 | 0 |
| `ben_fts_content` | 192.512 | 0 | 0 |

El hueco entre la segunda y la tercera columna es la normalización. Escalado a 3.794.474 concesiones, esa tabla pasa de unos 2,6 GB a unos 200 MB. La copia FTS que desaparece, ajustada a la longitud real (136 caracteres de media en la convocatoria, 34 en el beneficiario), son unos 52 MB más unos 40 MB. Los índices de organismo, tipo, territorio, instrumento y código encogen otro tanto: en la prueba, el de organismo bajó de 1.957.888 a 606.208 bytes en 30.000 filas.

Con eso, `pnpm data` debería dejar el índice en **unos 2,0 GB**, frente a los 4,9 GB anteriores. Las tablas que añaden las alertas, el BORME, los contratos y los vínculos no cambian de forma; en el pase anterior sumaban lo que separa 4,9 GB de 5,4 GB. El fichero completo, ya con esos cruces, debería quedar en **unos 2,5 GB**.

Hace falta reconstruir desde cero. Un índice a medias del esquema viejo no se migra.

```bash
pnpm data
python3 pipeline/alerts.py fraccionamiento
python3 pipeline/alerts.py concentracion
python3 pipeline/alerts.py calendario
python3 pipeline/alerts.py estadistica
python3 pipeline/alerts.py directa
python3 pipeline/contratos.py
python3 pipeline/borme.py run
python3 pipeline/politicos.py
python3 pipeline/vinculos.py
python3 pipeline/boe_altos.py --from 2018-01-01 --to 2023-12-31
python3 pipeline/puertas_giratorias.py
```

`pnpm alerts` solo lanza el fraccionamiento. `pnpm contratos`, `pnpm borme`, `pnpm politicos`, `pnpm vinculos`, `pnpm boe-altos` y `pnpm puertas` equivalen a los comandos de Python correspondientes. El orden es el de arriba: cada paso lee el índice que escribió el anterior. Puertas giratorias no hace falta para el resto, y el paso del BOE solo si se quieren altos cargos del Estado.

## Rehacer indicadores en un índice que ya existe

En el servidor (`/opt/faro-new`, base `data/bdns.sqlite`, BORME en `data/borme`, CSV en `data/raw`) no hace falta volver a bajar nada ni reconstruir el índice. Desde esa raíz, en este orden. Los tiempos son una orientación para el volcado completo en una máquina de 2 GB: el agrupado va a disco.

```bash
cd /opt/faro-new

# 1. Menores repetidos bajo el umbral. Lee placsp_contrato. No baja ZIP.
#    Unos minutos. No cambia el esquema de las concesiones; añade columnas a alert_contrato si faltan
#    y la tabla alert_contrato_pieza.
python3 pipeline/contratos.py --menor-umbral

# 2. Vínculos políticos, sin las empresas municipales. Lee politico y borme_admins.
#    Minutos. No migra esquema.
python3 pipeline/vinculos.py

# 3. Causa del cierre en el BORME y el indicador de sociedad.
#    aggregate relee data/borme (sin red) si la tabla acto sigue ahí, y rellena sociedad.cierre.
#    Si run ya borró acto, aggregate no puede recuperar la frase: alerts deja cierre vacío
#    y no descarta las fusiones. alerts rehace solo alert_borme_sociedad.
#    aggregate: del orden de una hora si hay millones de actos. alerts: unos minutos.
#    Esquema: columna cierre en acto, sociedad y borme_empresa (ALTER o tabla nueva al agregar).
python3 pipeline/borme.py aggregate
python3 pipeline/borme.py alerts

# 4. Una sola fila por concesión idéntica. No relee los CSV.
#    Unos minutos. Crea concesion_dup y sustituye la vista concesiones. No reescribe la tabla de concesiones.
python3 pipeline/build_index.py --dedupe

# 5. Separa garantías y subvenciones en los totales del panel y de las fichas.
#    Unos minutos. ALTER de columnas en beneficiario y convocatoria, y ámbito garantia en las stats.
python3 pipeline/build_index.py --totals

# 6. Indicadores de la propia BDNS, ya con filas únicas y sin garantías en las sumas.
#    Cada uno, de minutos a una hora según el paso. No migran el esquema base.
python3 pipeline/alerts.py fraccionamiento
python3 pipeline/alerts.py concentracion
python3 pipeline/alerts.py calendario
python3 pipeline/alerts.py estadistica
python3 pipeline/alerts.py directa

# 7. Cruce de contratos otra vez: misma administración solo con NIF A/B y menor o sin concurrencia,
#    y las sumas de ayuda sin garantías. Incluye otra vez el paso 1. No baja ZIP.
#    Puede tardar más que --menor-umbral porque recorre cada contrato contra las concesiones.
python3 pipeline/contratos.py --alerts-only
```

El paso 7 repite el detector de menores. Si se acaba de ejecutar el 1 y no se quiere rehacer todo el cruce, se puede omitir el 7 solo cuando no haga falta la criba de NIF A/B; en este cambio sí hace falta. `directa` no cambió de regla, pero conviene repetirlo para que lea la vista de IDs de origen.

## Arranque

Hace falta Node.js 22 y Python 3.10 o superior. El pipeline solo usa la biblioteca estándar.

```bash
pnpm install
pnpm data
pnpm dev
```

La aplicación queda en [http://127.0.0.1:43123](http://127.0.0.1:43123).

`pnpm data` descarga los CSV en `data/raw/` (no se versionan) y escribe `data/bdns.sqlite`. Si los gzip ya están y pesan más de 1 MB, no los vuelve a bajar. Para forzar la descarga, borra `data/raw/`.

El cruce con contratos públicos, si se quiere, va después y no toca el resto del índice:

```bash
pnpm contratos
```

Equivale a `python3 pipeline/contratos.py`. `--years 2018-2022`, `--feeds perfiles,menores,agregadas`, `--keep-raw`, `--alerts-only`, `--menor-umbral` y `--rebuild` están en el propio script. `--menor-umbral` solo recalcula los menores repetidos bajo el tope a partir de `placsp_contrato`. `--alerts-only` rehace todos los indicadores de contratos, también ese, sin volver a bajar los ZIP. La autocomprobación, sin red y sin base de datos:

```bash
python3 pipeline/contratos.py --self-check
```

La base se puede apuntar a otra ruta con `BDNS_DB=/ruta/bdns.sqlite`.

Comprobar el código del pipeline sin construir el índice:

```bash
python3 pipeline/build_index.py --self-check
```

## Producción

```bash
pnpm data
pnpm build
pnpm start
```

`pnpm start` escucha en el puerto 43123. Hace falta el fichero SQLite al lado del proceso: no es un sitio estático.

Imagen Docker (descarga el volcado y construye el índice durante el build):

```bash
docker build -t pagastu .
docker run --rm -p 43123:43123 pagastu
```

### Límite de solicitudes

Usa `pnpm start` también en el servicio de producción. Arranca `server.mjs`, que aplica el límite antes de que Next.js consulte SQLite o genere una imagen. Tanto `next start` como `pnpm dev` omiten este control. Con Caddy en el mismo servidor, define `LISTEN_HOST=127.0.0.1` para que solo se pueda acceder al puerto de la aplicación desde el propio servidor.

Cada dirección IPv4 o red IPv6 /64 tiene tres cupos independientes. La ráfaga es la capacidad inicial y máxima de cada cupo. La capacidad se recupera de forma continua.

| Solicitudes que llegan al servidor | Ráfaga | Recuperación por minuto |
| --- | ---: | ---: |
| Búsquedas (`/buscar`) e imágenes para compartir (`/og/`) | 10 | 30 |
| Páginas, precargas, optimización de imágenes y demás rutas | 40 | 120 |
| Archivos de `/_next/static/`, ilustraciones WebP e iconos del sitio | 150 | 1200 |

Al agotar un cupo, el servidor devuelve HTTP 429 con `Retry-After` en segundos y `Cache-Control: private, no-store`. Los contadores viven en la memoria de cada proceso y se reinician con él. Los archivos que sirve Vercel directamente quedan fuera de estos límites.

Por defecto, el servidor usa la IP de la conexión. Solo acepta la última dirección de `X-Forwarded-For` si la conexión viene de `RATE_LIMIT_TRUSTED_PROXY` (por defecto, `127.0.0.1` para Caddy local). Para acceso directo sin proxy, define la variable vacía. Si Caddy está en otro contenedor, indica su IP exacta y restringe el acceso al puerto de la aplicación.

Con Vercel delante de Caddy, comprueba que dos visitantes de redes distintas llegan con IP distintas. Si Caddy solo ve la IP de salida de Vercel, ambos comparten cupo. Configura [los proxies de confianza de Caddy](https://caddyserver.com/docs/caddyfile/options#trusted-proxies) solo para orígenes verificados, activa `trusted_proxies_strict` y usa `header_up X-Forwarded-For {client_ip}` dentro de `reverse_proxy`. Si no puedes verificar el origen, conserva la IP de la conexión y aplica también límites en Vercel.

## Actualizar desde el repositorio de origen

```bash
rm -rf data/raw data/bdns.sqlite
pnpm data
```

Las URL están fijas en `pipeline/build_index.py` y apuntan a `raw.githubusercontent.com/JaimeObregon/subvenciones/main/files/`. Un cambio en esos ficheros se incorpora al reconstruir el índice. No hay cron ni versión incremental: el upstream no publica diffs.

## Créditos

- Volcado y código del repositorio de origen: Jaime Gómez-Obregón y quienes contribuyeron a [JaimeObregon/subvenciones](https://github.com/JaimeObregon/subvenciones), licencia GPL-3.0.
- Datos de fondo: Base de Datos Nacional de Subvenciones, Ministerio de Hacienda, [infosubvenciones.es](https://www.infosubvenciones.es).
- Municipios de apoyo para estimar la comunidad autónoma: relación INE redistribuida por [codeforspain/ds-organizacion-administrativa](https://github.com/codeforspain/ds-organizacion-administrativa), incluida en `pipeline/vendor/municipios.csv`.
- Anuncios del Registro Mercantil: Agencia Estatal Boletín Oficial del Estado, [API de sumarios del BORME](https://www.boe.es/datosabiertos/api/api.php), reutilizados con las condiciones de la sede electrónica.

## Antiguos cargos públicos en la fecha de concesión

La comparación en `/alertas/puertas-giratorias/consejos` usa una instantánea agregada, independiente del listado de puertas giratorias. Para regenerarla después de preparar BDNS, BORME, electos locales y BOE, ejecuta desde la raíz

```bash
python3 pipeline/consejos.py > public/consejos.json.tmp && mv public/consejos.json.tmp public/consejos.json
python3 -m unittest tests.test_consejos
```

El proceso abre las cuatro bases en modo de lectura. Admite `BDNS_DB`, `BORME_DB`, `POLITICOS_DB` y `BOE_DB`. El fichero público solo contiene agregados. Antes de publicar una nueva instantánea, comprueba que el texto de la conclusión y el ejemplo del expediente 48406855 siguen correspondiendo a los datos y vuelve a compilar.

Cada empresa aporta una observación en la primera concesión positiva de subvención entre el 15 de junio de 2019 y el 16 de junio de 2023. Para empates de fecha se usa el menor ID. Se exige un cruce mercantil de confianza alta, una sola hoja candidata y cargo de persona física observado en esa fecha. El decil superior se calcula sobre la muestra cubierta, incluyendo los empates del umbral. El indicador local exige los dos apellidos y el nombre normalizados, provincia coincidente y ausencia de los dos apellidos en el mismo municipio en 2019. Para los cargos estatales se toman las dos últimas palabras del nombre como apellidos. Puede haber homónimos y errores de segmentación.

Las tasas ajustadas ponderan los grupos comunes de año, sector y número de administradores por el producto de los tamaños de ambos lados dividido por su suma. Los intervalos de la razón de momios de Mantel-Haenszel usan la varianza de Robins, Breslow y Greenland. La comparación no identifica el efecto de un cargo sobre la probabilidad de obtener una subvención.
