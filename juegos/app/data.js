/* Contenido de los juegos. Para añadir palabras basta con editar estas listas. */
'use strict';
const L = s => s.split(',').map(x => x.trim()).filter(Boolean);

const PALABRAS = {
  'Animales': L('perro,gato,elefante,jirafa,pingüino,delfín,tortuga,león,canguro,cocodrilo,búho,abeja,caballo,conejo,tiburón,mariposa,camello,pulpo,ardilla,gallina,serpiente,oso panda,murciélago,erizo,flamenco,hormiga,ballena,mono'),
  'Comida': L('pizza,tortilla de patatas,paella,helado,hamburguesa,croquetas,chocolate,sandía,espaguetis,queso,churros,palomitas,sopa,ensalada,plátano,huevo frito,jamón,galleta,gazpacho,lentejas,tarta,pan,aceitunas,sushi,naranja,macarrones,miel,yogur'),
  'Lugares': L('playa,colegio,hospital,supermercado,aeropuerto,cine,biblioteca,zoo,castillo,montaña,piscina,museo,estadio,granja,gasolinera,parque de atracciones,iglesia,restaurante,desierto,isla,peluquería,hotel,circo,volcán,estación de tren,farmacia'),
  'Objetos': L('paraguas,reloj,silla,espejo,tijeras,mochila,lámpara,llave,teléfono,almohada,escoba,gafas,cepillo de dientes,nevera,bombilla,maleta,cuchara,lápiz,botella,mando a distancia,escalera,peine,martillo,vela,lavadora,cámara de fotos,sartén,cojín'),
  'Profesiones': L('bombero,médico,profesor,astronauta,cocinero,policía,pintor,carpintero,futbolista,payaso,piloto,granjero,dentista,veterinario,cantante,cartero,peluquero,camarero,detective,mago,fotógrafo,jardinero,electricista,juez,panadero,pescador'),
  'Deportes y juegos': L('fútbol,baloncesto,tenis,natación,ciclismo,ajedrez,parchís,escondite,patinaje,esquí,boxeo,surf,karate,bolos,golf,gimnasia,voleibol,pillapilla,la comba,atletismo,escalada,ping-pong,dominó,rugby,equitación,kárate'.replace(',kárate', '')),
  'Personajes de cuento': L('Caperucita Roja,Pinocho,Blancanieves,Cenicienta,Peter Pan,el lobo feroz,un dragón,una sirena,un pirata,una bruja,un vampiro,Don Quijote,Papá Noel,el Ratoncito Pérez,un fantasma,Robin Hood,Aladino,Drácula,un unicornio,Sherlock Holmes,el Gato con Botas,la Bella Durmiente,un duende,un gigante,los Tres Cerditos,Rapunzel'),
  'En casa y de viaje': L('dormir la siesta,lavar los platos,hacer la cama,la cuenta atrás,un atasco,una tienda de campaña,una barbacoa,un cumpleaños,una boda,la mudanza,los Reyes Magos,las vacaciones,un pasaporte,una tormenta,la nieve,un arcoíris,las uvas de Nochevieja,un disfraz,un globo,un regalo,la ducha,el despertador,una foto de familia,el ascensor'),
  'Transportes': L('coche,avión,barco,bicicleta,tren,helicóptero,autobús,moto,submarino,cohete,tractor,patinete,globo aerostático,camión,metro,ambulancia,taxi,trineo,canoa,teleférico,caravana,tranvía'),
};

