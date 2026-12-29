/**
 * Idiomas de la interfaz: castellano y los cooficiales. La clave es el texto en castellano, así que lo que
 * falte se ve en castellano. Los nombres de estaciones y los avisos vienen de cada operador y no se traducen.
 */
export const LANGS = { es: "Castellano", ca: "Català", va: "Valencià", gl: "Galego", eu: "Euskara", oc: "Aranés" };

// [català, galego, euskara, aranés]
const TABLE = {
  "Operadores": ["Operadors", "Operadores", "Operadoreak", "Operadors"],
  "Se muestran {n} de {total}. Escribe para acotar.": ["Es mostren {n} de {total}. Escriu per acotar.", "Móstranse {n} de {total}. Escribe para afinar.", "{total}-tik {n} erakusten dira. Idatzi zehazteko.", "Se mòstren {n} de {total}. Escriu entà acotar."],
  "Inicio": ["Inici", "Inicio", "Hasiera", "Inici"],
  "Buscar": ["Cerca", "Buscar", "Bilatu", "Cercar"],
  "Panel": ["Panell", "Panel", "Panela", "Panèu"],
  "Avisos": ["Avisos", "Avisos", "Oharrak", "Avisi"],
  "Acerca de": ["Quant a", "Acerca de", "Honi buruz", "Sus"],
  "Principal": ["Principal", "Principal", "Nagusia", "Principau"],
  "Volver": ["Torna", "Volver", "Itzuli", "Tornar"],
  "Salir": ["Surt", "Saír", "Irten", "Gésser"],
  "Horario": ["Horari", "Horario", "Ordutegia", "Orari"],
  "Completa": ["Completa", "Completa", "Osoa", "Completa"],
  "Ahora": ["Ara", "Agora", "Orain", "Ara"],
  "Cambiar día y hora": ["Canvia el dia i l'hora", "Cambiar día e hora", "Aldatu eguna eta ordua", "Cambiar dia e ora"],
  "Idioma": ["Idioma", "Idioma", "Hizkuntza", "Lengua"],
  "Salidas": ["Sortides", "Saídas", "Irteerak", "Gessudes"],
  "salida": ["sortida", "saída", "irteera", "gessuda"],
  "tren": ["tren", "tren", "trena", "tren"],
  "destino": ["destinació", "destino", "helmuga", "destin"],
  "vía": ["via", "vía", "bidea", "via"],
  "Vía": ["Via", "Vía", "Bidea", "Via"],
  "Vía {via}": ["Via {via}", "Vía {via}", "{via}. bidea", "Via {via}"],
  "Suprimido": ["Suprimit", "Suprimido", "Bertan behera", "Suprimit"],
  "SUPRIMIDO {destino}": ["SUPRIMIT {destino}", "SUPRIMIDO {destino}", "BERTAN BEHERA {destino}", "SUPRIMIT {destino}"],
  "en directo": ["en directe", "en directo", "zuzenean", "en dirècte"],
  "en hora": ["puntual", "en hora", "garaiz", "a ora"],
  "Tren suprimido": ["Tren suprimit", "Tren suprimido", "Trena bertan behera", "Tren suprimit"],
  "{min} min de retraso": ["{min} min de retard", "{min} min de atraso", "{min} min-ko atzerapena", "{min} min de retard"],
  "Sin conexión": ["Sense connexió", "Sen conexión", "Konexiorik gabe", "Sense connexion"],
  "Cargando…": ["Carregant…", "Cargando…", "Kargatzen…", "Cargant…"],
  "Cargando horarios": ["Carregant els horaris", "Cargando os horarios", "Ordutegiak kargatzen", "Cargant es oraris"],
  "Sin horario publicado": ["Sense horari publicat", "Sen horario publicado", "Argitaratutako ordutegirik ez", "Sense orari publicat"],
  "No quedan salidas": ["No queden sortides", "Non quedan saídas", "Ez da irteerarik geratzen", "Non rèsten gessudes"],
  "Sin conexión: datos guardados del {fecha}": ["Sense connexió: dades desades del {fecha}", "Sen conexión: datos gardados do {fecha}", "Konexiorik gabe: gordetako datuak ({fecha})", "Sense connexion: donades sauvades deth {fecha}"],
  "Sin conexión: datos guardados, consultados el {fecha}.": ["Sense connexió: dades desades, consultades el {fecha}.", "Sen conexión: datos gardados, consultados o {fecha}.", "Konexiorik gabe: gordetako datuak, kontsulta: {fecha}.", "Sense connexion: donades sauvades, consultades eth {fecha}."],
  "Tiempo real": ["Temps real", "Tempo real", "Denbora errealean", "Temps reau"],
  "En tiempo real": ["En temps real", "En tempo real", "Denbora errealean", "En temps reau"],
  "consultando…": ["consultant…", "consultando…", "kontsultatzen…", "consultant…"],
  "retrasos y supresiones": ["retards i supressions", "atrasos e supresións", "atzerapenak eta bertan behera utzitakoak", "retards e supressions"],
  "próximos trenes": ["pròxims trens", "próximos trens", "hurrengo trenak", "pròplèus trens"],
  "vías y retrasos de Adif": ["vies i retards d'Adif", "vías e atrasos de Adif", "Adif-en bideak eta atzerapenak", "vies e retards d'Adif"],
  "ningún tren en directo ahora": ["cap tren en directe ara", "ningún tren en directo agora", "orain ez dago trenik zuzenean", "cap tren en dirècte ara"],
  "Sin tiempo real ahora": ["Ara sense temps real", "Agora sen tempo real", "Orain denbora errealik ez", "Ara sense temps reau"],
  "la fuente no responde": ["la font no respon", "a fonte non responde", "iturriak ez du erantzuten", "era hont non respon"],
  "datos guardados": ["dades desades", "datos gardados", "gordetako datuak", "donades sauvades"],
  "Horario programado": ["Horari programat", "Horario programado", "Programatutako ordutegia", "Orari programat"],
  "el tiempo real es solo para «Ahora»": ["el temps real és només per a «Ara»", "o tempo real é só para «Agora»", "denbora erreala «Orain»-erako baino ez da", "eth temps reau ei sonque entà «Ara»"],
  "Solo horario programado": ["Només horari programat", "Só horario programado", "Programatutako ordutegia bakarrik", "Sonque orari programat"],
  "sin datos en tiempo real": ["sense dades en temps real", "sen datos en tempo real", "denbora errealeko daturik ez", "sense donades en temps reau"],
  "sin datos en directo de este tren": ["sense dades en directe d'aquest tren", "sen datos en directo deste tren", "tren honen zuzeneko daturik ez", "sense donades en dirècte d'aguest tren"],
  "Sale de {estacion} a las {hora}": ["Surt de {estacion} a les {hora}", "Sae de {estacion} ás {hora}", "Irteera: {estacion}, {hora}", "Gés de {estacion} a es {hora}"],
  "Recorrido terminado en {estacion}": ["Recorregut acabat a {estacion}", "Percorrido rematado en {estacion}", "Ibilbidea amaituta: {estacion}", "Trajècte acabat en {estacion}"],
  "Según horario, en {estacion}": ["Segons l'horari, a {estacion}", "Segundo o horario, en {estacion}", "Ordutegiaren arabera: {estacion}", "Segontes er orari, en {estacion}"],
  "Según horario, entre {desde} y {hasta}": ["Segons l'horari, entre {desde} i {hasta}", "Segundo o horario, entre {desde} e {hasta}", "Ordutegiaren arabera: {desde} – {hasta} artean", "Segontes er orari, entre {desde} e {hasta}"],
  "Instalar la app": ["Instal·la l'app", "Instalar a app", "Instalatu aplikazioa", "Installar era app"],
  "En Safari, pulsa": ["A Safari, prem", "En Safari, preme", "Safarin, sakatu", "En Safari, prem"],
  "Compartir y después «Añadir a pantalla de inicio».": ["Comparteix i després «Afegeix a la pantalla d'inici».", "Compartir e despois «Engadir á pantalla de inicio».", "Partekatu eta gero «Gehitu hasierako pantailan».", "Compartir e dempús «Híger ara pantalha d'inici»."],
  "Todavía no hay ningún horario importado.": ["Encara no hi ha cap horari importat.", "Aínda non hai ningún horario importado.", "Oraindik ez dago ordutegirik inportatuta.", "Encara non i a cap orari importat."],
  "No se ha podido consultar el horario.": ["No s'ha pogut consultar l'horari.", "Non se puido consultar o horario.", "Ezin izan da ordutegia kontsultatu.", "Non s'a pogut consultar er orari."],
  "Reintentar": ["Torna-ho a provar", "Tentar de novo", "Saiatu berriro", "Tornar a temptar"],
  "Esta estación ya no está disponible.": ["Aquesta estació ja no està disponible.", "Esta estación xa non está dispoñible.", "Geltoki hau ez dago jada erabilgarri.", "Aguesta estacion ja non ei disponibla."],
  "Quitar de guardadas": ["Treu de les desades", "Quitar das gardadas", "Kendu gordetakoetatik", "Trèir des sauvades"],
  "Guardar estación": ["Desa l'estació", "Gardar estación", "Gorde geltokia", "Sauvar era estacion"],
  "Buscar otra": ["Cerca'n una altra", "Buscar outra", "Bilatu beste bat", "Cercar-ne ua auta"],
  "No hay horarios publicados para el {fecha}.": ["No hi ha horaris publicats per a {fecha}.", "Non hai horarios publicados para o {fecha}.", "Ez dago ordutegirik argitaratuta: {fecha}.", "Non i a oraris publicadi entath {fecha}."],
  "No quedan salidas programadas para ese día.": ["No queden sortides programades per a aquest dia.", "Non quedan saídas programadas para ese día.", "Ez da irteera programaturik geratzen egun horretan.", "Non rèsten gessudes programades entad aqueth dia."],
  "Estaciones cerca de mí": ["Estacions a prop meu", "Estacións preto de min", "Inguruko geltokiak", "Estacions près de jo"],
  "Este navegador no da la ubicación.": ["Aquest navegador no dona la ubicació.", "Este navegador non dá a localización.", "Nabigatzaile honek ez du kokapena ematen.", "Aguest navegador non balhe era ubicacion."],
  "No se han podido cargar las estaciones.": ["No s'han pogut carregar les estacions.", "Non se puideron cargar as estacións.", "Ezin izan dira geltokiak kargatu.", "Non s'an pogut cargar es estacions."],
  "No se ha podido saber dónde estás. Revisa el permiso de ubicación.": ["No s'ha pogut saber on ets. Revisa el permís d'ubicació.", "Non se puido saber onde estás. Revisa o permiso de localización.", "Ezin izan da jakin non zauden. Egiaztatu kokapen-baimena.", "Non s'a pogut saber a on ès. Revisa eth permís d'ubicacion."],
  "No se han podido cargar las estaciones. Revisa la conexión.": ["No s'han pogut carregar les estacions. Revisa la connexió.", "Non se puideron cargar as estacións. Revisa a conexión.", "Ezin izan dira geltokiak kargatu. Egiaztatu konexioa.", "Non s'an pogut cargar es estacions. Revisa era connexion."],
  "Todavía no hay horarios importados en el servidor.": ["Encara no hi ha horaris importats al servidor.", "Aínda non hai horarios importados no servidor.", "Oraindik ez dago ordutegirik zerbitzarian.", "Encara non i a oraris importadi en servidor."],
  "¿Desde qué estación sales?": ["Des de quina estació surts?", "Desde que estación saes?", "Zein geltokitatik abiatzen zara?", "De quina estacion gesses?"],
  "Guardadas": ["Desades", "Gardadas", "Gordetakoak", "Sauvades"],
  "Recientes": ["Recents", "Recentes", "Azkenak", "Recentes"],
  "Las estaciones que mires aparecerán aquí. Con la estrella de una estación la tendrás siempre a mano, con sus próximos trenes.": ["Les estacions que miris apareixeran aquí. Amb l'estrella d'una estació la tindràs sempre a mà, amb els pròxims trens.", "As estacións que mires aparecerán aquí. Coa estrela dunha estación teraa sempre a man, cos seus próximos trens.", "Begiratzen dituzun geltokiak hemen agertuko dira. Geltoki baten izarrarekin beti eskura izango duzu, hurrengo trenekin.", "Es estacions que guardes apareisheràn aciu. Damb era estela d'ua estacion l'auràs tostemps ara man, damb es sòns pròplèus trens."],
  "Ninguna estación coincide.": ["No hi ha cap estació que coincideixi.", "Ningunha estación coincide.", "Ez dator bat geltokirik.", "Cap estacion coïncidís."],
  "Buscar estación": ["Cerca una estació", "Buscar estación", "Bilatu geltokia", "Cercar estacion"],
  "Abrir panel": ["Obre el panell", "Abrir panel", "Ireki panela", "Daurir panèu"],
  "Filtrar por destino o parada": ["Filtra per destinació o parada", "Filtrar por destino ou parada", "Iragazi helmuga edo geltokiaren arabera", "Filtrar per destin o arrèst"],
  "¿A dónde vas?": ["On vas?", "A onde vas?", "Nora zoaz?", "A on vas?"],
  "Ningún tren de los que quedan pasa por ahí.": ["Cap dels trens que queden passa per aquí.", "Ningún dos trens que quedan pasa por aí.", "Geratzen diren trenetako bat ere ez da hortik pasatzen.", "Cap des trens que rèsten passe per aquiu."],
  "Estación": ["Estació", "Estación", "Geltokia", "Estacion"],
  "servicio del {fecha}": ["servei del {fecha}", "servizo do {fecha}", "zerbitzua: {fecha}", "servici deth {fecha}"],
  "Este tren ya no está disponible.": ["Aquest tren ja no està disponible.", "Este tren xa non está dispoñible.", "Tren hau ez dago jada erabilgarri.", "Aguest tren ja non ei disponible."],
  "Volver a los horarios": ["Torna als horaris", "Volver aos horarios", "Itzuli ordutegietara", "Tornar as oraris"],
  "Este tren ya no está en el panel de Adif.": ["Aquest tren ja no és al panell d'Adif.", "Este tren xa non está no panel de Adif.", "Tren hau ez dago jada Adif-en panelean.", "Aguest tren ja non ei en panèu d'Adif."],
  "El panel de Adif no responde.": ["El panell d'Adif no respon.", "O panel de Adif non responde.", "Adif-en panelak ez du erantzuten.", "Eth panèu d'Adif non respon."],
  "Esta estación": ["Aquesta estació", "Esta estación", "Geltoki hau", "Aguesta estacion"],
  "Tren {numero} · recorrido y horas según Adif": ["Tren {numero} · recorregut i hores segons Adif", "Tren {numero} · percorrido e horas segundo Adif", "{numero} trena · ibilbidea eta orduak Adif-en arabera", "Tren {numero} · trajècte e ores segontes Adif"],
  "No se han podido consultar los avisos de Renfe.": ["No s'han pogut consultar els avisos de Renfe.", "Non se puideron consultar os avisos de Renfe.", "Ezin izan dira Renferen oharrak kontsultatu.", "Non s'an pogut consultar es avisi de Renfe."],
  "publicados por Renfe": ["publicats per Renfe", "publicados por Renfe", "Renfek argitaratuak", "publicadi per Renfe"],
  "En la estación": ["A l'estació", "Na estación", "Geltokian", "Ena estacion"],
  "Renfe no publica ahora ningún aviso para esta estación.": ["Renfe no publica ara cap avís per a aquesta estació.", "Renfe non publica agora ningún aviso para esta estación.", "Renfek ez du orain oharrik argitaratzen geltoki honetarako.", "Renfe non publique ara cap avís entad aguesta estacion."],
  "Avisos: {n}": ["Avisos: {n}", "Avisos: {n}", "Oharrak: {n}", "Avisi: {n}"],
  "Ver panel {estilo}": ["Mostra el panell {estilo}", "Ver panel {estilo}", "Ikusi {estilo} panela", "Veir panèu {estilo}"],
  "Acerca de Railboard Departures": ["Quant a Railboard Departures", "Acerca de Railboard Departures", "Railboard Departures-i buruz", "Sus Railboard Departures"],
  "Horarios de tren, metro y tranvía en el móvil, con tiempo real donde lo hay.": ["Horaris de tren, metro i tramvia al mòbil, amb temps real on n'hi ha.", "Horarios de tren, metro e tranvía no móbil, con tempo real onde o hai.", "Tren, metro eta tranbia ordutegiak mugikorrean, denbora errealean dagoen lekuetan.", "Oraris de tren, mètro e tramvia en mobil, damb temps reau a on n'i a."],
  "Proyecto educativo": ["Projecte educatiu", "Proxecto educativo", "Hezkuntza-proiektua", "Projècte educatiu"],
  "No es oficial ni tiene relación con Renfe, Adif ni ningún otro operador. Para decidir un viaje, confirma en sus canales.": ["No és oficial ni té relació amb Renfe, Adif ni cap altre operador. Per decidir un viatge, confirma-ho als seus canals.", "Non é oficial nin ten relación con Renfe, Adif nin ningún outro operador. Para decidir unha viaxe, confírmao nas súas canles.", "Ez da ofiziala eta ez du loturarik Renfe, Adif edo beste operadore batekin. Bidaia bat erabakitzeko, egiaztatu haien kanaletan.", "Non ei oficiau ne a relacion damb Renfe, Adif ne cap aute operador. Entà decidir un viatge, confirma-lo enes sòns canaus."],
  "Datos": ["Dades", "Datos", "Datuak", "Donades"],
  "Los horarios son los que publica cada operador. El tiempo real de Renfe llega de sus datos abiertos y de los paneles de Adif, y el de Metrovalencia, de su web. El detalle está en «Fuentes y licencias», al pie.": ["Els horaris són els que publica cada operador. El temps real de Renfe arriba de les seves dades obertes i dels panells d'Adif, i el de Metrovalencia, del seu web. El detall és a «Fonts i llicències», al peu.", "Os horarios son os que publica cada operador. O tempo real de Renfe chega dos seus datos abertos e dos paneis de Adif, e o de Metrovalencia, da súa web. O detalle está en «Fontes e licenzas», ao pé.", "Ordutegiak operadore bakoitzak argitaratzen dituenak dira. Renferen denbora erreala bere datu irekietatik eta Adif-en paneletatik dator, eta Metrovalenciarena, bere webgunetik. Xehetasunak «Iturriak eta lizentziak» atalean daude, orriaren oinean.", "Es oraris son es que publique cada operador. Eth temps reau de Renfe arribe des sues donades dubèrtes e des panèus d'Adif, e eth de Metrovalencia, deth sòn web. Eth detalh ei en «Hònts e licéncies», ath pè."],
  "Privacidad": ["Privacitat", "Privacidade", "Pribatutasuna", "Privacitat"],
  "Tus estaciones guardadas y recientes se quedan en este móvil, y la ubicación de «cerca de mí» no sale de él.": ["Les estacions desades i recents es queden en aquest mòbil, i la ubicació de «a prop meu» no en surt.", "As túas estacións gardadas e recentes quedan neste móbil, e a localización de «preto de min» non sae del.", "Gordetako eta azkeneko geltokiak mugikor honetan geratzen dira, eta «inguruan» erabiltzen den kokapena ez da hortik ateratzen.", "Es tues estacions sauvades e recentes rèsten en aguest mobil, e era ubicacion de «près de jo» non ne gés."],
  "Al mirar una estación de Renfe, tu navegador se conecta directamente con Adif, que ve tu dirección IP. El servidor de Railboard Departures guarda registros de acceso habituales.": ["En mirar una estació de Renfe, el teu navegador es connecta directament amb Adif, que veu la teva adreça IP. El servidor de Railboard Departures desa els registres d'accés habituals.", "Ao mirar unha estación de Renfe, o teu navegador conéctase directamente con Adif, que ve o teu enderezo IP. O servidor de Railboard Departures garda os rexistros de acceso habituais.", "Renferen geltoki bat begiratzean, zure nabigatzailea zuzenean konektatzen da Adif-ekin, eta horrek zure IP helbidea ikusten du. Railboard Departures-en zerbitzariak ohiko sarbide-erregistroak gordetzen ditu.", "En guardar ua estacion de Renfe, eth tòn navegador se connècte dirèctament damb Adif, que ve era tua adreça IP. Eth servidor de Railboard Departures sauve es registres d'accès abituaus."],
  "Autor": ["Autor", "Autor", "Egilea", "Autor"],
  "Código abierto con licencia MIT en": ["Codi obert amb llicència MIT a", "Código aberto con licenza MIT en", "Kode irekia, MIT lizentziapean:", "Còdi dubèrt damb licéncia MIT en"],
  "Proyecto educativo y no oficial, sin relación con ningún operador. Para viajar, confirma en los canales del operador.": ["Projecte educatiu i no oficial, sense relació amb cap operador. Per viatjar, confirma-ho als canals de l'operador.", "Proxecto educativo e non oficial, sen relación con ningún operador. Para viaxar, confirma nas canles do operador.", "Hezkuntza-proiektu ez-ofiziala, inongo operadorerekin loturarik gabea. Bidaiatzeko, egiaztatu operadorearen kanaletan.", "Projècte educatiu e non oficiau, sense relacion damb cap operador. Entà viatjar, confirma enes canaus der operador."],
  "Fuentes y licencias": ["Fonts i llicències", "Fontes e licenzas", "Iturriak eta lizentziak", "Hònts e licéncies"],
  "Renfe (horarios, retrasos, supresiones y vías):": ["Renfe (horaris, retards, supressions i vies):", "Renfe (horarios, atrasos, supresións e vías):", "Renfe (ordutegiak, atzerapenak, bertan behera utzitakoak eta bideak):", "Renfe (oraris, retards, supressions e vies):"],
  "Vías y retrasos en las estaciones de Renfe:": ["Vies i retards a les estacions de Renfe:", "Vías e atrasos nas estacións de Renfe:", "Bideak eta atzerapenak Renferen geltokietan:", "Vies e retards enes estacions de Renfe:"],
  ", de sus paneles de información al viajero. Tu navegador se conecta directamente con Adif al mirar una estación de Renfe.": [", dels seus panells d'informació al viatger. El teu navegador es connecta directament amb Adif en mirar una estació de Renfe.", ", dos seus paneis de información ao viaxeiro. O teu navegador conéctase directamente con Adif ao mirar unha estación de Renfe.", ", bidaiarientzako informazio-paneletatik. Zure nabigatzailea zuzenean konektatzen da Adif-ekin Renferen geltoki bat begiratzean.", ", des sòns panèus d'informacion ath viatjaire. Eth tòn navegador se connècte dirèctament damb Adif en guardar ua estacion de Renfe."],
  "Panel de paletas derivado de": ["Panell de paletes derivat de", "Panel de paletas derivado de", "Xafla-panela, hemendik eratorria:", "Panèu de paletes derivat de"],
  "Iconos de": ["Icones de", "Iconas de", "Ikonoak:", "Icònes de"],
  "Código en GitHub": ["Codi a GitHub", "Código en GitHub", "Kodea GitHuben", "Còdi en GitHub"],
  "datos actualizados el": ["dades actualitzades el", "datos actualizados o", "datuen eguneratzea:", "donades actualizades eth"],
  "sin fecha": ["sense data", "sen data", "datarik gabe", "sense data"],
  "Llegadas en directo:": ["Arribades en directe:", "Chegadas en directo:", "Zuzeneko iritsierak:", "Arribades en dirècte:"],
  "actualizado a diario": ["actualitzat cada dia", "actualizado a diario", "egunero eguneratua", "actualizat cada dia"],
  "datos del CRTM (versión del 10-12-2026), compartidos bajo su": ["dades del CRTM (versió del 10-12-2026), compartides sota la seva", "datos do CRTM (versión do 10-12-2026), compartidos baixo a súa", "CRTMren datuak (2026-12-10eko bertsioa), haren baldintzapean partekatuak:", "donades deth CRTM (version deth 10-12-2026), compartides jos era sua"],
  "licencia de uso": ["llicència d'ús", "licenza de uso", "erabilera-lizentzia", "licéncia d'usatge"],
  "en": ["a", "en", "hemen:", "en"],
  "licencia": ["llicència", "licenza", "lizentzia:", "licéncia"],
};

