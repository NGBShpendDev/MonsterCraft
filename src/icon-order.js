// The order of pictures in icons/atlas.webp, ten to a row.
import {items,weapons,vests,pieces,gear} from './items.js'
export const planIcons=new Set(pieces.filter(p=>p.ownIcon).map(p=>'b-'+p.id))
export const wearIcons=Object.keys(gear).filter(k=>/-(helmet|chest|gloves|boots)$/.test(k))
export const iconOrder=[...Object.keys(items),'tool-1','tool-2','tool-3',...Object.keys(weapons).map(k=>'arm-'+k),...Object.keys(vests).map(k=>'vest-'+k),...wearIcons,...pieces.filter(p=>!p.ownIcon).map(p=>'b-'+p.id)]