const PAREJAS = [
  'perro|lobo','café|té','playa|piscina','guitarra|violín','sol|luna','pizza|empanada','avión|helicóptero','tigre|león','zapato|bota','mantequilla|margarina','río|lago','bufanda|corbata','hotel|camping','cine|teatro','helado|yogur','bicicleta|patinete','rana|sapo','naranja|mandarina','cuchara|tenedor','lápiz|bolígrafo','médico|enfermero','camello|dromedario','fútbol|balonmano','sofá|cama','cuaderno|libro','bruja|hada','vampiro|fantasma','mosca|mosquito','abeja|avispa','barba|bigote','nieve|hielo','lluvia|granizo','castillo|palacio','tren|metro','pato|ganso','pingüino|foca','galleta|magdalena','hamburguesa|bocadillo','champú|gel','reloj|calendario','gafas|lupa','piano|órgano','delfín|tiburón','rey|príncipe','Papá Noel|los Reyes Magos','Navidad|cumpleaños','tenis|pádel','ajedrez|damas','zumo|batido','queso|mozzarella','sandía|melón','limón|lima','vela|linterna','silla|taburete','escoba|fregona','mochila|maleta','tortuga|caracol','burro|caballo','cocodrilo|lagarto','sopa|puré','ducha|bañera','ventana|puerta','pirata|marinero','profesor|director'
].map(x => x.split('|'));

const SITIOS = {
  'Avión': L('piloto,azafato,pasajero con miedo,turista,niño que da patadas al asiento,copiloto,empresaria'),
  'Playa': L('socorrista,vendedor de helados,surfista,bañista quemado,niño con pala,submarinista,señora con sombrilla'),
  'Colegio': L('director,profesora,alumno nuevo,conserje,cocinero del comedor,alumna empollona,madre que llega tarde'),
  'Hospital': L('cirujana,enfermero,paciente,visitante con flores,recepcionista,conductor de ambulancia,niño con escayola'),
  'Circo': L('payaso,trapecista,mago,domador,espectador,malabarista,vendedor de palomitas'),
  'Supermercado': L('cajera,reponedor,cliente con prisa,carnicero,niño que pide chuches,guardia,señor sin lista'),
  'Barco pirata': L('capitán,grumete,prisionero,loro parlanchín,cocinero,vigía,pirata mareado'),
  'Estación espacial': L('comandante,científica,turista espacial,mecánico,alienígena disfrazado,médica,experto en robots'),
  'Restaurante': L('chef,camarera,cliente,crítico gastronómico,friegaplatos,novio nervioso,músico'),
  'Zoo': L('cuidador,veterinaria,visitante,fotógrafo,niña en una excursión,vendedor de globos,guía'),
  'Castillo medieval': L('rey,caballero,cocinera,bufón,princesa,arquero,prisionero'),
  'Estadio de fútbol': L('árbitro,delantera,entrenador,aficionado,portero,comentarista,vendedor de pipas'),
  'Cine': L('taquillera,espectador dormido,acomodador,pareja,vendedor de palomitas,crítico,niño que habla'),
  'Biblioteca': L('bibliotecaria,estudiante,escritor,lector dormido,niño que hace ruido,profesora,informático'),
  'Parque de atracciones': L('operario,niña valiente,padre mareado,mascota disfrazada,vendedor de algodón de azúcar,abuelo,fotógrafo'),
  'Granja': L('granjero,veterinaria,tractorista,niño de ciudad,pastor,quesera,espantapájaros'),
  'Submarino': L('capitana,cocinero,mecánico,marinero,científico,operadora de radar,polizón'),
  'Estación de esquí': L('monitora,principiante,camarero,socorrista,snowboarder,operario del telesilla,niño con trineo'),
  'Boda': L('novia,novio,suegra,cura,fotógrafa,DJ,invitado que nadie conoce'),
  'Museo': L('guía,guardia,turista,artista,ladrón,restauradora,niño aburrido'),
  'Peluquería': L('peluquero,clienta,aprendiz,señor calvo,niño que no se está quieto,maquilladora,novia'),
  'Camping': L('monitor,excursionista,niño con linterna,guardabosques,cocinera,guitarrista,señor picado por mosquitos'),
  'Tren': L('maquinista,revisora,viajero sin billete,turista,camarero,bebé llorón,estudiante'),
  'Casa encantada': L('fantasma,cazafantasmas,mayordomo,niña curiosa,vampiro,vecino miedoso,gato negro'),
};

