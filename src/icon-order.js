// The order of pictures in icons/atlas.webp, ten to a row.
import {items,weapons,robes,pieces} from './items.js'
export const iconOrder=[...Object.keys(items),'tool-1','tool-2','tool-3',...Object.keys(weapons).map(k=>'staff-'+k),...Object.keys(robes).map(k=>'robe-'+k),...pieces.map(p=>'b-'+p.id)]
