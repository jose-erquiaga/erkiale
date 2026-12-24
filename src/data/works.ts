import type { MeasureKind, SectionId } from '../types';

export interface SectionDef {
  id: SectionId;
  label: string;
  /** 'list' = lista con checks; 'pdf' = se sube el PDF de la empresa externa (siguiente entrega). */
  kind: 'list' | 'pdf';
}

export const SECTIONS: SectionDef[] = [
  { id: 'albanileria', label: 'Albañilería', kind: 'list' },
  { id: 'pintura', label: 'Pintura', kind: 'list' },
  { id: 'carpinteria', label: 'Carpintería', kind: 'list' },
  { id: 'electricidad', label: 'Electricidad', kind: 'pdf' },
  { id: 'fontaneria', label: 'Fontanería', kind: 'pdf' },
];

export const DEFAULT_VAT = 21;

export const UNITS = [
  { value: 'm2', label: 'm²' },
  { value: 'ml', label: 'ml' },
  { value: 'ud', label: 'ud' },
  { value: 'h', label: 'horas' },
];

export const ROOM_SUGGESTIONS = [
  'Cocina', 'Baño 1', 'Baño 2', 'Salón', 'Habitación 1', 'Habitación 2',
  'Lavadero', 'Hall y entrada', 'Pasillo', 'Terraza',
];

export interface Work {
  id: string;
  section: SectionId;
  group: string;
  name: string;
  description?: string;
  unit: string;
  /** null = se escribe a mano en cada obra. */
  price: number | null;
  measure: MeasureKind;
  /** Trabajo que agrupa a todos los de su grupo en un solo precio. */
  general?: boolean;
  order: number;
  hidden?: boolean;
}

type Row = [id: string, name: string, unit: string, price: number | null, measure: MeasureKind, description?: string];

const general = (id: string, group: string): Row => [id, `${group} (general)`, 'ud', null, 'units'];

const CUBA = 'Incluye limpieza y traslado de escombros hasta cuba aportada por la propiedad. Cuba no incluida.';
const SIN_SUMINISTRO = 'Material aportado por la propiedad a pie de obra. No incluye suministro ni subida de materiales, facturable por horas si procede.';