const PREGUNTAS_IMP = [
  ['¿Cuántas horas te gustaría dormir al día?','¿Cuántas horas al día miras una pantalla?'],
  ['Di una comida que comerías todos los días','Di una comida que pedirías en tu cumpleaños'],
  ['¿Qué animal te gustaría tener en casa?','¿Qué animal te da más miedo?'],
  ['¿Qué te llevarías a una isla desierta?','¿Qué es lo primero que metes en la maleta?'],
  ['¿Cuántas croquetas puedes comerte de una vez?','¿Cuántos vasos de agua bebes al día?'],
  ['¿Quién de la mesa tarda más en la ducha?','¿Quién de la mesa canta mejor?'],
  ['¿A qué edad se es mayor?','¿A qué edad se debería tener móvil?'],
  ['Di un lugar al que te gustaría viajar','Di un lugar donde hace mucho calor'],
  ['¿Qué superpoder elegirías?','¿Qué es lo que peor se te da?'],
  ['Di algo que huele muy mal','Di algo que hay en la nevera'],
  ['Di un sitio donde te aburres','Di un sitio donde hay que estar en silencio'],
  ['¿Quién de la mesa sobreviviría en la selva?','¿Quién de la mesa es más miedoso?'],
  ['Di algo que haces nada más levantarte','Di algo que haces antes de acostarte'],
  ['¿Cuántas veces al día abres la nevera?','¿Cuántas veces al día te miras al espejo?'],
  ['Di un regalo que te encantaría recibir','Di algo que se rompe con facilidad'],
  ['¿Qué profesión te gustaría probar un día?','¿Qué profesión te parece más difícil?'],
  ['Di algo que siempre pierdes','Di algo que llevas siempre encima'],
  ['Di un ruido que no soportas','Di un ruido que se oye por la mañana'],
  ['¿Cuánto dinero gastarías en unas zapatillas?','¿Cuánto cuesta una cena para toda la familia?'],
  ['¿Quién de la mesa ronca más?','¿Quién de la mesa madruga más?'],
  ['Di algo que no puede faltar en unas vacaciones','Di algo que no puede faltar en una fiesta'],
  ['Di algo que te pondrías en un día de lluvia','Di algo que te pondrías para una boda'],
  ['¿Qué nota te pones como cocinero del 1 al 10?','¿Qué nota te pones como bailarín del 1 al 10?'],
  ['Di algo que te da vergüenza','Di algo que te hace reír'],
];

