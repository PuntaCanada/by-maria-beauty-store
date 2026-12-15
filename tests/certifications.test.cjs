const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const crypto=require('node:crypto');
const vm=require('node:vm');
const html=fs.readFileSync('index.html','utf8');
const dict=fs.readFileSync('i18n.js','utf8');
test('Certification section is bilingual, correctly placed, and does not promise service availability',()=>{
 assert.ok(html.indexOf('id="sobre-mi"')<html.indexOf('id="certificaciones"'));
 assert.ok(html.indexOf('id="certificaciones"')<html.indexOf('id="servicios"'));
 assert.match(html,/Disponibilidad por confirmar/);
 assert.ok(dict.includes('Availability to be confirmed'));
 assert.ok(dict.includes('Training and certifications'));
 assert.ok(dict.includes('Eyebrow Tinting'));
 assert.match(html,/data-cert-inquiry="pestanas"/);
 assert.match(html,/data-cert-inquiry="cejas"/);
 assert.match(html,/cloud\.umami\.is\/script\.js/);
 assert.match(html,/data-umami-event="whatsapp-fijo"/);
 new vm.Script(dict);
 new vm.Script(fs.readFileSync('certifications.js','utf8'));
});
test('Exactly six approved WebP files are included, verified by Git blob hash',()=>{
 const expected={'maria-primer-certificado.webp':'901a1cd3fbeb75b0d5187651bb940a0f76ed9641','certificado-pestanas-cejas.webp':'fe395634ea86f02f845389db5e0b274e2e4341bd','maria-graduacion.webp':'f8848ea08eaf4d92fb627ea75a55164f139db8f8','certificado-automaquillaje-correctivo.webp':'6af0d1f548a71c73ec62f2cd66fb4152925ce749','maria-automaquillaje-graduacion.webp':'7f380f881c9252df4c157f9c4e79e39031474ea9','maria-automaquillaje-retrato.webp':'4c67e0c0dc3a2a8813a6476de583b270b0f1ef4c'};
 const root='assets/certifications/';
 assert.deepEqual(fs.readdirSync(root).filter(name=>name.endsWith('.webp')).sort(),Object.keys(expected).sort());
 for(const [name,sha] of Object.entries(expected)){
  const bytes=fs.readFileSync(root+name);
  assert.equal(crypto.createHash('sha1').update('blob '+bytes.length).update(Buffer.from([0])).update(bytes).digest('hex'),sha);
  assert.ok(html.includes('/'+root+name));
 }
 assert.equal((html.match(/data-cert-zoom>/g)||[]).length,6);
});
