import React,{useCallback,useEffect,useState} from 'react';
import {Pressable,StyleSheet,Switch,Text,TextInput,View} from 'react-native';
import {Eyebrow,Message} from './UI';
import {C} from '../lib/theme';
import {t} from '../lib/i18n';
import {allTableNames,playerNameSettings,tableNameChanges,updatePlayerNameSetting,
  type PlayerNameChange,type PlayerNameSettings,type TableName} from '../lib/historical-identity-api';
import {TableNameEditor,nameError} from './TableNameEditor';

/** Owner/Admin: whether linked players may change their own table name, correcting any name, and the log. */
export function TableNamesAdminCard({communityId,token}:{communityId:number;token:string}){
  const [settings,setSettings]=useState<PlayerNameSettings|null>(null);
  const [open,setOpen]=useState(false);
  const [list,setList]=useState<TableName[]|null>(null);
  const [changes,setChanges]=useState<PlayerNameChange[]>([]);
  const [query,setQuery]=useState('');
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState('');
  const [notice,setNotice]=useState('');
  useEffect(()=>{let live=true;
    void playerNameSettings(communityId,token).then(s=>{if(live)setSettings(s);},()=>{});
    return()=>{live=false;};},[communityId,token]);
  const loadAdmin=useCallback(async()=>{
    try{const [all,log]=await Promise.all([allTableNames(communityId,token),tableNameChanges(communityId,token)]);
      setList(all);setChanges(log);}
    catch{setError(t('Não foi possível carregar os nomes.'));}
  },[communityId,token]);
  if(!settings?.canManage)return null;
  const toggle=async(value:boolean)=>{
    setBusy(true);setError('');
    try{setSettings(await updatePlayerNameSetting(communityId,value,token));}
    catch(e){setError(nameError(e,t('Não foi possível guardar a opção.')));}
    finally{setBusy(false);}
  };
  const q=query.trim().toLowerCase();
  const shown=(list??[]).filter(n=>!q||n.name.toLowerCase().includes(q));
  return <View style={styles.card}>
    <Pressable accessibilityRole="button" accessibilityState={{expanded:open}}
      onPress={()=>{const next=!open;setOpen(next);if(next&&!list)void loadAdmin();}}>
      <Eyebrow>{t('NOMES NA TABELA')}</Eyebrow>
      <Text style={styles.muted}>{t('Corrige nomes e decide se os jogadores podem mudar o seu.')}</Text>
    </Pressable>
    {open?<>
      <View style={styles.switchRow}>
        <Text style={styles.switchText}>{t('Jogadores associados podem mudar o próprio nome na tabela')}</Text>
        <Switch value={settings.playersCanRename} disabled={busy} onValueChange={v=>{void toggle(v);}}
          accessibilityLabel={t('Jogadores associados podem mudar o próprio nome na tabela')}/>
      </View>
      {error?<Message tone="error">{error}</Message>:null}
      {notice?<Message>{notice}</Message>:null}
      {list?<>
        <TextInput value={query} onChangeText={setQuery} placeholder={t('Procurar nome')} placeholderTextColor={C.muted}
          accessibilityLabel={t('Procurar nome')} style={styles.input}/>
        {shown.map(n=><View key={n.playerId} style={styles.row}>
          <Text style={[styles.name,{flex:1}]}>{n.name}</Text>
          <TableNameEditor communityId={communityId} token={token} playerId={n.playerId} name={n.name}
            onSaved={name=>{setList(cur=>(cur??[]).map(x=>x.playerId===n.playerId?{...x,name}:x));
              setNotice(t('Nome atualizado. Os pontos e o histórico ficam iguais.'));setError('');void loadAdmin();}}
            onError={setError}/>
        </View>)}
      </>:null}
      {changes.length?<View style={{gap:4}}>
        <Text style={styles.name}>{t('Últimas alterações')}</Text>
        {changes.map(c=><Text key={c.id} style={styles.muted}>{c.oldName} → {c.newName} · @{c.changedBy}{c.byAdmin?' ('+t('admin')+')':''}</Text>)}
      </View>:null}
    </>:null}
  </View>;
}

const styles=StyleSheet.create({
  card:{gap:10,padding:14,borderRadius:16,borderWidth:1,borderColor:C.border,backgroundColor:C.surface},
  row:{flexDirection:'row',flexWrap:'wrap',alignItems:'center',gap:10,paddingVertical:4},
  name:{color:C.white,fontWeight:'800',fontSize:15},
  muted:{color:C.muted,fontSize:13},
  switchRow:{flexDirection:'row',alignItems:'center',gap:12},
  switchText:{flex:1,color:C.white,fontWeight:'700'},
  input:{minHeight:44,paddingHorizontal:12,borderRadius:12,borderWidth:1,borderColor:C.border,color:C.white,backgroundColor:C.surface2},
});
