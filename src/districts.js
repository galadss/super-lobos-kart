// Landmark, accent colours, local power pool and eight model families in race order.
const themes=[
 ['Véu boreal','4bfad2 9a82fc','Gelo Asas','aurora beacon pine shard bird kite gate observatory'],
 ['Uivo ancestral','72aeff ffca55','Lobinho Vácuo','wolf pine lodge fire totem flag bird bridge'],
 ['Degelo','50efff f0fcff','Gelo Onda','iceberg shard fall buoy fish crane ship arch'],
 ['Prisma noturno','bd72ff 23efff','Espelho Dreno','prism orbit gate crystal spire drone laser dish'],
 ['Vento dos cedros','94ef51 ffac41','Banana Gancho','cedar lodge bird bridge roots flags lantern mill'],
 ['Seiva selvagem','d2f349 ff7951','Reparo Ímã','roots flower mushroom beetle moss arch hive cedar'],
 ['Mariposa de jade','35ffbc ffd65d','Asas Espelho','butterfly flower shard prism fish lily roots lantern'],
 ['Salto da cascata','76ff9c 2adfff','Onda Mola','fall wheel bridge kite lily bird moss buoy'],
 ['Fúria da caldeira','ff5428 ffc329','Pulso Mina','volcano fire shard forge chain beacon arch drone'],
 ['Corrente incandescente','ff942a fe4432','Turbo Óleo','pump fall pipe wheel buoy crane volcano rock'],
 ['Aço líquido','ffb743 7ef4ff','Lastro Gancho','forge hammer chain crane gate laser prism pipe'],
 ['Chuva de brasas','ff6a28 cd59ee','Míssil Pulso','fire column volcano rock kite smoke drone spire'],
 ['Eco do cânion','ffbc62 44e2de','Gancho Lastro','arch column cactus eagle flag tent totem rock'],
 ['Miragem','ffe459 ff7747','Espelho Turbo','pyramid palm tent kite balloon gate prism oasis'],
 ['Rajada do falcão','ff9f47 37cdff','Asas Gancho','eagle spire bridge bird balloon arch cactus flag'],
 ['Clarão solar','fff252 ff5742','Bateria EMP','sun dish laser pyramid orbit column gate drone'],
 ['Gravidade de Órion','9d88ff 37edff','Ímã Mola','orbit satellite planet rocket laser gate drone dish'],
 ['Maré lunar','c5eeff f57cff','Vácuo Asas','planet station rover shard satellite prism rocket beacon'],
 ['Pólen celeste','f599ff 92ffb2','Reparo Asas','island flower butterfly fall arch balloon roots temple'],
 ['Corrente da alcateia','58cfff ffd946','Lobinho Asas','airship wolf kite gate balloon island eagle flags'],
 ['Farol de Atlântida','35fff3 e7bc56','Onda Reparo','temple column jelly fish prism arch sub buoy'],
 ['Pulso bioluminescente','ff71ce 61fff0','Dreno Onda','jelly coral lily fish crystal sub spire hive'],
 ['Refração','92edff 9a93ff','Espelho Gelo','sail lighthouse buoy fish ship lily kite pier'],
 ['Ressaca','31efff ff7855','Onda Turbo','lighthouse wheel ship sail pier sub fall palm'],
 ['Poeira da arena','ff9035 fbeb95','Óleo Lastro','tractor flags tower flags2 barn pump wheel silo'],
 ['Colheita dourada','ffdb41 7bfa8d','Banana Bateria','barn silo tractor flower balloon fence mill lodge'],
 ['Sopro dos moinhos','95e5ff ff6350','Vácuo Turbo','mill wheel vane bridge windmill flags cedar barn'],
 ['Ferro vermelho','ff7154 ffcd60','Pregos Pulso','crane rock pump cart pipe column forge eagle'],
 ['Guardião da serra','58cbff ffbd58','Lobinho Mola','totem wolf bridge lodge fire eagle pine tower'],
 ['Asas da montanha','ffd879 48dbff','Asas Mola','kite eagle cable bridge flag observatory lodge pine'],
 ['Descarga de altitude','b38eff 38ecff','EMP Bateria','laser tower dish cloud station cable drone windmill'],
 ['Coroa do cume','fff4b0 64eaff','Lobinho Espelho','observatory temple aurora cable spire gate sun cloud']
];
export function district(index){
  const [title,inks,items,families]=themes[index];
  const colors=inks.split(' ').map(c=>'#'+c);
  const models=families.split(' ').flatMap((kind,family)=>Array.from({length:5},(_,variant)=>({
    id:index+'-'+kind+'-'+variant,kind,variant,family,index,colors
  })));
  return {title,colors,models,items:items.split(' ')};
}
export function hazardLane(o,time){
  if(!o.drift)return o.lane;
  const {base,speed,offset}=o.drift;
  return base-Math.sign(base)*1.7*(1+Math.sin(time*speed+offset));
}