/** El valenciano es el catalán salvo en esto. */
const VALENCIAN = {
  "Salir": "Eix", "Salidas": "Eixides", "salida": "eixida", "Sale de {estacion} a las {hora}": "Ix de {estacion} a les {hora}",
  "No quedan salidas": "No queden eixides", "No quedan salidas programadas para ese día.": "No queden eixides programades per a este dia.",
  "¿Desde qué estación sales?": "Des de quina estació ixes?", "próximos trenes": "pròxims trens", "Ahora": "Ara",
  "Esta estación": "Esta estació", "Esta estación ya no está disponible.": "Esta estació ja no està disponible.",
  "Este tren ya no está disponible.": "Este tren ja no està disponible.", "Este tren ya no está en el panel de Adif.": "Este tren ja no està en el panell d'Adif.",
  "Este navegador no da la ubicación.": "Este navegador no dona la ubicació.", "sin datos en directo de este tren": "sense dades en directe d'este tren",
  "Las estaciones que mires aparecerán aquí. Con la estrella de una estación la tendrás siempre a mano, con sus próximos trenes.": "Les estacions que mires apareixeran ací. Amb l'estrela d'una estació la tindràs sempre a mà, amb els pròxims trens.",
  "Ningún tren de los que quedan pasa por ahí.": "Cap dels trens que queden passa per ahí.",
  "Renfe no publica ahora ningún aviso para esta estación.": "Renfe no publica ara cap avís per a esta estació.",
  "Estaciones cerca de mí": "Estacions prop de mi", "Vía {via}": "Via {via}",
};

