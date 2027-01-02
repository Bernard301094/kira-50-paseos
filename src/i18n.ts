// Idiomas: el juego está escrito en español y `tr("texto")` devuelve ese texto
// en el idioma elegido. Para corregir una traducción, cambia el lado derecho de
// la lista PT. Si usas en `tr` un texto que no está en PT, `bun run typecheck`
// lo marca como error.
import { LEVELS_PT } from "./i18n-niveles";

export type Lang = "es" | "pt";
export const LANGS: [Lang, string][] = [["es", "Español"], ["pt", "Português (Brasil)"]];
export const LANG_TAG: Record<Lang, string> = { es: "es", pt: "pt-BR" };

const PT = {
  /* portada */
  "Kira y sus": "Kira e seus",
  "100 paseos": "100 passeios",
  "Salir de paseo": "Sair para passear",
  "Seguir en el paseo {n}": "Continuar no passeio {n}",
  "Mapa": "Mapa",
  "Cómo jugar": "Como jogar",
  "Activar sonido": "Ativar som",
  "Ajustar el sonido": "Ajustar o som",
  "Ajustar los controles": "Ajustar os controles",
  "Idioma": "Idioma",
  "Elige con quién jugar": "Escolha com quem jogar",
  "Corre más rápido": "Corre mais rápido",
  "Salta más alto": "Pula mais alto",
  "Completa el paseo {n} para jugar con Nina": "Complete o passeio {n} para jogar com a Nina",
  "{n} de {m} estrellas": "{n} de {m} estrelas",
  " y {n} hueso de oro": " e {n} osso de ouro",
  " y {n} huesos de oro": " e {n} ossos de ouro",

  /* ayuda */
  "Correr y saltar": "Correr e pular",
  "El pulgar izquierdo mueve y el derecho salta, en cualquier punto de su mitad de la pantalla. Mantén pulsado para llegar más alto. Con teclado: flechas o A y D, y espacio.":
    "O polegar esquerdo move e o direito pula, em qualquer ponto da sua metade da tela. Segure para pular mais alto. No teclado: setas ou A e D, e espaço.",
  "Traviesos": "Bagunceiros",
  "Son 121 y cada uno ataca a su manera. Cáeles encima, menos a los de pinchos. El «!» avisa: blanco, solo molesta; amarillo, quita un corazón; «!!» rojo, quita dos.":
    "São 121 e cada um ataca do seu jeito. Caia em cima deles, menos nos que têm espinhos. O “!” avisa: branco, só atrapalha; amarelo, tira um coração; “!!” vermelho, tira dois.",
  "Plataformas": "Plataformas",
  "Las del carril se mueven. Las de la flecha arrancan al subirte. Las agrietadas se desploman: no te pares en ellas.":
    "As do trilho se movem. As da seta partem quando você sobe. As rachadas desabam: não fique parado nelas.",
  "Estrellas": "Estrelas",
  "Ganas una por llegar, otra por juntar la mitad de los huesitos y otra por encontrar las 3 estrellas grandes.":
    "Você ganha uma por chegar ao fim, outra por juntar metade dos ossinhos e outra por encontrar as 3 estrelas grandes.",
  "Hueso de oro": "Osso de ouro",
  "Cada nivel esconde una madriguera con brillo. Súbete al tronco hueco y quédate quieta para entrar.":
    "Cada fase esconde uma toca brilhante. Suba no tronco oco e fique parada para entrar.",
  "Jefes": "Chefões",
  "Esquiva hasta que se mareen y salta encima. Hay uno al final de cada capítulo, y desde el sexto tienen un poder propio.":
    "Desvie até eles ficarem tontos e pule em cima. Há um no fim de cada capítulo, e a partir do sexto eles têm um poder próprio.",
  "Picnic": "Piquenique",
  "En los paseos 5, 15, 25… Bernard y Thays las esperan en una manta. Kira corre con Bernard y Nina con Thays: un abrazo llena los corazones y da un poder.":
    "Nos passeios 5, 15, 25… Bernard e Thays esperam por elas em uma toalha. Kira corre para o Bernard e Nina para a Thays: um abraço enche os corações e dá um poder.",
  "Zonas especiales": "Zonas especiais",
  "En vuelo, toca para aletear. En cohete, mantén para subir. En carrera, solo salta.": "No voo, toque para bater as asas. No foguete, segure para subir. Na corrida, só pule.",
  "Bajo el agua": "Debaixo d'água",
  "Toca SALTAR varias veces para nadar.": "Toque em PULAR várias vezes para nadar.",
  "Nina": "Nina",
  "Rescátala en el paseo 10. Después se asoma por algunas cajas: golpéalas y te ayudará un rato. Desde el paseo 20 también puedes jugar con ella.":
    "Resgate a Nina no passeio 10. Depois ela aparece em algumas caixas: bata nelas e ela ajuda você por um tempo. A partir do passeio 20 você também pode jogar com ela.",
  "Bebederos": "Bebedouros",
  "Guardan tu lugar. Si te quedas sin corazones, sigues desde el último.": "Guardam o seu lugar. Se ficar sem corações, você continua do último.",
  "Entendido": "Entendi",

  /* controles */
  "Controles": "Controles",
  "Movimiento": "Movimento",
  "Flechas": "Setas",
  "Palanca": "Alavanca",
  "Puedes deslizar el pulgar de una a otra sin levantarlo.": "Você pode deslizar o polegar de uma para a outra sem levantar.",
  "Aparece donde apoyas el pulgar izquierdo.": "Aparece onde você apoia o polegar esquerdo.",
  "Tamaño": "Tamanho",
  "Chico": "Pequeno",
  "Normal": "Normal",
  "Grande": "Grande",
  "Vibración": "Vibração",
  "Sí": "Sim",
  "No": "Não",
  "Consumo": "Consumo",
  "Ahorro": "Economia",
  "Máximo": "Máximo",
  "Gasta menos batería; se ve algo menos nítido.": "Gasta menos bateria; fica um pouco menos nítido.",
  "Equilibrio entre batería y calidad.": "Equilíbrio entre bateria e qualidade.",
  "Más nítido y fluido, pero gasta mucho más.": "Mais nítido e fluido, mas gasta muito mais.",
  "Pantalla": "Tela",
  "Horizontal": "Horizontal",
  "Libre": "Livre",
  "Listo": "Pronto",
  "Controles táctiles": "Controles de toque",
  "Apoya el pulgar y desliza": "Apoie o polegar e deslize",

  /* sonido */
  "Sonido": "Som",
  "Música": "Música",
  "Efectos": "Efeitos",
  "Nada": "Nada",
  "Bajo": "Baixo",
  "Medio": "Médio",
  "Alto": "Alto",
  "Silenciar todo": "Silenciar tudo",

  /* mapa */
  "Mapa de paseos": "Mapa de passeios",
  "Volver a la portada": "Voltar ao início",
  "{n} de {m}": "{n} de {m}",
  "Paseo {n}: {name}": "Passeio {n}: {name}",
  ", cerrado": ", fechado",
  ", {n} estrellas": ", {n} estrelas",
  "Jefe: {name}. ": "Chefão: {name}. ",
  ". Mejor tiempo {t}": ". Melhor tempo {t}",
  "Borrar mi progreso": "Apagar meu progresso",
  "Se borran estrellas, tiempos y huesos de oro.": "Estrelas, tempos e ossos de ouro serão apagados.",
  "Borrar todo": "Apagar tudo",
  "Cancelar": "Cancelar",
  "Jugar": "Jogar",

  /* partida */
  "Alas": "Asas",
  "Escudo": "Escudo",
  "Imán": "Ímã",
  "Turbo": "Turbo",
  "Aletear": "Voar",
  "Subir": "Subir",
  "Nadar": "Nadar",
  "Saltar": "Pular",
  "{n} corazones": "{n} corações",
  "{n} de {m} huesitos": "{n} de {m} ossinhos",
  "{n} de 3 estrellas grandes": "{n} de 3 estrelas grandes",
  "Pausar": "Pausar",
  "Avance del tramo": "Progresso do trecho",
  "Toca para aletear": "Toque para bater as asas",
  "Mantén para subir, suelta para bajar": "Segure para subir, solte para descer",
  "{name} corre sola: tú solo salta": "{name} corre sozinha: você só pula",
  "Preparando el paseo": "Preparando o passeio",
  "En pausa": "Em pausa",
  "Seguir jugando": "Continuar jogando",
  "Empezar el nivel de nuevo": "Recomeçar a fase",
  "Ir al mapa": "Ir para o mapa",
  "{name} necesita un descanso": "{name} precisa descansar",
  "Bernard la lleva en brazos hasta el último bebedero.": "Bernard a leva no colo até o último bebedouro.",
  "Thays la lleva en brazos hasta el último bebedero.": "Thays a leva no colo até o último bebedouro.",
  "Seguir desde el bebedero": "Continuar do bebedouro",
  "¡Terminaste los 100 paseos!": "Você completou os 100 passeios!",
  "¡Capítulo completado!": "Capítulo completo!",
  "¡Paseo completado!": "Passeio completo!",
  "El universo entero huele a huesito y Kira y Nina ya sueñan en su camita. ¡Felicidades, Bernard y Thays!":
    "O universo inteiro cheira a ossinho, e Kira e Nina já sonham na caminha. Parabéns, Bernard e Thays!",
  "Thays con Nina en brazos": "Thays com a Nina no colo",
  "Bernard con Kira en brazos": "Bernard com a Kira no colo",
  "¡Rescataste a Nina! Si la ves asomada en una caja, golpéala y saldrá a ayudarte.": "Você resgatou a Nina! Se ela aparecer em uma caixa, bata na caixa e ela sai para ajudar.",
  "¡Ahora puedes jugar con Nina! Elígela en la portada.": "Agora você pode jogar com a Nina! Escolha ela na tela inicial.",
  "{n} de 3 estrellas": "{n} de 3 estrelas",
  ", faltan {n}": ", faltam {n}",
  "Hueso de oro encontrado": "Osso de ouro encontrado",
  "Falta el hueso de oro": "Falta o osso de ouro",
  "Tiempo {t}": "Tempo {t}",
  ", ¡tu mejor marca!": ", seu recorde!",
  "Siguiente paseo": "Próximo passeio",
  "Ver el mapa": "Ver o mapa",
  "Repetir": "Repetir",

  /* textos que flotan en el nivel */
  "¡Corazones llenos y alas!": "Corações cheios e asas!",
  "¡Corazones llenos y turbo!": "Corações cheios e turbo!",
  "¡A volar! Toca para aletear": "Hora de voar! Toque sem parar",
  "¡Cohete! Mantén para subir": "Foguete! Segure para subir",
  "¡Carrera! Solo salta": "Corrida! Só pule",
  "¡Zona superada! +{n} huesitos": "Zona vencida! +{n} ossinhos",
  "¡Banderita! Sigues desde aquí": "Bandeirinha! Você continua daqui",
  "¡Nina está encerrada!": "A Nina está presa!",
  "+1 huesito": "+1 ossinho",
  "¡Espera a que se maree!": "Espere ele ficar tonto!",
  "¡Espera a que se agriete!": "Espere a rocha rachar!",
  "¡Coraza de roca!": "Armadura de pedra!",
  "¡Tinta!": "Tinta!",
  "¡Tiempo lento!": "Tempo lento!",
  "¡Tiempo rápido!": "Tempo rápido!",
  "¡No pises los charcos!": "Não pise nas poças!",
  "¡A mí, gatitos!": "Venham, gatinhos!",
  "-{n} huesitos": "-{n} ossinhos",
  "-2 corazones": "-2 corações",
  "¡Lenta!": "Lenta!",
  "¡Pegada! Salta para soltarte": "Grudada! Pule para se soltar",
  "¡Congelada!": "Congelada!",
  "¡Mareada! Controles al revés": "Tonta! Controles invertidos",
  "¡Bebedero! Punto de control": "Bebedouro! Lugar salvo",
  "¡Madriguera secreta!": "Toca secreta!",
  "¡Cuidado!": "Cuidado!",
  "¡El escudo te salvó!": "O escudo salvou você!",
  "¡Perdiste las alas!": "Você perdeu as asas!",
  "¡Otra vez desde aquí!": "De novo daqui!",
  "¡{name} viene a ayudar!": "{name} veio ajudar!",
  "+{n} huesitos": "+{n} ossinhos",
  "+1 corazón": "+1 coração",
  "Estrella {n} de 3": "Estrela {n} de 3",
  "¡Hueso de oro!": "Osso de ouro!",
  "¡Alas! Doble salto y planeo": "Asas! Pulo duplo e planar",
  "¡Escudo! Aguanta un golpe": "Escudo! Aguenta um golpe",
  "¡Imán de huesitos!": "Ímã de ossinhos!",
  "¡Turbo! A correr": "Turbo! Corre!",
  "¡Ahora! Salta encima": "Agora! Pule em cima",
  "¡Solo queda uno!": "Só falta um!",
  "¡Buen golpe!": "Boa!",
  "¡Jefe vencido! +{n} huesitos": "Chefão vencido! +{n} ossinhos",
  "¡Nina está libre!": "A Nina está livre!",
  "¡Te espero en la caseta!": "Espero você na casinha!",
  "¡Guau!": "Au au!",
  "¡Guau! +1 huesito": "Au au! +1 ossinho",

  /* carteles de las zonas */
  "¡A volar!": "Voar!",
  "¡Cohete!": "Foguete!",
  "¡Carrera!": "Corrida!",
  "toca para aletear": "toque sem parar",
  "mantén para subir": "segure para subir",
  "solo salta": "só pule",
} as const;

export type Txt = keyof typeof PT;
let lang: Lang = "es";
export const getLang = () => lang;
export function setLang(l: Lang) { lang = l; }

/** Texto en el idioma elegido. `{n}` y similares se cambian por los valores dados. */
export function tr(text: Txt, vars?: Record<string, string | number>): string {
  const out: string = lang === "pt" ? PT[text] : text;
  return vars ? out.replace(/\{(\w+)\}/g, (all, k: string) => String(vars[k] ?? all)) : out;
}
/** Nombres y lemas de niveles, capítulos y jefes (lista en i18n-niveles.ts). */
export const trName = (name: string): string => (lang === "pt" ? LEVELS_PT[name] ?? name : name);
