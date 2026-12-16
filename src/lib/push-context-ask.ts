import {Alert} from 'react-native';
import {t} from './i18n';
import {claimPushContextAsk,enableMobilePush} from './mobile-push';
import {pushDeliveryReady} from './push-device-api';

export type PushAskMoment='join'|'create'|'invite';

/**
 * Asks for phone notifications at the moment they make sense: right after joining or creating a game,
 * or accepting an invite. At most every 3 days, only while the system can still ask, never throws.
 */
export async function offerPushAfter(moment:PushAskMoment,username:string|null|undefined,token:string|null|undefined):Promise<void>{
 if(!username||!token)return;
 try{
  if(!(await pushDeliveryReady(token)))return;
  if(!(await claimPushContextAsk(username)))return;
  const copy=moment==='create'
   ?[t('Queres saber quem entra no teu jogo?'),t('Ativa as notificações e avisamos-te quando alguém entra, sai ou te escreve.')]
   :[t('Queres saber quando as equipas estiverem feitas?'),t('Ativa as notificações e avisamos-te das equipas, de mudanças e das mensagens deste jogo.')];
  Alert.alert(copy[0],copy[1],[
   {text:t('Agora não'),style:'cancel'},
   {text:t('Ativar notificações'),onPress:()=>{void enableMobilePush(username,token).catch(()=>{});}},
  ]);
 }catch{ /* never blocks the game action */ }
}