const column = (i) => Object.fromEntries(Object.entries(TABLE).map(([key, texts]) => [key, texts[i]]));
export const DICTIONARIES = { ca: column(0), va: { ...column(0), ...VALENCIAN }, gl: column(1), eu: column(2), oc: column(3) };

const STORE = "rb:lang";
/** La elegida; si no, la del navegador; si no, castellano. Sin página (pruebas), castellano. */
function initial() {
  if (typeof document === "undefined") return "es";
  try { const saved = localStorage.getItem(STORE); if (saved in LANGS) return saved; } catch { /* sin almacenamiento */ }
  for (const tag of navigator.languages ?? []) {
    const [code, ...rest] = tag.toLowerCase().split("-");
    if (code === "ca" && rest.includes("valencia")) return "va";
    if (code in LANGS) return code;
  }
  return "es";
}

let lang = initial();
export const getLang = () => lang;
export function setLang(next) {
  if (!(next in LANGS)) return;
  lang = next;
  try { localStorage.setItem(STORE, next); } catch { /* sin almacenamiento */ }
}

/** El texto en el idioma elegido, con los huecos `{así}` rellenos. */
export const t = (key, values = {}) => (DICTIONARIES[lang]?.[key] ?? key).replace(/\{(\w+)\}/g, (hole, name) => values[name] ?? hole);
/** Marca un texto que se traducirá más tarde. */
export const k = (key) => key;

