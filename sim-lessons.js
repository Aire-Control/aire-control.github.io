// Aire Control · Simulador: índice de lecciones
import {COMP} from './les-comp.js';
import {CICLO} from './les-ciclo.js';
import {ELEC} from './les-elec.js';
import {SPLIT} from './les-split.js';
import {HEL} from './les-hel.js';
export {kit} from './sim-kit.js';
export const CATS = [
  {id: 'split', name: 'Equipo split'},
  {id: 'comp', name: 'Compresores'},
  {id: 'ciclo', name: 'Ciclo frigorífico'},
  {id: 'elec', name: 'Electricidad'},
  {id: 'hel', name: 'Heladeras'}
];
export const LESSONS = [...SPLIT, ...COMP, ...CICLO, ...ELEC, ...HEL];
