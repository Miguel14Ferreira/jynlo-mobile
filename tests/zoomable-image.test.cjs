const test=require('node:test');const assert=require('node:assert');const fs=require('node:fs');
const src=fs.readFileSync('src/components/ZoomableImage.tsx','utf8');
// Pure helpers, evaluated from the source so the maths is tested, not just present.
const helpers=new Function(src.match(/export function pinchDistance[\s\S]*?\n}\n/)[0].replace(/export /g,'').replace(/:readonly Touch\[\]\):number/,')').replace(/\(touches/,'(touches')
 +src.match(/export const MIN_SCALE=1;\nexport const MAX_SCALE=4;/)[0].replace(/export /g,'')
 +src.match(/export function clampScale[\s\S]*?\n}\n/)[0].replace(/export /g,'').replace(/\(value:number\):number/,'(value)')
 +src.match(/export function clampOffset[\s\S]*?\n}\n/)[0].replace(/export /g,'').replace(/\(offset:number,scale:number,size:number\):number/,'(offset,scale,size)')
 +src.match(/export function focalOffset[\s\S]*?\n}\n/)[0].replace(/export /g,'').replace(/\(focusStart:number,focusNow:number,startOffset:number,startScale:number,nextScale:number\):number/,'(focusStart,focusNow,startOffset,startScale,nextScale)')
 +'return {pinchDistance,clampScale,clampOffset,focalOffset};')();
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
test('zooms into the spot under the fingers, not only the middle',()=>{
 // Fingers 100 px right of the centre, zooming 1× → 2×: the photo shifts left by 100 px
 // so the same spot stays under the fingers.
 assert.equal(helpers.focalOffset(100,100,0,1,2),-100);
 // Pinching on the centre keeps the old behaviour.
 assert.equal(helpers.focalOffset(0,0,0,1,3),0);
 // Moving the fingers 40 px while pinching also pans the photo.
 assert.equal(helpers.focalOffset(100,140,0,1,2),-60);
 assert.match(src,/Double tap zooms into the spot that was tapped/);
});