const LOCALE = { es: "es-ES", ca: "ca-ES", va: "ca-ES-valencia", gl: "gl-ES" };
// El navegador no escribe bien las fechas en aranés y en euskera quedan forzadas.
const DAYS = {
  eu: ["igandea", "astelehena", "asteartea", "asteazkena", "osteguna", "ostirala", "larunbata"],
  oc: ["dimenge", "deluns", "dimars", "dimèrcles", "dijaus", "diuendres", "dissabte"],
};
const MONTHS = {
  eu: ["urtarrilak", "otsailak", "martxoak", "apirilak", "maiatzak", "ekainak", "uztailak", "abuztuak", "irailak", "urriak", "azaroak", "abenduak"],
  oc: ["de gèr", "de hereuèr", "de març", "d'abriu", "de mai", "de junh", "de juriòl", "d'agost", "de seteme", "d'octobre", "de noveme", "de deseme"],
};

/** «martes, 29 de diciembre», de una fecha AAAA-MM-DD. */
export function longDate(date) {
  const day = new Date(`${date}T12:00:00Z`);
  if (LOCALE[lang]) return new Intl.DateTimeFormat(LOCALE[lang], { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" }).format(day);
  const name = DAYS[lang][day.getUTCDay()], month = MONTHS[lang][day.getUTCMonth()];
  return lang === "eu" ? `${name}, ${month} ${day.getUTCDate()}` : `${name}, ${day.getUTCDate()} ${month}`;
}

/** Día y hora cortos de un instante. */
export function stamp(ms, timeZone) {
  return new Intl.DateTimeFormat(LOCALE[lang] ?? "es-ES", { day: "numeric", month: LOCALE[lang] ? "short" : "numeric", hour: "2-digit", minute: "2-digit", timeZone }).format(ms);
}
