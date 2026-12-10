'use strict';
/**
 * One relationship button on a profile, the same on every profile (app and site):
 * following each other = friends, so a separate «Amigos» badge is not needed.
 */
function relationState(status,friends){
 if(friends)return 'friends';
 if(status&&status.requestPending&&!status.followedByMe)return 'requested';
 if(status&&status.followedByMe)return status.followsMe||friends?'friends':'following';
 if(status&&status.followsMe)return 'followBack';
 return status&&status.privateProfile?'askToFollow':'follow';
}
const RELATION_LABEL={friends:'A seguir ✓',following:'A seguir ✓',requested:'Pedido enviado ✓',followBack:'Seguir de volta +',askToFollow:'Pedir para seguir +',follow:'Seguir +'};
module.exports={relationState,RELATION_LABEL};
