export const CATEGORIAS = [
  "Súper y despensa",
  "Restaurantes y antojos",
  "Transporte y gasolina",
  "Suscripciones",
  "Servicios de casa",
  "Salud",
  "Compras en línea",
  "Ropa y personal",
  "Hogar",
  "Entretenimiento",
  "Otros",
] as const;

export type Categoria = (typeof CATEGORIAS)[number];

// El orden importa: gana la primera regla que coincide.
const REGLAS: [RegExp, Categoria][] = [
  [/netflix|chat ?gpt|spotify|prime|apple|icloud|youtube|disney|max\b|meli\+|chatgpt|claude|planet|gym|suscrip|xbox|playstation|crunchy/i, "Suscripciones"],
  [/izzi|at&t|telcel|luz|cfe|agua|gas natural|internet|celular|telmex|totalplay|predial|\bgas\b/i, "Servicios de casa"],
  [/gasolin|uber(?! eats)|didi(?! food)|metro|caseta|estacionam|seguro del carro|pemex|llanta|verificaci|urbani|refrendo|tenencia|autozone|go jet|patin/i, "Transporte y gasolina"],
  [/farmac|similares|doctor|dermat|medic|dentist|laborator|hospital|benavides|radiograf|consulta/i, "Salud"],
  [/amazon|mercado ?libre|meli|shein|temu|aliexpress/i, "Compras en línea"],
  [/sams|sam's|walmart|soriana|heb|chedraui|costco|bodega|super|despensa|oxxo|7 ?-?eleven|seven|abasto|carne|panader|balderas|aurrera|omart|carnicer/i, "Súper y despensa"],
  [/rappi|didi food|uber eats|starbucks|church|sushi|pizza|tacos|burger|kfc|mcdonald|restaur|cafe\b|café|subway|dominos|little caesar|wings|guabos|carls|tim hortons|little ?ca?esar|litlle|dairy queen|helado|yogufrut|umami|muncher|tenchis|del sol|kurai|yamato|pollo|pastel|mccarthy|henry hudson|\bpan\b/i, "Restaurantes y antojos"],
  [/suburbia|innova|zara|h&m|ropa|tenis|traje|barber|corte de pelo|perfume|liverpool|coppel|regalo|shampoo|flexi|c&a/i, "Ropa y personal"],
  [/iphone|audifonos|aud\u00edfonos|reloj|teclado|cargador|pantalla|tablet|monitor|\bpc\b/i, "Compras en l\u00ednea"],
  [/cine|cinepolis|cinemex|boletos|ticketmaster|steam|juego|concierto|\bbar\b/i, "Entretenimiento"],
  [/home depot|refri|mueble|colch|ventilador|lavadora|hogar|ikea|licuadora|cafetera|maxihome|plancha|pinito/i, "Hogar"],
];

export function categoriaDe(concepto: string): Categoria {
  for (const [re, cat] of REGLAS) if (re.test(concepto)) return cat;
  return "Otros";
}
