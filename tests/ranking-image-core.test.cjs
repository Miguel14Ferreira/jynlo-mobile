'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const core=require('../src/lib/ranking-image-core.cjs');
test('Tabela jogadores × datas vira uma linha por jogo (como no site)',()=>{
 const csv=core.tableToImportCsv(['Jogador','31 Ago','7/9'],[['Mestre','3','0'],['Graça','1',''],['','','']]);
 assert.equal(csv,'Jogador,Data,Resultado\nMestre,31 Ago,V\nMestre,7/9,D\nGraça,31 Ago,E\n');
});
test('Tabela normal mantém colunas e escapa vírgulas',()=>{
 assert.equal(core.tableToImportCsv(['Jogador','Pontos'],[['Silva, Zé','21']]),'Jogador,Pontos\n"Silva, Zé",21\n');
});
