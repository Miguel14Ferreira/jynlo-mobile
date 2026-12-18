const test=require('node:test');const assert=require('node:assert');const fs=require('node:fs');
const src=fs.readFileSync('src/components/ZoomableImage.tsx','utf8');
// Pure helpers, evaluated from the source so the maths is tested, not just present.
const helpers=new Function(src.match(/export function pinchDistance[\s\S]*?\n}\n/)[0].replace(/export /g,'').replace(/:readonly Touch\[\]\):number/,')').replace(/\(touches/,'(touches')
 +src.match(/export const MIN_SCALE=1;\nexport const MAX_SCALE=4;/)[0].replace(/export /g,'')
 +src.match(/export function clampScale[\s\S]*?\n}\n/)[0].replace(/export /g,'').replace(/\(value:number\):number/,'(value)')
 +src.match(/export function clampOffset[\s\S]*?\n}\n/)[0].replace(/export /g,'').replace(/\(offset:number,scale:number,size:number\):number/,'(offset,scale,size)')
 +'return {pinchDistance,clampScale,clampOffset};')();
test('pinch maths: distance, scale limits and pan limits',()=>{
 assert.equal(helpers.pinchDistance([{pageX:0,pageY:0},{pageX:3,pageY:4}]),5);
 assert.equal(helpers.pinchDistance([{pageX:0,pageY:0}]),0);
 assert.equal(helpers.clampScale(0.5),1);
 assert.equal(helpers.clampScale(9),4);
 assert.equal(helpers.clampOffset(500,2,300),150,'at 2× a 300 px photo moves at most 150 px');
 assert.equal(helpers.clampOffset(80,1,300),0,'not zoomed: no panning');
});
test('chat, post and album viewers use the zoomable image',()=>{
 for(const f of ['src/components/SecureChatAttachment.tsx','src/components/PostImageLightbox.tsx','app/posts/[postId]/index.tsx'])
  assert.match(fs.readFileSync(f,'utf8'),/<ZoomableImage /,f);
 assert.match(fs.readFileSync('src/components/PostImageLightbox.tsx','utf8'),/scrollEnabled=\{!zoomed\}/);
 assert.match(src,/onPanResponderTerminationRequest/);
});
