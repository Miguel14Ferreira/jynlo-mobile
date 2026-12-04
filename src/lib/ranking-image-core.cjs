'use strict';
// Same rules as the website's "Ler de uma imagem": the checked table becomes the CSV the
// spreadsheet import already understands; a players × dates table becomes one row per game.

function rankingTableToCsv(columns,rows){
 const cell=value=>{const text=String(value??'').replace(/\r?\n/g,' ');return /[",;\n]/.test(text)?'"'+text.replace(/"/g,'""')+'"':text;};
 return [columns,...rows].map(line=>line.map(cell).join(',')).join('\n')+'\n';
}
const MONTH='(jan|fev|feb|mar|abr|apr|mai|may|jun|jul|ago|aug|set|sep|out|oct|nov|dez|dec)';
const DATE_HEADER=new RegExp('^\\s*(\\d{1,2}\\s*[-/ .]?\\s*'+MONTH+'[a-zç]*\\.?|\\d{1,2}[-/.]\\d{1,2}([-/.]\\d{2,4})?)\\b','i');
function dateColumns(columns){return columns.map((c,i)=>DATE_HEADER.test(c||'')?i:-1).filter(i=>i>0);}
function wideToRounds(columns,rows){
 const dates=dateColumns(columns);
 if(dates.length<2)return null;
 const out=[];
 for(const row of rows){
  const player=(row[0]||'').trim();if(!player)continue;
  for(const i of dates){
   const raw=(row[i]||'').trim().toUpperCase();if(!raw)continue;
   const result=raw==='3'||raw==='V'||raw==='W'?'V':raw==='1'||raw==='E'?'E':raw==='0'||raw==='D'||raw==='L'?'D':'';
   if(result)out.push([player,columns[i].trim(),result]);
  }
 }
 return out.length?{columns:['Jogador','Data','Resultado'],rows:out}:null;
}
/** Final CSV for the import: empty rows dropped, wide tables turned into one row per game. */
function tableToImportCsv(columns,rows){
 const kept=rows.filter(r=>r.some(c=>String(c||'').trim()));
 const rounds=wideToRounds(columns,kept);
 return rounds?rankingTableToCsv(rounds.columns,rounds.rows):rankingTableToCsv(columns,kept);
}
module.exports={rankingTableToCsv,dateColumns,wideToRounds,tableToImportCsv};