// Precios y textos por defecto: presupuesto de Puerto Banús. Los cambios que
// haga el usuario se guardan en Firestore (settings/works) y mandan sobre estos.
const LIST: { section: SectionId; group: string; rows: Row[] }[] = [
  {
    section: 'albanileria', group: 'Demoliciones', rows: [
      general('dem-general', 'Demoliciones'),
      ['dem-suelo', 'Demolición de suelo', 'm2', 35, 'floor', `Demolición de pavimento existente, incluso material de agarre. ${CUBA}`],
      ['dem-tabiques', 'Demolición de tabiques', 'm2', 35, 'walls', `Demolición de tabiques interiores no estructurales, con protección de elementos a conservar. ${CUBA}`],
      ['dem-alicatados', 'Demolición de alicatados', 'm2', 25, 'walls', `Picado y retirada de alicatados y restos de material de agarre, dejando el soporte limpio. ${CUBA}`],
      ['dem-armarios', 'Demolición de armarios', 'ud', 60, 'units', `Desmontaje de armarios existentes, cercos y precercos. ${CUBA}`],
      ['dem-techos', 'Demolición de falsos techos', 'm2', 15, 'floor', `Demolición de falsos techos existentes y elementos de sujeción. ${CUBA}`],
      ['dem-moldura', 'Demolición de moldura de escayola', 'ml', 9, 'perimeter', `Demolición de molduras de escayola en techos. ${CUBA}`],
      ['dem-rodapies', 'Demolición de rodapiés', 'ml', 9, 'perimeter', `Levantado de rodapiés y restos de agarre. ${CUBA}`],
      ['dem-jardinera', 'Demolición de jardinera', 'ud', 936, 'units', `Demolición de jardinera existente, con retirada de tierras, fábrica y revestimientos afectados. ${CUBA}`],
    ],
  },
  {
    section: 'albanileria', group: 'Paredes y techos', rows: [
      general('par-general', 'Paredes y techos'),
      ['par-tabiqueria', 'Nueva tabiquería', 'm2', 65, 'walls', 'Ejecución de nueva tabiquería interior de fábrica cerámica, con replanteo, aplomado, encuentros y remates; materiales incluidos.'],
      ['par-tabique4', 'Tabique de ladrillo de 4 cm', 'm2', 55, 'walls', 'Ejecución de tabique de ladrillo cerámico hueco de 4 cm, recibido con mortero, con replanteo, encuentros y remates; materiales incluidos.'],
      ['par-enfoscado', 'Enfoscado de paredes', 'm2', 35, 'walls', 'Enfoscado de paredes con mortero de cemento, incluso preparación de soporte, maestras, aristas y acabado regularizado; materiales incluidos.'],
      ['par-perlita', 'Perlita en paredes y techos', 'm2', 29, 'walls', 'Revestimiento interior de yeso con perlita, con preparación de soporte, formación de aristas y acabado apto para pintura; materiales incluidos.'],
      ['par-escayola', 'Techo de escayola', 'm2', 35, 'floor', 'Ejecución de falso techo continuo de escayola, con elementos de fijación, tratamiento de juntas, encuentros y remates; materiales incluidos.'],
      ['par-registro', 'Registro en techo de escayola', 'ud', 90, 'units', 'Suministro e instalación de trampilla de registro practicable en falso techo, con marco, apertura y remates; materiales incluidos.'],
      ['par-cuelgue', 'Formación de cuelgue', 'ud', 180, 'units', 'Formación de cuelgue con ladrillo cerámico hueco recibido con mortero, con replanteo, encuentros y remates; materiales incluidos.'],
      ['par-puerta', 'Desplazamiento de puerta', 'ud', 150, 'units', 'Adaptación de hueco, recibido de cerco y remates de albañilería para nueva ubicación de puerta; materiales auxiliares incluidos.'],
      ['par-bano', 'Formación de paredes de baño', 'ud', 950, 'units', 'Formación de paredes y divisiones interiores para cuarto de baño con fábrica de ladrillo cerámico hueco, perlita en ambas caras y premarco para puerta de paso.'],
    ],
  },
  {
    section: 'albanileria', group: 'Suelos y alicatados', rows: [
      general('sue-general', 'Suelos y alicatados'),
      ['sue-nivelado', 'Nivelado de suelo', 'm2', 45, 'floor', 'Regularización y nivelación de pavimentos mediante mortero, con preparación del soporte y acabado apto para recibir solería; materiales incluidos.'],
      ['sue-alisado', 'Alisado de suelo para solería', 'm2', 35, 'floor', 'Regularización y alisado del soporte mediante mortero para recibir nueva solería, incluso preparación y remates; materiales incluidos.'],
      ['sue-interior', 'Solado interior', 'm2', 70, 'floor', `Colocación de solería interior, incluso cemento cola, rejuntado, replanteo, cortes y limpieza. ${SIN_SUMINISTRO}`],
      ['sue-exterior', 'Solado exterior', 'm2', 65, 'floor', `Colocación de solería exterior con adhesivo cementoso apto para exteriores, rejuntado, cortes y remates. ${SIN_SUMINISTRO}`],
      ['sue-cubierta', 'Solado de cubierta', 'm2', 45, 'floor', `Colocación de solería en cubierta con cemento cola apto para exterior, rejuntado, cortes y remates. ${SIN_SUMINISTRO}`],
      ['sue-rodapie-int', 'Colocación de rodapié interior', 'ml', 15, 'perimeter', `Colocación de rodapié, incluso adhesivo o mortero de agarre, cortes, encuentros y rejuntado. ${SIN_SUMINISTRO}`],
      ['sue-rodapie-ext', 'Colocación de rodapié exterior', 'ml', 12, 'perimeter', `Colocación de rodapié exterior con adhesivo compatible, rejuntado, cortes y remates. ${SIN_SUMINISTRO}`],
      ['sue-marmol', 'Alicatado de mármol', 'm2', 70, 'walls', `Colocación de revestimiento de mármol con cemento cola compatible con piedra natural, rejuntado, cortes y remates. ${SIN_SUMINISTRO}`],
      ['sue-ducha', 'Formación de plato de ducha', 'ud', 650, 'units', `Formación de plato de ducha de obra con material cerámico, mortero, formación de 4 aguas y colocación de piezas de mármol. ${SIN_SUMINISTRO}`],
    ],
  },
  {
    section: 'albanileria', group: 'Cubiertas y terrazas', rows: [
      general('cub-general', 'Cubiertas y terrazas'),
      ['cub-imper', 'Impermeabilización', 'm2', 45, 'floor', 'Ejecución de sistema de impermeabilización compatible con membrana IMPERTEX, con preparación de soporte, solapes, encuentros y puntos singulares; materiales incluidos.'],
      ['cub-proteccion', 'Protección de impermeabilización', 'm2', 35, 'floor', 'Ejecución de capa protectora sobre impermeabilización, con solución compatible, regularización y remates para posteriores acabados; materiales incluidos.'],
      ['cub-pendientes', 'Recrecido y formación de pendientes', 'm2', 55, 'floor', 'Recrecido de suelo y formación de pendientes con mortero de cemento hacia sumideros, incluyendo preparación del soporte y remates; materiales incluidos.'],
      ['cub-techo', 'Formación de techo de cubierta', 'm2', 110, 'floor', 'Formación y regularización de cubierta con placas de poliestireno de 4 cm, hormigón y mallazo, con pendientes y remates, sobre estructura metálica; materiales incluidos.'],
      ['cub-desagues', 'Modificación de desagües', 'ud', 350, 'units', 'Adaptación de desagües a nuevas cotas y pendientes, con conexiones, recibidos, sellados y pruebas básicas; materiales auxiliares incluidos.'],
    ],
  },
  {
    section: 'albanileria', group: 'Ayudas', rows: [
      ['ayu-electricidad', 'Ayudas de albañilería a electricidad', 'ud', 2262, 'units', 'Apertura y tapado de rozas, pasos, recibidos y remates, con materiales auxiliares incluidos; no incluye instalación eléctrica.'],
      ['ayu-fontaneria', 'Ayudas de albañilería a fontanería', 'ud', 1534, 'units', 'Rozas, pasos, recibidos y reposiciones puntuales, con materiales auxiliares incluidos; no incluye instalación de fontanería.'],
    ],
  },
  {
    section: 'pintura', group: 'Pintura', rows: [
      ['pin-paredes', 'Pintura interior en paredes', 'm2', 8.9, 'walls', 'Preparación de paredes interiores, emplastecido puntual, lijado, imprimación cuando proceda y dos manos de pintura plástica; pintura y materiales auxiliares incluidos.'],
      ['pin-techos', 'Pintura interior en techos', 'm2', 8.9, 'floor', 'Preparación de techos interiores y aplicación de dos manos de pintura plástica, incluso pequeñas reparaciones, protección y limpieza; materiales incluidos.'],
      ['pin-exterior', 'Pintura exterior de terraza', 'm2', 11.9, 'walls', 'Preparación de paramentos exteriores, imprimación compatible y dos manos de pintura apta para intemperie; materiales incluidos.'],
    ],
  },
  {
    section: 'carpinteria', group: 'Carpintería', rows: [
      ['car-puerta', 'Puerta de paso', 'ud', null, 'units'],
      ['car-corredera', 'Puerta corredera', 'ud', null, 'units'],
      ['car-armario', 'Armario', 'ud', null, 'units'],
      ['car-rodapie', 'Rodapié', 'ml', null, 'perimeter'],
    ],
  },
];

export const DEFAULT_WORKS: Work[] = LIST.flatMap(({ section, group, rows }) =>
  rows.map(([id, name, unit, price, measure, description]) => ({
    id, section, group, name, unit, price, measure,
    ...(description ? { description } : {}),
    ...(id.endsWith('-general') ? { general: true } : {}),
    order: 0,
  }))
).map((w, i) => ({ ...w, order: (i + 1) * 10 }));

export const sectionLabel = (id: SectionId) => SECTIONS.find(s => s.id === id)?.label ?? id;