// palabra | prohibidas
const TABU = `playa|arena,mar,sol,verano,toalla
pizza|queso,tomate,Italia,masa,redonda
paraguas|lluvia,mojar,abrir,agua,nube
bombero|fuego,manguera,camión,rojo,apagar
Navidad|Papá Noel,diciembre,regalos,árbol,turrón
elefante|trompa,gris,grande,África,orejas
fútbol|balón,gol,portero,equipo,campo
dentista|dientes,boca,caries,doler,médico
luna|noche,cielo,sol,astronauta,llena
chocolate|dulce,cacao,marrón,tableta,leche
avión|volar,piloto,aeropuerto,alas,cielo
reloj|hora,muñeca,tiempo,aguja,minuto
escuela|profesor,niños,clase,aprender,recreo
nevera|frío,cocina,comida,congelador,abrir
bicicleta|ruedas,pedales,montar,casco,cadena
cumpleaños|tarta,velas,regalo,año,edad
pirata|barco,parche,tesoro,loro,mar
espejo|reflejo,mirar,cristal,cara,baño
perro|ladrar,mascota,hueso,animal,paseo
tren|vías,estación,vagón,viajar,metro
hospital|médico,enfermo,enfermera,cama,ambulancia
guitarra|cuerdas,música,tocar,instrumento,flamenco
castillo|rey,princesa,torre,piedra,medieval
helado|frío,verano,cucurucho,sabor,cono
piscina|nadar,agua,cloro,verano,bañador
despertador|mañana,dormir,sonar,reloj,cama
semáforo|rojo,verde,coche,parar,calle
fantasma|sábana,miedo,muerto,blanco,susto
volcán|lava,erupción,montaña,fuego,explotar
abuela|madre,mayor,nieto,familia,abuelo
mochila|espalda,colegio,llevar,libros,bolsa
araña|patas,tela,ocho,bicho,miedo
tijeras|cortar,papel,pelo,afilado,peluquero
boda|novia,anillo,casarse,iglesia,vestido
ascensor|subir,bajar,piso,botón,escalera
camello|joroba,desierto,animal,arena,agua
cine|película,pantalla,palomitas,entrada,ver
mosquito|picar,sangre,verano,bicho,zumbido
llave|puerta,abrir,cerradura,casa,cerrar
robot|máquina,metal,humano,futuro,inteligencia
siesta|dormir,tarde,comer,cama,descansar
mago|conejo,chistera,truco,varita,cartas
tortilla|huevo,patata,cebolla,sartén,española
sombrero|cabeza,ponerse,sol,gorra,ala
tiburón|dientes,mar,pez,aleta,peligroso
gafas|ver,ojos,cristal,sol,leer
pingüino|frío,pájaro,hielo,blanco,negro
almohada|cama,dormir,cabeza,plumas,blanda
peluquero|pelo,cortar,tijeras,peinar,champú
jirafa|cuello,alta,animal,manchas,África
camping|tienda,dormir,campo,saco,montaña
supermercado|comprar,carro,comida,tienda,cajera
astronauta|espacio,cohete,luna,traje,planeta
sandía|fruta,verde,roja,verano,pepitas
teléfono|llamar,móvil,hablar,número,pantalla
globo|aire,inflar,explotar,fiesta,volar
biblioteca|libros,silencio,leer,estudiar,estantería
croqueta|jamón,freír,bechamel,abuela,rebozar
karaoke|cantar,micrófono,canción,música,letra
invierno|frío,nieve,abrigo,estación,verano`.split('\n').map(l => { const [w, f] = l.split('|'); return { w, f: L(f) }; });

const QUIEN = L('Cristóbal Colón,Mickey Mouse,Albert Einstein,Cleopatra,Superman,Shakira,Leo Messi,Rafa Nadal,Don Quijote,Papá Noel,Harry Potter,Bob Esponja,Spiderman,Pablo Picasso,Frida Kahlo,Mozart,Pinocho,Darth Vader,Super Mario,Pikachu,Batman,Elsa de Frozen,Shrek,Homer Simpson,Napoleón,Charles Chaplin,Michael Jackson,Peppa Pig,Doraemon,Rosalía,Julio César,Cervantes,Neil Armstrong,Marie Curie,Indiana Jones,King Kong,Scooby-Doo,La Sirenita,El Rey León,Tarzán,Mary Poppins,Sherlock Holmes,Drácula,Popeye,Astérix,Goku,Caperucita Roja,Leonardo da Vinci,Mulán,Buzz Lightyear,Sonic,Hulk,Wonder Woman,Peter Pan,El Zorro,Garfield,Pluto,Un fontanero,Tu vecino,El abuelo');

const STOP_CATS = L('Nombre,Animal,Comida,País o ciudad,Color,Objeto de casa,Profesión,Fruta o verdura,Ropa,Deporte,Algo que hay en la playa,Algo que da miedo,Película o serie,Personaje famoso,Algo del colegio,Marca,Palabra de 4 letras,Algo redondo,Excusa para llegar tarde,Regalo malo,Algo que huele mal,Verbo,Parte del cuerpo,Cosa que cabe en un bolsillo,Instrumento o canción');
const STOP_LETRAS = [...'ABCDEFGILMNOPRSTV'];

