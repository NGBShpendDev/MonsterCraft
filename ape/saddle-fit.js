// Metres in the saddle frame. Both the mesh and the rider solve use the
// same grip and stirrup locations. Raise the pad over spines and wide backs.
export const seatLift=.018
export const grip={x:.29,y:.265,z:.415}
function fit(x,y,z,pad=0){return {x,y,z,pad,sole:.061}}
const irons={
  stag:fit(.486,-.565,.161),gator:fit(.52,-.526,.149),
  crab:fit(.626,-.432,.178,.135),toad:fit(.688,-.395,.168,.248),
  gatorking:fit(.642,-.46,.153,.128),spider:fit(.666,-.421,.158,.171),
  turtle:fit(.63,-.394,.14,.208),heron:fit(.529,-.542,.16),
  moth:fit(.477,-.526,.12),ray:fit(.569,-.427,.178,.32),
  cinder:fit(.559,-.516,.174),frost:fit(.588,-.491,.178),
  umbra:fit(.595,-.479,.169),wyvern:fit(.614,-.465,.185)
}
export const stirrupFor=kind=>irons[kind]||irons.stag
