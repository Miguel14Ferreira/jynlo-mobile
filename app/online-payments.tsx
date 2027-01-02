import {tc} from '../src/lib/theme-mode';
import React,{useState} from 'react';
import {t} from '../src/lib/i18n';
import {Linking,StyleSheet,Text} from 'react-native';
import {Button,Loader,Message,Page} from '../src/components/UI';
import {useAuth} from '../src/lib/auth';
import {useOnlinePaymentsState} from '../src/components/OnlinePaymentChoice';
import {onlinePaymentOnboardingTo} from '../src/lib/session-payments-api';
import {C} from '../src/lib/theme';
import {FreeGamePayout} from '../src/components/FreeGamePayout';
import {StripeOnboardingTips} from '../src/components/StripeOnboardingTips';

/** "Pagamentos na app": whether the organiser can receive payments in the app, and where to manage them (Stripe). */
export default function OnlinePaymentsScreen(){
 const auth=useAuth();
 const {status,failed,retry}=useOnlinePaymentsState(auth.token);
 const [busy,setBusy]=useState(false),[error,setError]=useState('');
 async function activate(){
  if(busy||!auth.token)return;
  setBusy(true);setError('');
  try{const link=await onlinePaymentOnboardingTo('/menu/edit-profile',auth.token);if(link?.url?.startsWith('https://'))await Linking.openURL(link.url);}
  catch{setError(t('Não foi possível abrir a Stripe. Tenta outra vez.'));}
  finally{setBusy(false);}
 }
 return <Page>
  {status===null&&failed?<><Message tone="error">{t('Não foi possível confirmar o estado dos pagamentos.')}</Message><Button secondary title={t('Tentar novamente')} onPress={retry}/></>:status===null?<Loader/>:!status.available?<Text style={styles.hint}>{t('Os pagamentos na app ainda não estão disponíveis.')}</Text>
  :status.chargesEnabled?<>
   <Text style={styles.ok}>{t('Ativos. Os jogadores dos teus jogos podem pagar na app (MB WAY ou cartão) e o dinheiro vai direto para a tua conta Stripe.')}</Text>
   <Text style={styles.hint}>{t('Na Stripe vês os pagamentos recebidos, as transferências para o teu banco e podes mudar o IBAN.')}</Text>
   <Button title={t('Gerir na Stripe')+' ↗'} secondary onPress={()=>{void Linking.openURL('https://dashboard.stripe.com');}}/>
   <FreeGamePayout token={auth.token}/>
  </>:<>
   <Text style={styles.hint}>{status.connected?t('Começaste a ativar mas falta terminar o registo na Stripe.'):t('Ainda não ativaste. Para receberes pagamentos na app precisas de uma conta Stripe (gratuita), para onde vai o dinheiro.')}</Text>
   <Text style={styles.hint}>{t('A Stripe cobra 1,5% + 0,25 € por cada pagamento. A Jynlo não cobra nada.')}</Text>
   {status.connected?null:<Text style={styles.hint}>{t('É opcional. Sem conta Stripe continuas a receber em mão ou por MB WAY fora da app e a marcar quem já pagou.')}</Text>}
   <StripeOnboardingTips/>
   <Button title={busy?t('A abrir…'):(status.connected?t('Terminar registo na Stripe'):t('Ativar pagamentos na app'))+' ↗'} disabled={busy} onPress={()=>{void activate();}}/>
  </>}
  {error?<Message tone="error">{error}</Message>:null}
 </Page>;
}
const styles=StyleSheet.create({
 title:{color:C.white,fontSize:28,fontWeight:'900'},
 hint:{color:C.muted,fontSize:14,lineHeight:20},
 ok:{color:tc('#7cf6df'),fontSize:15,fontWeight:'800',lineHeight:21}
});