const SINTONIA = `Frío|Caliente
Aburrido|Divertido
Feo|Bonito
Barato|Caro
Fácil|Difícil
Inútil|Útil
Da risa|Da miedo
Huele mal|Huele bien
Para niños|Para adultos
Silencioso|Ruidoso
Blando|Duro
Lento|Rápido
Antiguo|Moderno
Mala película|Peliculón
Poco sano|Muy sano
Dulce|Salado
Raro|Normal
Mal regalo|Regalazo
Mal superpoder|Superpoder genial
Ligero|Pesado
Mal día para una boda|Día perfecto
Se hace solo|Se hace en grupo
Animal tranquilo|Animal peligroso
Comida de diario|Comida de fiesta
Trabajo fácil|Trabajo duro
Me da igual|Imprescindible
Pequeño|Enorme
Seco|Mojado
Infravalorado|Sobrevalorado
Huele a verano|Huele a invierno
De mala educación|De buena educación
Mal nombre para un perro|Nombre perfecto para un perro
Poco elegante|Muy elegante
Dura un segundo|Dura para siempre
Mentirijilla|Mentira gorda
Se gasta pronto|Dura años`.split('\n').map(x => x.split('|'));

const PROBABLE = L(`se quede dormido viendo una película,llegue tarde a su propia boda,se coma el último trozo sin preguntar,se pierda usando el GPS,se haga famoso,llore con un anuncio,gane un concurso de baile,adopte diez gatos,se ría en el peor momento,olvide dónde ha dejado las gafas,sobreviva en una isla desierta,hable con las plantas,se haga millonario,rompa algo hoy,haga trampas jugando,cante en la ducha,se asuste de su sombra,se coma algo caducado,viaje a la luna,gane una maratón,se ponga la ropa al revés,se olvide de un cumpleaños,hable dormido,se apunte a un programa de la tele,se pelee con una máquina expendedora,queme la cena,se vaya a vivir al extranjero,mande un mensaje a quien no era,se invente una palabra,compre algo que no necesita,se haga un tatuaje raro,escriba un libro,se cuele en una fiesta,se quede sin batería,salve a un animal perdido,pregunte cuánto falta en un viaje,se enfade por perder a esto,tenga la casa llena de plantas,se ponga a bailar en el supermercado,conteste "cinco minutos más"`);

const VERDADES = ['¿Cuál es la trastada más grande que has hecho?','¿Qué es lo que más vergüenza te ha dado nunca?','¿Qué regalo no te gustó pero dijiste que sí?','¿De qué tenías miedo de pequeño?','¿Cuál es tu recuerdo favorito con alguien de esta mesa?','¿Qué comida dices que te gusta y no es verdad?','¿Qué es lo más raro que has comido?','¿Qué canción te sabes entera y no quieres admitirlo?','¿Quién de la mesa te hace reír más?','¿Qué excusa usas más a menudo?','¿Qué harías si fueras invisible un día?','¿Qué es lo primero que comprarías con un millón?','¿Qué manía tienes que nadie conoce?','¿Cuál ha sido tu peor corte de pelo?','¿Has roto algo y has culpado a otro? Cuéntalo','¿Qué le cambiarías a tu habitación?','¿Qué has aprendido de la persona de tu derecha?','¿Qué sueño raro recuerdas?','¿Qué es lo que mejor se te da?','¿Cuál fue tu peor nota y qué dijiste en casa?','¿A qué famoso invitarías a cenar?','¿Qué norma de casa quitarías?','¿Cuál es tu placer culpable en la tele?','¿Qué te gustaría aprender este año?','¿Cuándo fue la última vez que lloraste de risa?','¿Qué apodo has tenido?','¿Qué es lo más valiente que has hecho?','¿Qué tradición familiar te gusta más?'];
const RETOS = ['Imita a alguien de la mesa hasta que adivinen quién es','Habla cantando hasta tu próximo turno','Haz el sonido de tres animales seguidos','Cuenta un chiste; si nadie se ríe, cuenta otro','Baila 20 segundos sin música','Di el abecedario al revés hasta donde llegues','Mantente a la pata coja hasta que te toque otra vez','Haz un piropo a cada persona de la mesa','Habla como un robot durante un minuto','Inventa un anuncio para la silla en la que estás','Aguanta 30 segundos sin reírte mientras los demás lo intentan','Di un trabalenguas tres veces seguidas','Imita a un presentador del tiempo','Haz una estatua y que los demás digan qué eres','Camina como un pingüino hasta la puerta y vuelve','Narra lo que hace la persona de tu izquierda como un documental','Canta el cumpleaños feliz con voz de ópera','Equilibra una cuchara en la nariz durante 5 segundos','Di cinco países en diez segundos','Haz de camarero: pregunta a todos qué quieren beber','Cuenta hasta 20 en otro idioma, o hasta donde llegues','Haz tu mejor risa malvada','Cambia de sitio con quien tú elijas','Dibuja un gato en el aire y que todos aplaudan','Habla sin usar la letra A durante un minuto','Cuenta tu día como si fuera una película de miedo','Pon tres caras distintas: susto, asco y amor','Choca los cinco con todos en menos de 10 segundos'];

