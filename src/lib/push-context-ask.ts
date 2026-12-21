import {Alert} from 'react-native';
import {t} from './i18n';
import {claimPushContextAsk,enableMobilePush,openPhoneNotificationSettings} from './mobile-push';
import {pushDeliveryReady} from './push-device-api';

export type PushAskMoment='join'|'create'|'invite'|'chat';

/**
 * Asks for phone notifications at the moment they make sense: right after joining or creating a game,
 * accepting an invite or opening a chat (calls ring only with notifications on). At most every 3 days
 * while the system can still ask; once a week pointing to the phone settings after a refusal. Never throws.
 */
export async function offerPushAfter(moment:PushAskMoment,username:string|null|undefined,token:string|null|undefined):Promise<void>{
 if(!username||!token)return;
 try{
  if(!(await pushDeliveryReady(token)))return;
  const how=await claimPushContextAsk(username);
  if(!how)return;
  const copy=moment==='chat'
   ?[t('Queres receber chamadas e mensagens?'),t('Com as notificações desligadas, quem te liga pela Jynlo não te consegue chamar e as mensagens só aparecem quando abres a app.')]
   :moment==='create'
   ?[t('Queres saber quem entra no teu jogo?'),t('Ativa as notificações e avisamos-te quando alguém entra, sai ou te escreve.')]
   :[t('Queres saber quando as equipas estiverem feitas?'),t('Ativa as notificações e avisamos-te das equipas, de mudanças e das mensagens deste jogo.')];
  // Refused before: the system will not ask again, so the only way is the phone settings.
  const body=how==='settings'?copy[1]+'\n\n'+t('As notificações da Jynlo estão desligadas nas definições do telemóvel. Liga-as em Notificações.'):copy[1];
  Alert.alert(copy[0],body,[
   {text:t('Agora não'),style:'cancel'},
   how==='settings'
    ?{text:t('Abrir definições'),onPress:()=>{void openPhoneNotificationSettings().catch(()=>{});}}
    :{text:t('Ativar notificações'),onPress:()=>{void enableMobilePush(username,token).catch(()=>{});}},
  ]);
 }catch{ /* never blocks the game action */ }
}
