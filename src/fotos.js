// Fotos reales con licencia libre (Wikimedia Commons), reducidas a WebP en public/fotos.
// Son ilustrativas de Paysandú y de la justicia: no muestran al estudio real. Créditos en README y en Ajustes.
const base = import.meta.env.BASE_URL
export const FOTOS = {
  portada: { titulo: 'Vista nocturna desde Plaza Constitución, con el monumento a Leandro Gómez (Paysandú)', autor: 'Mverocai', licencia: 'CC BY-SA 3.0', fuente: 'https://commons.wikimedia.org/wiki/File:Vista_nocturna_desde_plaza_constitucion,_mas_monumento_al_General_Leandro_Gomez.JPG' },
  ciudad: { titulo: 'Basílica de Nuestra Señora del Rosario y San Benito de Palermo, Paysandú', autor: 'Fedaro', licencia: 'CC BY-SA 3.0', fuente: 'https://commons.wikimedia.org/wiki/File:BasilicaPaysandu.jpg' },
  clientes: { titulo: 'Plaza Constitución de noche (Paysandú)', autor: 'Mverocai', licencia: 'CC BY-SA 3.0', fuente: 'https://commons.wikimedia.org/wiki/File:Vista_Nocturna_desde_plaza_constituci%C3%B3n..JPG' },
  justicia: { titulo: 'Estatua de la Justicia sosteniendo la balanza (detalle)', autor: 'DP Singh Bhullar', licencia: 'CC BY-SA 4.0', fuente: 'https://commons.wikimedia.org/wiki/File:Close-up_of_Lady_Justice_statue_holding_scales,_symbolizing_justice_and_fairness.jpg' },
}
export const CREDITOS = Object.entries(FOTOS).map(([clave, f]) => ({ clave, ...f }))
export const urlFoto = (clave) => (FOTOS[clave] ? `${base}fotos/${clave}.webp` : null)