const BOMBA = ['Animales de granja','Cosas de color rojo','Comidas con queso','Marcas de coche','Cosas que hay en un baño','Países de Europa','Nombres que empiezan por M','Deportes con pelota','Cosas que vuelan','Frutas','Películas de dibujos','Instrumentos musicales','Cosas que se llevan a la playa','Partes del cuerpo','Ciudades de España','Cosas que dan miedo','Profesiones','Cosas que hay en una mochila','Verduras','Cosas redondas','Animales con cuatro patas','Palabras que contienen «TRA»','Palabras que contienen «PAN»','Palabras que contienen «CAR»','Palabras que contienen «MIN»','Palabras que contienen «SOL»','Palabras que contienen «GRA»','Palabras que contienen «LLO»','Palabras que terminan en «ÓN»','Palabras que terminan en «ERO»','Palabras que empiezan por «ES»','Palabras que riman con «gato»','Palabras que riman con «canción»','Cosas frías','Cosas que se enchufan','Superhéroes','Animales del mar','Cosas que se dicen al llegar tarde','Ropa de invierno','Cosas que hacen ruido','Capitales del mundo','Postres'];

// categoría | pregunta | correcta | falsa | falsa | falsa
const TRIVIA = `Ciencia|¿Cuál es el planeta más grande del sistema solar?|Júpiter|Saturno|La Tierra|Marte
Ciencia|¿Qué planeta está más cerca del Sol?|Mercurio|Venus|Marte|La Tierra
Ciencia|¿Cuántos huesos tiene un adulto, más o menos?|206|106|306|506
Ciencia|¿Qué gas respiramos para vivir?|Oxígeno|Helio|Hidrógeno|Metano
Ciencia|¿A cuántos grados hierve el agua a nivel del mar?|100 °C|50 °C|80 °C|150 °C
Ciencia|¿Qué órgano bombea la sangre?|El corazón|El pulmón|El hígado|El riñón
Ciencia|¿Cuál es el símbolo químico del oro?|Au|Ag|Or|Fe
Ciencia|¿Qué estrella tenemos más cerca?|El Sol|Sirio|La Estrella Polar|Vega
Ciencia|¿Qué fuerza nos mantiene pegados al suelo?|La gravedad|El magnetismo|La fricción|La presión
Ciencia|¿Cuántos colores se suelen contar en el arcoíris?|7|5|6|9
Animales|¿Cuántas patas tiene una araña?|8|6|10|12
Animales|¿Cuál es el animal terrestre más rápido?|El guepardo|El león|El caballo|La liebre
Animales|¿Cuál es el animal más grande del mundo?|La ballena azul|El elefante africano|El tiburón blanco|La jirafa
Animales|¿Cómo se llama la cría de la vaca?|Ternero|Potro|Cordero|Lechón
Animales|¿Cuántos corazones tiene un pulpo?|3|1|2|8
Animales|¿Qué come principalmente el panda gigante?|Bambú|Peces|Miel|Eucalipto
Animales|¿Cuál de estos animales es un mamífero?|El delfín|El tiburón|El pingüino|La rana
Animales|¿Qué ave pone los huevos más grandes?|El avestruz|El águila|El cóndor|La gallina
Animales|¿Cuántas jorobas tiene un dromedario?|1|2|3|Ninguna
Animales|¿Qué insecto hace la miel?|La abeja|La avispa|La hormiga|La mosca
Geografía|¿Cuál es la capital de Francia?|París|Lyon|Marsella|Bruselas
Geografía|¿Cuál es la capital de Australia?|Canberra|Sídney|Melbourne|Perth
Geografía|¿Cuál es el océano más grande?|El Pacífico|El Atlántico|El Índico|El Ártico
Geografía|¿En qué país están las pirámides de Guiza?|Egipto|México|Marruecos|Grecia
Geografía|¿Cuál es la montaña más alta del mundo sobre el nivel del mar?|El Everest|El Teide|El K2|El Mont Blanc
Geografía|¿Cuál es el pico más alto de España?|El Teide|El Mulhacén|El Aneto|El Almanzor
Geografía|¿Qué país tiene forma de bota?|Italia|Portugal|Grecia|Chile
Geografía|¿Qué río pasa por Zaragoza?|El Ebro|El Tajo|El Duero|El Miño
Geografía|¿Cuál es la capital de Portugal?|Lisboa|Oporto|Coímbra|Faro
Geografía|¿En qué continente está Brasil?|América|África|Asia|Europa
Geografía|¿Cuál es la capital de Japón?|Tokio|Kioto|Pekín|Seúl
Geografía|¿Cuál es el país más extenso del mundo?|Rusia|Canadá|China|Brasil
Historia|¿En qué año llegó Colón a América?|1492|1592|1392|1789
Historia|¿Quién fue la primera persona en pisar la Luna?|Neil Armstrong|Yuri Gagarin|Buzz Aldrin|Laika
Historia|¿Qué civilización construyó Machu Picchu?|Los incas|Los mayas|Los romanos|Los aztecas
Historia|¿En qué ciudad está el Coliseo?|Roma|Atenas|Milán|Nápoles
Historia|¿Qué muro cayó en 1989?|El de Berlín|La Muralla China|El de Adriano|El de Roma
Historia|¿Cómo llamaban los egipcios a sus reyes?|Faraones|Césares|Zares|Sultanes
Historia|¿En qué siglo empezó la Segunda Guerra Mundial?|XX|XIX|XVIII|XXI
Historia|¿Qué pueblo construyó el acueducto de Segovia?|Los romanos|Los árabes|Los visigodos|Los griegos
Arte y cultura|¿Quién escribió Don Quijote?|Cervantes|Lope de Vega|Quevedo|Lorca
Arte y cultura|¿Quién pintó la Mona Lisa?|Leonardo da Vinci|Picasso|Velázquez|Van Gogh
Arte y cultura|¿Quién pintó Las meninas?|Velázquez|Goya|Dalí|El Greco
Arte y cultura|¿Cuántas cuerdas tiene una guitarra española?|6|4|5|8
Arte y cultura|¿Quién pintó el Guernica?|Picasso|Dalí|Miró|Goya
Arte y cultura|¿Qué arquitecto diseñó la mayor parte de la Sagrada Familia?|Gaudí|Calatrava|Moneo|Herrera
Arte y cultura|¿Cuántas teclas tiene un piano estándar?|88|66|100|76
Arte y cultura|¿Quién escribió Romeo y Julieta?|Shakespeare|Dickens|Cervantes|Molière
Cine y tele|¿Cómo se llama el vaquero de Toy Story?|Woody|Buzz|Andy|Rex
Cine y tele|¿Qué tipo de pez es Nemo?|Pez payaso|Pez globo|Pez espada|Tiburón
Cine y tele|¿Dónde vive Bob Esponja?|En una piña|En una roca|En un barco|En una concha
Cine y tele|¿Cómo se llama el padre de Simba?|Mufasa|Scar|Timón|Rafiki
Cine y tele|¿A qué colegio va Harry Potter?|Hogwarts|Narnia|Rivendel|Springfield
Cine y tele|¿De qué color son los Pitufos?|Azules|Verdes|Amarillos|Rojos
Cine y tele|¿Qué objeto pierde Cenicienta?|Un zapato|Un anillo|Una corona|Un guante
Cine y tele|¿Cómo se llama el muñeco de nieve de Frozen?|Olaf|Sven|Kristoff|Hans
Deportes|¿Cuántos jugadores por equipo hay en el campo en fútbol?|11|9|10|12
Deportes|¿Cada cuántos años se celebran los Juegos Olímpicos de verano?|4|2|3|5
Deportes|¿Cuántos aros tiene el símbolo olímpico?|5|4|6|7
Deportes|¿Qué selección ganó el Mundial de fútbol de 2010?|España|Países Bajos|Brasil|Alemania
Deportes|¿En qué deporte se usa un volante con plumas?|Bádminton|Tenis|Pádel|Squash
Deportes|¿Cuánto vale un triple en baloncesto?|3 puntos|2 puntos|4 puntos|1 punto
Deportes|¿De qué color es el maillot del líder del Tour de Francia?|Amarillo|Rojo|Verde|Rosa
Deportes|¿Cuántos jugadores por equipo hay en pista en baloncesto?|5|6|7|11
Mates y lógica|¿Cuánto es 7 × 8?|56|54|64|48
Mates y lógica|¿Cuántos lados tiene un hexágono?|6|5|7|8
Mates y lógica|¿Cuántos minutos hay en dos horas y media?|150|120|130|180
Mates y lógica|¿Cuál es la mitad de 130?|65|60|70|75
Mates y lógica|¿Cuántos meses tienen 31 días?|7|6|5|8
Mates y lógica|¿Cuántos gramos tiene un kilo y medio?|1500|1050|150|15000
Mates y lógica|¿Cuántas caras tiene un cubo?|6|4|8|12
Mates y lógica|Si ayer fue martes, ¿qué día es mañana?|Jueves|Miércoles|Viernes|Lunes
Comida|¿De qué se hace el pan normalmente?|Harina de trigo|Arroz|Patata|Garbanzos
Comida|¿De qué fruta sale el vino?|La uva|La manzana|La ciruela|La cereza
Comida|¿De qué país es típico el sushi?|Japón|China|Tailandia|Corea
Comida|¿Con qué se hace el guacamole?|Aguacate|Pepino|Guisantes|Kiwi
Comida|¿Qué especia da el color amarillo a la paella?|El azafrán|La canela|El comino|El orégano
Comida|¿De qué legumbre se hace el hummus?|Garbanzos|Lentejas|Alubias|Habas
Comida|¿Qué fruta seca es una pasa?|Una uva|Una ciruela|Un higo|Un dátil
Comida|¿De qué se hace la mantequilla?|De leche|De aceite|De huevo|De harina`.split('\n').map(l => { const p = l.split('|'); return { c: p[0], q: p[1], r: p.slice(2) }; });

const CARAS = ['🐶','🐱','🦁','🐸','🐼','🐙','🦋','🐢','🍕','🍓','🍉','🍦','⚽','🎸','🚀','🚗','🎈','🌈','⭐','🔥','🌵','🍩','👑','🎁'];
